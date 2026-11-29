import type { JSX } from '@solidjs/web';

import { Show } from 'solid-js';

import { noPanels, toggleSidePanel, toggleSidebar } from '../ui/layout';
import { IconButton } from '../ui/Button';
import { SidePanelIcon, SidebarIcon } from '../ui/icons';
import CallPill from '../voice/CallPill';
import { isNext } from './next/mode';
import NextTopBar from './next/NextTopBar';

export default function TopBar(props: {
  children?: JSX.Element;
  // Right-aligned, before the files toggle, e.g. the context meter.
  actions?: JSX.Element;
  // The new layout only: the page draws its own title, so the bar shows
  // just on the phone or with the sidebar hidden.
  bare?: boolean;
}) {
  return (
    <Show
      when={!isNext()}
      fallback={
        <NextTopBar actions={props.actions} bare={props.bare}>
          {props.children}
        </NextTopBar>
      }
    >
      <header class="flex h-12 shrink-0 items-center gap-1 px-2 pt-[env(safe-area-inset-top)] box-content">
        <IconButton title="Toggle sessions (⌘B)" onClick={toggleSidebar}>
          <SidebarIcon />
        </IconButton>
        <div class="flex min-w-0 flex-1 items-center gap-2 px-1">
          {props.children}
        </div>
        <CallPill />
        {props.actions}
        <Show when={!noPanels()}>
          <IconButton
            title="Toggle files and changes (⌥⌘B)"
            onClick={toggleSidePanel}
          >
            <SidePanelIcon />
          </IconButton>
        </Show>
      </header>
    </Show>
  );
}
