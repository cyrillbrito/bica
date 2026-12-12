// BoardUI's pill tabs (https://www.boardui.com/components/tabs, MIT): the
// switcher over a panel, as in its AI chat's Changes and Browser. Each tab is
// an optional 20px icon and a label, and the picked one sits on a thumb that
// slides between tabs and settles with a small overshoot. `blue` is BoardUI's
// default, a pale accent pill with a blue label; `gray` is its quieter one,
// a grey thumb with a 10px corner, for a switcher that shouldn't draw the eye.
// The behavior is UI SDK's Tabs: one tab stop, arrows move and pick, Home and
// End jump, and each tab names the panel it shows.
//
// Departures: BoardUI's PillTab is a pressed button over local state, not a
// tab; here it's a real tab with its panel, since it switches what a column
// shows. Its thumb is UI SDK's indicator, which skips the slide on the first
// placement, as BoardUI's thumb only appears once measured. Tabs grow to 44px
// on touch, a Bica rule BoardUI doesn't have.
import { Dynamic, type JSX } from '@solidjs/web';
import {
  Tabs as Root,
  TabsIndicator,
  TabsList as List,
  TabsPanel as Panel,
  TabsTab as Tab,
} from '@ui-sdk/solid/tabs';
import { Show, omit } from 'solid-js';

import type { Icon } from '../icons/icons';

/** BoardUI's two styles: a blue pill, or a quieter grey one. */
export type TabsVariant = 'blue' | 'gray';

export function Tabs<T extends string = string>(
  props: Omit<Parameters<typeof Root<T>>[0], 'class'> & { class?: string },
) {
  const rest = omit(props, 'class');
  return <Root {...rest} class={['flex min-h-0 flex-col', props.class]} />;
}

/** The row of tabs, with the thumb that slides behind the picked one. */
export function TabsList(
  props: Omit<Parameters<typeof List>[0], 'class' | 'children'> & {
    children?: JSX.Element;
    variant?: TabsVariant;
    class?: string;
  },
) {
  const rest = omit(props, 'children', 'variant', 'class');
  return (
    <List
      {...rest}
      data-variant={props.variant ?? 'blue'}
      class={[
        'group/tabs relative inline-flex items-center gap-1',
        props.class,
      ]}
    >
      <TabsIndicator
        class={[
          'pointer-events-none absolute top-0 left-0 not-data-visible:hidden',
          'h-(--active-tab-height) w-(--active-tab-width) [transform:translate(var(--active-tab-left),var(--active-tab-top))]',
          'transition-[transform,width,height] duration-300 [transition-timing-function:cubic-bezier(0.34,1.2,0.64,1)] data-[activation-direction=none]:transition-none motion-reduce:transition-none',
          'group-data-[variant=blue]/tabs:rounded-full group-data-[variant=blue]/tabs:bg-tab-tint',
          'group-data-[variant=gray]/tabs:rounded-card group-data-[variant=gray]/tabs:bg-field',
        ]}
      />
      {props.children}
    </List>
  );
}

/** A tab: an optional icon and its label. */
export function TabsTab(
  props: Omit<Parameters<typeof Tab>[0], 'class' | 'children'> & {
    icon?: Icon;
    children?: JSX.Element;
    class?: string;
  },
) {
  const rest = omit(props, 'icon', 'children', 'class');
  return (
    <Tab
      {...rest}
      class={[
        'group/tab relative z-10 flex shrink-0 cursor-pointer items-center gap-1 px-2 py-[5px] touch:h-11 touch:px-3',
        'group-data-[variant=blue]/tabs:rounded-full group-data-[variant=gray]/tabs:rounded-card',
        'transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-accent',
        'data-disabled:cursor-not-allowed data-disabled:opacity-50',
        props.class,
      ]}
    >
      {/* The hover fill, under an idle tab only. */}
      <span
        aria-hidden="true"
        class={[
          'pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 ease-out',
          'group-data-[variant=blue]/tabs:rounded-full group-data-[variant=blue]/tabs:bg-tab-hover',
          'group-data-[variant=gray]/tabs:rounded-card group-data-[variant=gray]/tabs:bg-hover',
          'group-not-data-selected/tab:group-hover/tab:opacity-100',
        ]}
      />
      <Show when={props.icon}>
        {(icon) => (
          <Dynamic
            component={icon()}
            class={[
              'relative z-10 size-5 shrink-0 text-icon-secondary',
              'group-data-selected/tab:group-data-[variant=blue]/tabs:text-accent',
              'group-data-selected/tab:group-data-[variant=gray]/tabs:text-icon',
            ].join(' ')}
          />
        )}
      </Show>
      <span
        class={[
          'relative z-10 text-body-medium whitespace-nowrap text-muted',
          'group-data-selected/tab:group-data-[variant=blue]/tabs:text-accent',
          'group-data-selected/tab:group-data-[variant=gray]/tabs:text-fg',
        ]}
      >
        {props.children}
      </span>
    </Tab>
  );
}

/** What a tab shows, kept by the same `value`. */
export function TabsPanel(
  props: Omit<Parameters<typeof Panel>[0], 'class'> & { class?: string },
) {
  const rest = omit(props, 'class');
  return <Panel {...rest} class={['outline-none', props.class]} />;
}
