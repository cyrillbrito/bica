// BoardUI's segmented control (https://www.boardui.com/components/segmented-control,
// MIT): a pale tray with a white thumb that slides behind the picked item.
// The picked label is medium and the rest regular, as BoardUI's, so the
// thumb grows a little as it lands. `plain` drops the tray and the thumb.
// The behavior is UI SDK's SegmentedControl: a radio group with one tab
// stop, where arrows move and pick, and an indicator measured from the
// picked item.
//
// Departures: UI SDK's indicator skips its slide on the first placement,
// where BoardUI's thumb only appears once measured, so neither slides in.
import type { JSX } from '@solidjs/web';
import {
  SegmentedControl as Root,
  SegmentedControlIndicator,
  SegmentedControlItem as Item,
} from '@ui-sdk/solid/segmented-control';
import { omit, Show } from 'solid-js';

/** `solid` is the tray with a thumb; `plain` marks the pick by its label alone. */
export type SegmentedControlVariant = 'solid' | 'plain';

export function SegmentedControl(
  props: Omit<Parameters<typeof Root>[0], 'class' | 'children'> & {
    children?: JSX.Element;
    variant?: SegmentedControlVariant;
    class?: string;
  },
) {
  const rest = omit(props, 'children', 'variant', 'class');
  const solid = () => (props.variant ?? 'solid') === 'solid';
  return (
    <Root
      {...rest}
      class={[
        'relative inline-flex items-start gap-0.5 rounded-card',
        solid() && 'bg-segmented p-1',
        props.class,
      ]}
    >
      <Show when={solid()}>
        <SegmentedControlIndicator
          class={[
            'pointer-events-none absolute top-0 left-0 rounded-md bg-surface shadow-2xs not-data-visible:hidden',
            'h-(--segmented-control-indicator-height) w-(--segmented-control-indicator-width) [transform:translate(var(--segmented-control-indicator-left),var(--segmented-control-indicator-top))]',
            'transition-[transform,width,height] duration-200 data-[activation-direction=none]:transition-none',
          ]}
        />
      </Show>
      {props.children}
    </Root>
  );
}

export function SegmentedControlItem(
  props: Omit<Parameters<typeof Item>[0], 'class'> & { class?: string },
) {
  const rest = omit(props, 'class');
  return (
    <Item
      {...rest}
      class={[
        'relative z-10 inline-flex cursor-pointer items-center justify-center rounded-md px-2.5 py-1 text-center whitespace-nowrap',
        'transition-colors duration-200',
        'outline-none focus-visible:ring-2 focus-visible:ring-accent',
        'data-checked:text-body-medium data-checked:text-fg',
        'not-data-checked:text-body-regular not-data-checked:text-muted not-data-checked:hover:text-fg',
        'data-disabled:cursor-not-allowed data-disabled:opacity-50',
        props.class,
      ]}
    />
  );
}
