import { useLocation } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import { Loading, Show } from 'solid-js';

import { needsYou } from '@bica/shared/status';
import { paths } from '../router';
import { useSessions } from '../sessions/sessions';
import { HistoryButtons, dragRegion } from './WindowBar';
import {
  inMacApp,
  noPanels,
  sidebarHidden,
  toggleSidePanel,
  toggleSidebar,
} from '../ui/layout';
import CallPill from '../voice/CallPill';
import { useInWorkspace } from './Shell';
import { Button } from '@bica/ui/button/Button';
import { SidebarIcon, SidePanelIcon } from '@bica/ui/icons/icons';
import { ToolButton } from './sidebar/Sidebar';

// The sessions that need you, which the sidebar shows when it's in sight.
function useAttention() {
  const sessions = useSessions();
  const location = useLocation();
  return () =>
    sessions().filter(
      (s) =>
        !s.archivedAt &&
        !s.bot &&
        s.agent !== 'dream' &&
        needsYou(s.status) &&
        !(s.status === 'done' && location.pathname === paths.s(s.id)()),
    ).length;
}

/**
 * Brings the sidebar back. With it out of sight, its Needs you count rides
 * beside the icon, in the button, so it never covers the icon.
 */
function SidebarButton() {
  const count = useAttention();
  const label = () =>
    count()
      ? `Show the sidebar, ${count()} need you (⌘B)`
      : 'Show the sidebar (⌘B)';
  return (
    <Show
      when={count()}
      fallback={
        <ToolButton
          icon={SidebarIcon}
          label={label()}
          onClick={toggleSidebar}
        />
      }
    >
      <Button
        variant="ghost"
        size="small"
        aria-label={label()}
        title={label()}
        class="gap-1 px-2"
        onClick={toggleSidebar}
      >
        <SidebarIcon class="size-4.5" />
        <span class="text-meta font-semibold text-accent-ink tabular-nums">
          {count()}
        </span>
      </Button>
    </Show>
  );
}

// The page's header: its title on the left, its own actions on the right.
// When the sidebar hides, its toggle moves here.
export default function TopBar(props: {
  children?: JSX.Element;
  actions?: JSX.Element;
  // Pages with their own header (PageHeader) need this bar only
  // for the toggles: on the phone, or once the sidebar hides.
  bare?: boolean;
}) {
  const inWorkspace = useInWorkspace();
  // In the Mac app, the row lines up with the sidebar's window row, and
  // takes the window buttons' room while the sidebar is out of sight.
  return (
    <header
      {...(inMacApp ? dragRegion : {})}
      class={[
        'flex h-12 shrink-0 items-center gap-1 px-2 pt-[env(safe-area-inset-top)] box-content mac:h-11 mac:max-md:pt-[9px] mac:md:-mt-1',
        props.bare && !sidebarHidden() && 'md:hidden',
        sidebarHidden()
          ? 'mac:pl-[86px] mac:md:pl-[77px]'
          : 'mac:max-md:pl-[86px]',
      ]}
    >
      <span class={['flex gap-0.5', !sidebarHidden() && 'md:hidden']}>
        <Loading
          fallback={
            <ToolButton
              icon={SidebarIcon}
              label="Show the sidebar (⌘B)"
              onClick={toggleSidebar}
            />
          }
        >
          <SidebarButton />
        </Loading>
        <Show when={inMacApp}>
          <HistoryButtons />
        </Show>
      </span>
      <div class="flex min-w-0 flex-1 items-center gap-1 px-1 text-ui [&_h1]:truncate [&_h1]:text-ui [&_h1]:font-medium">
        {props.children}
      </div>
      <CallPill />
      {props.actions}
      <Loading>
        <Show when={!noPanels() && inWorkspace()}>
          <ToolButton
            icon={SidePanelIcon}
            label="Files and changes (⌥⌘B)"
            onClick={toggleSidePanel}
          />
        </Show>
      </Loading>
    </header>
  );
}
