// BoardUI's divider (https://www.boardui.com/components/divider, MIT): a
// hairline, two framing hairlines, or a soft filled strip, each bare or
// with a label or small control set in it at the start, centre, or end. A
// bare one is UI SDK's Separator, announced between what it divides; one
// with content is plain, so only its content is read, as in BoardUI.
//
// Departure: none in the look. The vertical line the playground had is
// gone, since BoardUI's divider is horizontal only.
import type { JSX } from '@solidjs/web';
import { Separator } from '@ui-sdk/solid/separator';
import { Show } from 'solid-js';

export type DividerVariant = 'single' | 'double' | 'fill';
export type DividerAlign = 'start' | 'center' | 'end';

const LINE = 'h-px min-w-0 flex-1 bg-separator';

const ALIGN: Record<DividerAlign, string> = {
  start: 'justify-start',
  center: 'justify-center',
  end: 'justify-end',
};

const WITH_CONTENT: Record<DividerVariant, string> = {
  single: 'flex items-center gap-3',
  double: 'flex items-center border-y border-separator py-2.5',
  fill: 'flex items-center rounded-card bg-panel px-4 py-2.5',
};

const EMPTY: Record<DividerVariant, string> = {
  single: 'h-px bg-separator',
  double: 'h-2 border-y border-separator',
  fill: 'h-2 rounded-full bg-panel',
};

export function Divider(props: {
  variant?: DividerVariant;
  /** Where the content sits; the line fills the rest. */
  align?: DividerAlign;
  /** Text, a button, or a small control set into the divider. */
  children?: JSX.Element;
  /** Classes for the box around the content. */
  contentClass?: string;
  class?: string;
}) {
  const variant = () => props.variant ?? 'single';
  const align = () => props.align ?? 'center';
  return (
    <Show
      when={props.children}
      fallback={
        <Separator
          data-variant={variant()}
          class={['w-full', EMPTY[variant()], props.class]}
        />
      }
    >
      <div
        data-variant={variant()}
        data-align={align()}
        class={['w-full', WITH_CONTENT[variant()], ALIGN[align()], props.class]}
      >
        <Show when={variant() === 'single' && align() !== 'start'}>
          <span aria-hidden="true" class={LINE} />
        </Show>
        <div
          class={['shrink-0 text-body-medium text-muted', props.contentClass]}
        >
          {props.children}
        </div>
        <Show when={variant() === 'single' && align() !== 'end'}>
          <span aria-hidden="true" class={LINE} />
        </Show>
      </div>
    </Show>
  );
}
