import {
  For,
  Match,
  Show,
  Switch,
  createEffect,
  createMemo,
  createSignal,
  untrack,
} from 'solid-js';

import { useStepDetail } from './step-detail';
import { createStopwatch, formatDuration } from '@bica/ui/time/time';
import type { Activity as ActivityData, Step } from '@bica/shared/transcript';
import { StepsIcon, ThoughtIcon } from '@bica/ui/icons/icons';
import Chevron from '@bica/ui/chevron/Chevron';
import { ThinkingLoader } from '@bica/ui/thinking-loader/ThinkingLoader';
import ToolCalls, { LABEL, ROW, RowChevron } from './ToolCalls';

// Finished groups this long load folded to their header.
const FOLD_AT = 4;

/**
 * Thinking and tool calls between two pieces of prose, as one tight list.
 * Past one step a header sums it up, after affectUI's Tool Call Group and
 * Thinking State: "Working" while it runs, then "Worked for 18s · 6 tools".
 * It folds the list away; long finished groups load folded. No card around
 * it, as in Claude and ChatGPT: muted rows between replies read as work
 * done, and the prose stays the loudest thing in the transcript.
 */
export default function Activity(props: { activity: ActivityData }) {
  // Seen running here: it keeps its header and stays open when it ends.
  const [seen, setSeen] = createSignal(
    untrack(() => props.activity.active),
    {
      name: 'activitySeen',
    },
  );
  createEffect(
    () => props.activity.active,
    (on) => {
      if (on) setSeen(true);
    },
  );
  const steps = () => props.activity.steps;
  const grouped = () => steps().length > 1 || seen();
  const open = untrack(() => props.activity.active || steps().length < FOLD_AT);
  const list = (
    <div class="flex flex-col">
      <For each={steps()} keyed={(s) => s.key}>
        {(step, i) => (
          <StepRow
            step={step()}
            live={props.activity.active && i() === steps().length - 1}
          />
        )}
      </For>
    </div>
  );
  return (
    <div class="-mx-1.5">
      <Show when={grouped()} fallback={list}>
        <details class="group/act expand" open={open}>
          <Header activity={props.activity} />
          <div class="mt-0.5 ml-3.5 border-l border-line pl-1.5">{list}</div>
        </details>
      </Show>
    </div>
  );
}

function Header(props: { activity: ActivityData }) {
  const calls = createMemo(() =>
    props.activity.steps.flatMap((s) => (s.kind === 'tools' ? s.calls : [])),
  );
  const thoughts = () =>
    props.activity.steps.filter((s) => s.kind === 'thinking').length;
  const failed = () => calls().filter((c) => c.status === 'error').length;
  // Rounds ran their calls in parallel: a round takes its slowest call.
  const now = createStopwatch(() => props.activity.active);
  // When a live thought started, as far as this tab knows.
  const firstSeen = new Map<string, number>();
  const time = createMemo(() => {
    let ms = 0;
    let known = false;
    for (const s of props.activity.steps) {
      if (s.kind === 'thinking') {
        if (s.durationMs !== undefined) {
          ms += s.durationMs;
          known = true;
        } else if (props.activity.active) {
          if (!firstSeen.has(s.key)) firstSeen.set(s.key, Date.now());
          ms += Math.max(0, now() - firstSeen.get(s.key)!);
          known = true;
        }
        continue;
      }
      let round = 0;
      for (const c of s.calls) {
        const took =
          c.durationMs ??
          (c.status === 'running' && c.startedAt
            ? Math.max(0, now() - c.startedAt)
            : undefined);
        if (took === undefined) continue;
        round = Math.max(round, took);
        known = true;
      }
      ms += round;
    }
    return known ? ms : undefined;
  });
  const counts = () =>
    [
      calls().length &&
        `${calls().length} ${calls().length === 1 ? 'tool' : 'tools'}`,
      thoughts() &&
        `${thoughts()} ${thoughts() === 1 ? 'thought' : 'thoughts'}`,
    ]
      .filter(Boolean)
      .join(', ');
  // Settles once, when the run moves on: the label rolls over to it.
  const doneLabel = () => {
    const t = time();
    return t !== undefined && t >= 1000
      ? `Worked for ${formatDuration(t)}`
      : 'Worked';
  };
  return (
    <summary
      class={[ROW, 'w-fit max-w-full gap-2 text-muted hover:text-fg']}
      aria-label={`${props.activity.active ? '' : `${doneLabel()}, `}${counts()}${failed() ? `, ${failed()} failed` : ''}`}
    >
      {/* While it runs, the line at the bottom of the transcript says so. */}
      <Show when={!props.activity.active} fallback={<StepsIcon />}>
        <ThinkingLoader
          label="Working"
          done
          doneLabel={doneLabel()}
          doneIcon={<StepsIcon />}
          labelClass="font-medium"
        />
      </Show>
      <span class="flex min-w-0 items-baseline gap-1.5 truncate text-meta tabular-nums">
        <span class="truncate">{counts()}</span>
        <Show when={failed()}>
          <span class="shrink-0 text-danger-ink">· {failed()} failed</span>
        </Show>
      </span>
      <Chevron class="group-open/act:rotate-90" />
    </summary>
  );
}

function StepRow(props: { step: Step; live: boolean }) {
  // A timed block has ended, even if the message is still streaming.
  const thinking = (step: { durationMs?: number }) =>
    props.live && step.durationMs === undefined;
  // The server sends a thought's text only when it's opened.
  const [text, setText] = createSignal('');
  const load = useStepDetail();
  // Seen thinking: the rays settle into the bulb when it ends. A thought
  // that was already over when it loaded just shows the bulb.
  const live = () => props.step.kind === 'thinking' && thinking(props.step);
  const [seen, setSeen] = createSignal(untrack(live));
  createEffect(live, (on) => {
    if (on) setSeen(true);
  });
  const open = (key: string) =>
    void load(key).then((d) => d && 'text' in d && setText(d.text));
  return (
    <Switch>
      <Match when={props.step.kind === 'tools' ? props.step.calls : undefined}>
        {(calls) => <ToolCalls calls={calls()} />}
      </Match>
      <Match when={props.step.kind === 'thinking' ? props.step : undefined}>
        {(step) => (
          <details
            class="group/step expand"
            onToggle={(e) => e.currentTarget.open && open(step().key)}
          >
            <summary class={ROW}>
              <Show
                when={seen()}
                fallback={
                  <>
                    <ThoughtIcon />
                    <span class={LABEL}>Thought</span>
                  </>
                }
              >
                <ThinkingLoader
                  fit={false}
                  labelClass={LABEL}
                  label="Thinking"
                  done={!thinking(step())}
                  doneLabel="Thought"
                  doneIcon={<ThoughtIcon />}
                />
              </Show>
              <Show when={(step().durationMs ?? 0) >= 1000}>
                <span class="min-w-0 flex-1 truncate text-meta text-muted/70 tabular-nums">
                  for {formatDuration(step().durationMs!)}
                </span>
              </Show>
              <RowChevron />
            </summary>
            <div class="mt-0.5 mb-2 ml-2 md:ml-7.5">
              <div class="border-l border-line pl-3 leading-relaxed whitespace-pre-wrap text-muted md:max-h-80 md:overflow-auto md:overscroll-contain">
                {step().text || text()}
              </div>
            </div>
          </details>
        )}
      </Match>
    </Switch>
  );
}
