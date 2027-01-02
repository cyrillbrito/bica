import { useNavigate } from '@solidjs/router';
import { For, Show, createSignal, onSettled } from 'solid-js';

import type { ModelChoice, Schedule } from '@bica/shared/protocol';
import { cronWords, momentWords } from '@bica/shared/schedules';
import { paths } from '../router';
import Alert from '../ui/Alert';
import { Button } from '@bica/ui/button/Button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
} from '@bica/ui/dialog/Dialog';
import { Input } from '@bica/ui/input/Input';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@bica/ui/segmented-control/SegmentedControl';
import { Select } from '@bica/ui/select/Select';
import { Cancelled, errorText } from '../ui/errors';
import { toast } from '@bica/ui/toast/Toast';
import { createSchedule } from './schedules';

export interface SchedulePicker {
  // Resolves once scheduled; rejects with Cancelled when the dialog closes
  // without it, so the composer gets its text back.
  pick: (prompt: string) => Promise<unknown>;
}

type Repeat = 'daily' | 'weekdays' | 'weekly' | 'cron';

const REPEATS: { id: Repeat; label: string }[] = [
  { id: 'weekdays', label: 'Weekdays' },
  { id: 'daily', label: 'Every day' },
  { id: 'weekly', label: 'Every week' },
  { id: 'cron', label: 'Cron' },
];

const DAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

