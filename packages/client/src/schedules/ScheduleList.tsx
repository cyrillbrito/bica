import { For, Show, createSignal } from 'solid-js';

import { Button, buttonClass } from '@bica/ui/button/Button';
import type { Schedule } from '@bica/shared/protocol';
import { momentWords, timeWords } from '@bica/shared/schedules';
import { useBots } from '../bots/bots';
import { useProjects } from '../projects/projects';
import { useSessions } from '../sessions/sessions';
import { paths } from '../router';
import { confirmAction } from '@bica/ui/confirm/Confirm';
import Empty from '@bica/ui/empty/Empty';
import { ClockIcon, DeleteIcon, SessionIcon } from '@bica/ui/icons/icons';
import { List, rowClass } from '@bica/ui/list/List';
import { timeUntil } from '@bica/ui/time/time';
import { toast } from '@bica/ui/toast/Toast';
import { deleteSchedule, useSchedules } from './schedules';

const LINK =
  'text-fg underline decoration-line-strong underline-offset-2 hover:decoration-fg';

/** Every schedule, soonest first: what it does, when, and where it goes. */
export default function ScheduleList() {
  const schedules = useSchedules();
  return (
    <Show
      when={schedules().length}
      fallback={
        <Empty
          tray
          class="py-12"
          icon={<ClockIcon />}
          title="No schedules yet"
          action={
            <a
              href={paths()}
              class={buttonClass({
                plain: true,
                variant: 'secondary',
                size: 'small',
              })}
            >
              <SessionIcon />
              <span class="px-0.5">New session</span>
            </a>
          }
        >
          Ask any session, like “remind me Friday to pay rent” or “every weekday
          at 8, check my inbox”. Or pick Schedule… under the send button.
        </Empty>
      }
    >
      <List
        footer={
          <>
            Times are the dev machine's. A schedule due while it sleeps or Bica
            is off fires once it's back.
          </>
        }
      >
        <For each={schedules()} keyed={(s) => s.id}>
          {(s) => <Row s={s()} />}
        </For>
      </List>
    </Show>
  );
}

function Row(props: { s: Schedule }) {
  const repeat = () => 'cron' in props.s.time;
  const [deleting, setDeleting] = createSignal(false, {
    name: 'scheduleDeleting',
  });
  const remove = async () => {
    const yes = await confirmAction({
      title: 'Delete schedule?',
      message: `“${props.s.prompt.slice(0, 120)}${props.s.prompt.length > 120 ? '…' : ''}” won't run again.`,
      action: 'Delete',
    });
    if (!yes) return;
    setDeleting(true);
    try {
      await deleteSchedule(props.s.id);
    } catch (error) {
      toast.error(error);
      setDeleting(false);
    }
  };
  return (
    <li class={[rowClass, 'items-start']}>
      <span class="flex min-w-0 flex-1 flex-col gap-0.5">
        <span class="line-clamp-2 text-ui font-medium [overflow-wrap:anywhere]">
          {props.s.prompt}
        </span>
        <span class="text-meta text-muted [overflow-wrap:anywhere] first-letter:uppercase">
          {repeat()
            ? timeWords(props.s.time, navigator.language)
            : momentWords(props.s.next ?? 0, navigator.language)}
          <Show when={props.s.next}>
            {(next) => (
              <span title={momentWords(next(), navigator.language)}>
                {' · '}
                {timeUntil(next()) === 'now'
                  ? 'due now'
                  : `${repeat() ? 'next in' : 'in'} ${timeUntil(next())}`}
              </span>
            )}
          </Show>
        </span>
        <Where s={props.s} />
      </span>
      <Button
        square
        variant="ghost"
        title="Delete schedule"
        size="compact"
        class="-my-1 -mr-1.5"
        loading={deleting()}
        onClick={() => void remove()}
      >
        <DeleteIcon />
      </Button>
    </li>
  );
}

/** Where a fire goes: back into a session, or a new session somewhere. */
function Where(props: { s: Schedule }) {
  const sessions = useSessions();
  const projects = useProjects();
  const bots = useBots();
  const from = () => sessions().find((o) => o.id === props.s.session);
  const name = () => {
    const s = from();
    if (!s) return null;
    return bots().find((b) => b.id === s.bot)?.name ?? (s.title || 'Untitled');
  };
  const project = () =>
    projects().find((p) => p.id === props.s.start?.projectId)?.name;
  const link = () => (
    <Show when={name()} fallback="a session that's gone">
      {(n) => (
        <a href={paths.s(props.s.session!)()} class={LINK}>
          {n()}
        </a>
      )}
    </Show>
  );
  return (
    <span class="truncate text-meta text-muted">
      <Show when={props.s.start} fallback={<>Comes back to {link()}</>}>
        {(start) => (
          <Show
            when={props.s.session}
            fallback={
              <>
                New session{start().worktree ? ' in a new worktree' : ''} in{' '}
                {project() ?? "a project that's gone"}
              </>
            }
          >
            New session{start().worktree ? ' in a new worktree' : ''}, reporting
            to {link()}
          </Show>
        )}
      </Show>
    </span>
  );
}
