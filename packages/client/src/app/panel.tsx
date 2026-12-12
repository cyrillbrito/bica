import type { JSX } from '@solidjs/web';
import { For } from 'solid-js';

import { moveFocus } from '@bica/ui/option/listKeys';
import { type Icon } from '@bica/ui/icons/icons';

/**
 * Tabs as pills, each an icon and a label. The picked one gets the sidebar's
 * grey fill rather than the accent, so a panel stays quiet next to the page.
 */
export function PillTabs<T extends string>(props: {
  tabs: { value: T; label: string; icon: Icon }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  /** The id of the `tabpanel` the tabs show. */
  controls?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={props.label}
      class="flex items-center gap-1"
      // The ARIA tabs pattern: arrows move and pick, only the picked tab
      // is in the Tab order.
      onKeyDown={(e) => {
        const tabs = [
          ...e.currentTarget.querySelectorAll<HTMLElement>('[role=tab]'),
        ];
        const to = moveFocus(e, tabs, true);
        if (to) props.onChange(props.tabs[tabs.indexOf(to)]!.value);
      }}
    >
      <For each={props.tabs}>
        {(t) => (
          <button
            role="tab"
            aria-selected={props.value === t.value ? 'true' : 'false'}
            aria-controls={props.controls}
            tabindex={props.value === t.value ? 0 : -1}
            class="flex h-[30px] shrink-0 items-center gap-1 rounded-full px-2 text-ui text-muted transition-colors duration-150 hover:bg-hover hover:text-fg aria-selected:bg-active aria-selected:text-fg touch:h-11 touch:px-3 [&>svg]:size-4"
            onClick={() => props.onChange(t.value)}
          >
            {t.icon({})}
            {t.label}
          </button>
        )}
      </For>
    </div>
  );
}

/** A panel's header: tabs or a title, and its own buttons at the end. */
export function PanelHeader(props: {
  children: JSX.Element;
  end?: JSX.Element;
}) {
  return (
    <header class="flex h-12 shrink-0 items-center gap-1 px-2">
      <div class="flex min-w-0 flex-1 items-center">{props.children}</div>
      {props.end}
    </header>
  );
}