/** A `datetime-local` value: tomorrow at 09:00. */
function tomorrowMorning() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(9, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T09:00`;
}

/**
 * Schedule… from the composer's send menu (docs/schedules.md): once at a
 * date and time, or on a repeat. Each run starts a new session there.
 */
export default function ScheduleDialog(props: {
  ref: (picker: SchedulePicker) => void;
  target: () =>
    | { projectId: string; cwd: string; worktree?: boolean }
    | undefined;
  choice: () => ModelChoice;
}) {
  const navigate = useNavigate();
  const [open, setOpen] = createSignal(false, { name: 'scheduleOpen' });
  let waiting: { prompt: string; done: (ok: boolean) => void } | undefined;
  const [mode, setMode] = createSignal<'once' | 'repeat'>('once', {
    name: 'scheduleMode',
  });
  const [at, setAt] = createSignal('', { name: 'scheduleAt' });
  const [repeat, setRepeat] = createSignal<Repeat>('weekdays', {
    name: 'scheduleRepeat',
  });
  const [clock, setClock] = createSignal('08:00', { name: 'scheduleClock' });
  const [weekday, setWeekday] = createSignal('1', { name: 'scheduleDay' });
  const [cron, setCron] = createSignal('', { name: 'scheduleCron' });
  const [error, setError] = createSignal('', { name: 'scheduleError' });
  const [saving, setSaving] = createSignal(false, { name: 'scheduleSaving' });

  const cronOf = () => {
    if (repeat() === 'cron') return cron().trim();
    const [h = '8', m = '0'] = clock().split(':');
    const days =
      repeat() === 'daily' ? '*' : repeat() === 'weekdays' ? '1-5' : weekday();
    return `${Number(m)} ${Number(h)} * * ${days}`;
  };
  const time = (): Schedule['time'] =>
    mode() === 'once' ? { at: new Date(at()).getTime() } : { cron: cronOf() };
  const words = () => {
    const t = time();
    if ('cron' in t) return t.cron ? cronWords(t.cron, navigator.language) : '';
    return Number.isNaN(t.at) ? '' : momentWords(t.at, navigator.language);
  };

  const picker: SchedulePicker = {
    pick: (prompt) =>
      new Promise((resolve, reject) => {
        waiting = {
          prompt,
          done: (ok) =>
            ok ? resolve(undefined) : reject(new Cancelled('Not scheduled')),
        };
        if (!at()) setAt(tomorrowMorning());
        setError('');
        setOpen(true);
      }),
  };

  const save = async (e: SubmitEvent) => {
    e.preventDefault();
    const t = props.target();
    if (!waiting || !t) return;
    setSaving(true);
    setError('');
    try {
      const made = await createSchedule({
        prompt: waiting.prompt,
        time: time(),
        projectId: t.projectId,
        cwd: t.cwd,
        worktree: t.worktree || undefined,
        choice: props.choice(),
      });
      waiting.done(true);
      waiting = undefined;
      setOpen(false);
      toast(
        {
          title: 'Scheduled',
          description: made.next
            ? 'cron' in made.time
              ? `${cronWords(made.time.cron, navigator.language)}, next ${momentWords(made.next, navigator.language)}`
              : momentWords(made.next, navigator.language)
            : undefined,
        },
        {
          action: {
            label: 'Schedules',
            onClick: () => navigate(paths.schedules()),
          },
        },
      );
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSaving(false);
    }
  };

  onSettled(() => {
    props.ref(picker);
  });
  return (
    <Dialog
      open={open()}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) return;
        waiting?.done(false);
        waiting = undefined;
      }}
    >
      <DialogContent size="md">
        <DialogHeader title="Schedule" />
        <DialogBody>
          <form
            id="schedule-form"
            class="flex flex-col gap-4 text-fg *:shrink-0"
            onSubmit={save}
          >
            <Show when={error()}>
              <Alert>{error()}</Alert>
            </Show>
            <SegmentedControl
              class="self-start"
              aria-label="When"
              value={mode()}
              onValueChange={(v) => v && setMode(v)}
            >
              <For each={['once', 'repeat'] as const}>
                {(m) => (
                  <SegmentedControlItem value={m}>
                    {m === 'once' ? 'Once' : 'Repeat'}
                  </SegmentedControlItem>
                )}
              </For>
            </SegmentedControl>
            <Show
              when={mode() === 'repeat'}
              fallback={
                <Input
                  type="datetime-local"
                  size="small"
                  class="self-start"
                  value={at()}
                  onValueChange={(value: string) => setAt(value)}
                  aria-label="Date and time"
                  required
                />
              }
            >
              <div class="flex flex-wrap items-center gap-2">
                <Select
                  size="sm"
                  items={REPEATS.map((r) => ({ value: r.id, label: r.label }))}
                  value={repeat()}
                  onValueChange={(v) => setRepeat(v as Repeat)}
                  aria-label="How often"
                />
                <Show when={repeat() === 'weekly'}>
                  <Select
                    size="sm"
                    items={DAYS.map((d, i) => ({
                      value: String((i + 1) % 7),
                      label: d,
                    }))}
                    value={weekday()}
                    onValueChange={setWeekday}
                    aria-label="Day"
                  />
                </Show>
                <Show
                  when={repeat() === 'cron'}
                  fallback={
                    <Input
                      type="time"
                      size="small"
                      value={clock()}
                      onValueChange={(value: string) => setClock(value)}
                      aria-label="Time"
                      required
                    />
                  }
                >
                  <Input
                    size="small"
                    class="flex-1 [&_input]:font-mono"
                    value={cron()}
                    onValueChange={(value: string) => setCron(value)}
                    placeholder="0 8 * * 1-5"
                    aria-label="Cron expression"
                    required
                  />
                </Show>
              </div>
            </Show>
            <p class="text-meta text-muted">
              <Show when={words()} fallback="Pick when it runs.">
                {(w) => (
                  <>
                    Runs {mode() === 'once' ? 'on ' : ''}
                    {w()},{' '}
                  </>
                )}
              </Show>
              in the dev machine's time.{' '}
              {mode() === 'once'
                ? 'It starts a new session with this prompt.'
                : 'Each run starts a new session with this prompt.'}
            </p>
          </form>
        </DialogBody>
        <DialogFooter>
          <Button
            size="small"
            variant="primary"
            type="submit"
            form="schedule-form"
            loading={saving()}
            disabled={!words()}
          >
            Schedule
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
