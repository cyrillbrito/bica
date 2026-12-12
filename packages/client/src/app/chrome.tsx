import type { JSX } from '@solidjs/web';
import { For } from 'solid-js';

import type { Icon } from '@bica/ui/icons/icons';
import { moveFocus } from '../ui/listKeys';

/** A row in a panel's list: BoardUI's 36px rows with 10px corners. */
export const PANEL_ROW =
  'flex h-9 w-full min-w-0 items-center gap-2 rounded-card px-2 text-left text-body-medium text-muted transition-colors hover:bg-panel-hover hover:text-fg aria-[current=page]:bg-field aria-[current=page]:text-fg touch:h-11';

/**
 * BoardUI's pill tabs, from its AI chat's side panel: icon and label in a
 * pill. The picked one gets the sidebar's grey fill rather than BoardUI's
 * blue tint, so the chrome stays quiet next to the page. It belongs in
 * packages/ui, with tests.
 */
export function PillTabs<T extends string>(props: {
  tabs: { value: T; label: string; icon: Icon }[];
  value: T;
  onChange: (value: T) => void;
  label: string;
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
            tabindex={props.value === t.value ? 0 : -1}
            class="flex h-[30px] shrink-0 items-center gap-1 rounded-full px-2 text-body-regular text-muted transition-colors duration-150 hover:bg-panel-hover hover:text-fg aria-selected:bg-field aria-selected:text-fg touch:h-11 touch:px-3 [&>svg]:size-4"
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
