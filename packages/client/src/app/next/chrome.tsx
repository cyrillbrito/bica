import type { JSX } from '@solidjs/web';
import { For } from 'solid-js';

import type { Icon } from '@bica/ui/icons/icons';

/**
 * The look both side panels share, BoardUI's sidebar: a grey card with a
 * white rim and a soft lift, inset from the window's edge. The sidebar and
 * the side panel are both tools around the page, so they match; the page
 * itself sits on the white between them.
 */
export const PANEL_CARD =
  'rounded-tray border border-rim bg-panel shadow-sidebar';

/** A row in a panel's list: BoardUI's 36px rows with 10px corners. */
export const PANEL_ROW =
  'flex h-9 w-full min-w-0 items-center gap-2 rounded-card px-2 text-left text-body-medium text-muted transition-colors hover:bg-panel-hover hover:text-fg aria-[current=page]:bg-field aria-[current=page]:text-fg touch:h-11';

/**
 * BoardUI's pill tabs, from its AI chat's side panel: icon and label in a
 * pill, the picked one tinted blue. A new component for the spike; it
 * would move to packages/ui with its tests.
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
    >
      <For each={props.tabs}>
        {(t) => (
          <button
            role="tab"
            aria-selected={props.value === t.value ? 'true' : 'false'}
            class="flex h-[30px] shrink-0 items-center gap-1 rounded-full px-2 text-body-regular text-muted transition-colors duration-150 hover:bg-panel-hover hover:text-fg aria-selected:bg-pill aria-selected:text-accent-ink [&>svg]:size-4"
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
