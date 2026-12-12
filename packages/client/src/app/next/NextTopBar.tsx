import { useLocation } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import { Loading, Show } from 'solid-js';

import { LayoutLeftIcon, LayoutRightIcon } from '@bica/ui/icons/icons';
import { needsYou } from '@bica/shared/status';
import { paths } from '../../router';
import { useSessions } from '../../sessions/sessions';
import {
  noPanels,
  sidebarHidden,
  toggleSidePanel,
  toggleSidebar,
} from '../../ui/layout';
import CallPill from '../../voice/CallPill';
import { ToolButton } from './NextSidebar';

function AttentionCount() {
  const sessions = useSessions();
  const location = useLocation();
  const count = () =>
    sessions().filter(
      (s) =>
        !s.archivedAt &&
        !s.bot &&
        needsYou(s.status) &&
        !(s.status === 'done' && location.pathname === paths.s(s.id)()),
    ).length;
  return (
    <Show when={count()}>
      <span class="pointer-events-none absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-caption-1-semibold text-on-fill tabular-nums">
        {count()}
      </span>
    </Show>
  );
}

// The page's header: its title on the left, its own actions on the right.
// When the sidebar hides, its toggle moves here.
export default function NextTopBar(props: {
  children?: JSX.Element;
  actions?: JSX.Element;
  // Pages with their own header (BoardUI's page header) need this bar only
  // for the toggles: on the phone, or once the sidebar hides.
  bare?: boolean;
}) {
  const location = useLocation();
  const onWorkspacePage = () => /^\/[ps]\//.test(location.pathname);
  return (
    <header
      class={[
        'flex h-12 shrink-0 items-center gap-1 px-2 pt-[env(safe-area-inset-top)] box-content',
        props.bare && !sidebarHidden() && 'md:hidden',
      ]}
    >
      <span class={['relative', !sidebarHidden() && 'md:hidden']}>
        <ToolButton
          icon={LayoutLeftIcon}
          label="Show the sidebar (⌘B)"
          onClick={toggleSidebar}
        />
        {/* With the sidebar out of sight, its Needs you count rides on
            the button that brings it back. */}
        <Loading>
          <AttentionCount />
        </Loading>
      </span>
      <div class="flex min-w-0 flex-1 items-center gap-1 px-1 text-body-regular [&_h1]:truncate [&_h1]:text-body-medium">
        {props.children}
      </div>
      <CallPill />
      {props.actions}
      <Show when={!noPanels() && onWorkspacePage()}>
        <ToolButton
          icon={LayoutRightIcon}
          label="Files and changes (⌥⌘B)"
          onClick={toggleSidePanel}
        />
      </Show>
    </header>
  );
}
