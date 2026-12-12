// BoardUI's progress bar (https://www.boardui.com/components/progress, MIT):
// a rounded rail in border-button-default with an accent fill, its label at
// the start and the value at the end above it, and helper text below. The
// fill moves by translate, so it eases to each new value on the compositor
// (500ms, ease-out). While how far is unknown, a band of light sweeps the
// rail, drawn like Spinner: a crisp core with a rounded head, a tight glow
// and a wide bloom that bleed past the rail, the soft layers pulled back so
// the head leads. It runs the other way in right-to-left text, and reduced
// motion slows it. The behavior is UI SDK's Progress: a named progress bar
// that announces its value, or busy with none while `value` is null.
//
// Departures: UI SDK's label is a span where BoardUI's is a <label>, with
// the same classes. The fill is drawn from the track's state rather than
// UI SDK's indicator, which sets a width where BoardUI translates. BoardUI's
// ProgressCircle isn't ported yet. `tone` is ours: Bica's meters stay grey
// until they need you, then turn warn near a limit and danger at it.
import type { JSX } from '@solidjs/web';
import {
  Progress as Root,
  ProgressLabel,
  ProgressTrack,
  ProgressValue,
} from '@ui-sdk/solid/progress';
import { omit, Show } from 'solid-js';

export type ProgressSize = 'sm' | 'md' | 'lg';
export type ProgressTone = 'accent' | 'plain' | 'warn' | 'danger';

const TONE: Record<ProgressTone, string> = {
  accent: 'text-accent',
  plain: 'text-muted',
  warn: 'text-warn',
  danger: 'text-danger',
};

// Rail thickness: 4, 6, and 8px.
const TRACK: Record<ProgressSize, string> = {
  sm: 'h-1',
  md: 'h-1.5',
  lg: 'h-2',
};

/** The sweeping band of light for an indeterminate bar. */
function Sweep() {
  return (
    // The clip keeps the light inside the rail's length but lets the glow
    // and bloom bleed past its thickness.
    <span
      aria-hidden="true"
      class="absolute inset-0 [clip-path:inset(-8px_0_round_9999px)]"
    >
      <span class="absolute inset-y-0 left-0 w-2/5 animate-sweep motion-reduce:[animation-duration:4s] rtl:[animation-direction:reverse]">
        <span class="absolute inset-0 rtl:-scale-x-100">
          <span class="absolute -inset-y-[5px] right-[10px] left-0 rounded-full bg-linear-to-r from-transparent to-current opacity-30 blur-[5px]" />
          <span class="absolute -inset-y-[1.5px] right-[4px] left-[25%] rounded-full bg-linear-to-r from-transparent to-current opacity-60 blur-[2px]" />
          <span class="absolute inset-y-0 right-0 left-[35%] rounded-full bg-linear-to-r from-transparent to-current" />
        </span>
      </span>
    </span>
  );
}

export function Progress(
  props: Omit<Parameters<typeof Root>[0], 'class' | 'children'> & {
    /** Names the bar on screen; without it, pass `aria-label`. */
    label?: JSX.Element;
    /** Shows the value at the end of the label row. On by default with a label, unless indeterminate. */
    showValueLabel?: boolean;
    /** Helper text under the bar. */
    description?: JSX.Element;
    /** BoardUI's name for `value={null}`. */
    isIndeterminate?: boolean;
    /** Rail thickness: 4, 6 (default), or 8px. */
    size?: ProgressSize;
    /** The fill: BoardUI's accent (default), or grey, warn, and danger for a limit. */
    tone?: ProgressTone;
    class?: string;
  },
) {
  const rest = omit(
    props,
    'label',
    'showValueLabel',
    'description',
    'isIndeterminate',
    'size',
    'tone',
    'class',
    'value',
  );
  const indeterminate = () => props.isIndeterminate || props.value == null;
  const showValue = () =>
    props.showValueLabel ?? (props.label != null && !indeterminate());
  return (
    <Root
      {...rest}
      value={indeterminate() ? null : props.value}
      class={['flex w-full flex-col gap-1.5', props.class]}
    >
      <Show when={props.label != null || showValue()}>
        <div class="flex items-baseline justify-between gap-3">
          <Show when={props.label != null} fallback={<span />}>
            <ProgressLabel class="flex min-w-0 cursor-default items-center gap-0.5 truncate text-body-medium text-fg">
              {props.label}
            </ProgressLabel>
          </Show>
          <Show when={showValue()}>
            <ProgressValue class="shrink-0 text-body-medium text-muted tabular-nums" />
          </Show>
        </div>
      </Show>
      <ProgressTrack
        class={[
          'relative w-full rounded-full bg-line',
          TONE[props.tone ?? 'accent'],
          TRACK[props.size ?? 'md'],
        ]}
      >
        {(state) => (
          <Show when={state.percent != null} fallback={<Sweep />}>
            <span class="absolute inset-0 overflow-hidden rounded-full">
              <span
                class="absolute inset-0 -translate-x-(--off) rounded-full bg-current transition-[translate] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none rtl:translate-x-(--off)"
                style={{ '--off': `${100 - (state.percent ?? 0)}%` }}
              />
            </span>
          </Show>
        )}
      </ProgressTrack>
      <Show when={props.description}>
        <span class="text-caption-1-medium text-muted">
          {props.description}
        </span>
      </Show>
    </Root>
  );
}
