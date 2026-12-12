// Code, a command, or output, as BoardUI's docs show code: a grey tray with
// a label and its actions on top, holding a white card with the code. It
// has no behavior, so it wraps nothing from UI SDK.
//
// Departures: BoardUI draws this only on its docs site, not as a free
// component, so there's no twin to measure against. Its label is a tab, a
// white pill; here it's a plain grey label, since a transcript shows many
// at once. The tray pads 6px around a 10px card where BoardUI pads 4px
// around 12px, as the radius set has no 12px. `tone="danger"` is ours.
import type { JSX } from '@solidjs/web';
import { Show } from 'solid-js';

/**
 * A labelled block of code. `children` is the card's content, such as a
 * `<pre>`, which brings its own padding.
 */
export function CodeBlock(props: {
  label?: JSX.Element;
  /** At the end of the label row, such as a copy button. */
  actions?: JSX.Element;
  tone?: 'danger';
  class?: string;
  children: JSX.Element;
}) {
  return (
    <div class={['code-tray', props.class]}>
      <Show when={props.label || props.actions}>
        <div class="-mt-0.5 flex h-7 min-w-0 items-center gap-2 pr-0.5 pb-0.5 pl-1.5">
          <span
            class={[
              'min-w-0 flex-1 truncate text-caption-1-medium',
              props.tone === 'danger' ? 'text-danger-ink' : 'text-muted',
            ]}
          >
            {props.label}
          </span>
          {props.actions}
        </div>
      </Show>
      <div
        class={[
          'code-card overflow-hidden',
          props.tone === 'danger' && 'text-danger-ink',
        ]}
      >
        {props.children}
      </div>
    </div>
  );
}
