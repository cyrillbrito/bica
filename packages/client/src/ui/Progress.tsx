import type { JSX } from '@solidjs/web';
import { createUniqueId } from 'solid-js';

export type ProgressTone = 'plain' | 'warn' | 'danger';

// A meter only labels until it needs you (docs/UI.md, Color): grey, then
// warn near its limit and danger at it.
const FILL: Record<ProgressTone, string> = {
  plain: 'text-muted',
  warn: 'text-warn',
  danger: 'text-danger',
};

/**
 * A bar for how much of something is used, such as a plan's limit: its label
 * and the percentage over a thin rail. The fill eases to each new value by
 * translate, so it moves on the compositor.
 */
export function Progress(props: {
  /** 0 to 100. */
  value: number;
  label: JSX.Element;
  tone?: ProgressTone;
  class?: string;
}) {
  const id = createUniqueId();
  const value = () => Math.min(100, Math.max(0, props.value));
  return (
    <div class={['flex w-full flex-col gap-1.5', props.class]}>
      <div class="flex items-baseline justify-between gap-3">
        <span
          id={id}
          class="flex min-w-0 items-center gap-0.5 truncate text-ui font-medium text-fg"
        >
          {props.label}
        </span>
        <span class="shrink-0 text-ui font-medium text-muted tabular-nums">
          {value()}%
        </span>
      </div>
      <div
        role="meter"
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value()}
        aria-valuetext={`${value()}%`}
        class={[
          'relative h-1 w-full overflow-hidden rounded-full bg-line',
          FILL[props.tone ?? 'plain'],
        ]}
      >
        <span
          class="absolute inset-0 -translate-x-(--off) rounded-full bg-current transition-[translate] duration-500 ease-out motion-reduce:transition-none rtl:translate-x-(--off)"
          style={{ '--off': `${100 - value()}%` }}
        />
      </div>
    </div>
  );
}
