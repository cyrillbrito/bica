import { useLocation, useNavigate } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import { Loading, Show } from 'solid-js';

import {
  ArrowLeftSIcon,
  ArrowRightSIcon,
  Folder3Icon,
  GitBranchIcon,
  LayoutLeftIcon,
  LayoutRightIcon,
} from '@bica/ui/icons/icons';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@bica/ui/segmented-control/SegmentedControl';
import { needsYou } from '@bica/shared/status';
import { useCurrentWorkspace } from '../../projects/projects';
import { paths } from '../../router';
import { useSessions } from '../../sessions/sessions';
import {
  noPanels,
  sidebarHidden,
  toggleSidePanel,
  toggleSidebar,
} from '../../ui/layout';
import CallPill from '../../voice/CallPill';
import {
  centreView,
  macChrome,
  panelMode,
  setCentreView,
  type CentreView,
} from './mode';
import { setPanelTab } from './NextPanel';
import { MacLights, ToolButton } from './NextSidebar';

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

// The centre card's header: the page's title and where it runs on the left,
// its own actions on the right. When the sidebar hides, the window buttons
// and the sidebar's own toggles move here, so they stay in one corner.
export default function NextTopBar(props: {
  children?: JSX.Element;
  actions?: JSX.Element;
  // Pages with their own header (BoardUI's page header) need this bar only
  // for the toggles: on the phone, or once the sidebar hides.
  bare?: boolean;
}) {
  const current = useCurrentWorkspace();
  const location = useLocation();
  const navigate = useNavigate();
  const onWorkspacePage = () => /^\/[ps]\//.test(location.pathname);
  const where = () => {
    const c = current();
    if (!c || !onWorkspacePage()) return undefined;
    return {
      project: c.project.name,
      branch: c.workspace.branch ?? undefined,
    };
  };
  const pick = (v: CentreView) => {
    setCentreView(v);
    if (v !== 'chat') setPanelTab(v);
    // Back to the chat closes the file over it too.
    else if (location.search) navigate(location.pathname);
  };
  return (
    <header
      class={[
        'flex h-12 shrink-0 items-center gap-1 px-2 pt-[env(safe-area-inset-top)] box-content',
        props.bare && !sidebarHidden() && 'md:hidden',
      ]}
    >
      <Show when={sidebarHidden() && macChrome()}>
        <span class="max-md:hidden">
          <MacLights />
        </span>
      </Show>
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
      <Show when={sidebarHidden() && macChrome()}>
        <span class="flex max-md:hidden">
          <ToolButton
            icon={ArrowLeftSIcon}
            label="Back (⌘[)"
            onClick={() => history.back()}
          />
          <ToolButton
            icon={ArrowRightSIcon}
            label="Forward (⌘])"
            onClick={() => history.forward()}
          />
        </span>
      </Show>
      {/* BoardUI's chat header: where it runs, small and muted, then the
          page's own title. */}
      <div class="flex min-w-0 flex-1 items-center gap-1 px-1 text-body-regular [&_h1]:truncate [&_h1]:text-body-medium">
        <Loading>
          <Show when={where()}>
            {(w) => (
              <span class="flex min-w-0 shrink items-center gap-1 text-muted max-md:hidden">
                <Folder3Icon class="size-4 shrink-0" />
                <span class="truncate">{w().project}</span>
                <Show when={w().branch}>
                  <ArrowRightSIcon class="size-3.5 shrink-0 text-faint" />
                  <GitBranchIcon class="size-3.5 shrink-0" />
                  <span class="truncate font-mono text-body-2-regular">
                    {w().branch}
                  </span>
                </Show>
                <Show when={props.children}>
                  <ArrowRightSIcon class="size-3.5 shrink-0 text-faint" />
                </Show>
              </span>
            )}
          </Show>
        </Loading>
        {props.children}
      </div>
      <CallPill />
      {props.actions}
      <Show when={!noPanels() && onWorkspacePage()}>
        <Show
          when={panelMode() === 'tabs'}
          fallback={
            <ToolButton
              icon={LayoutRightIcon}
              label="Files and changes (⌥⌘B)"
              onClick={toggleSidePanel}
            />
          }
        >
          <SegmentedControl
            class="max-md:hidden"
            value={centreView()}
            onValueChange={(v) => pick(v as CentreView)}
            aria-label="Show"
          >
            <SegmentedControlItem value="chat">Chat</SegmentedControlItem>
            <SegmentedControlItem value="git">Changes</SegmentedControlItem>
            <SegmentedControlItem value="files">Files</SegmentedControlItem>
          </SegmentedControl>
          <ToolButton
            icon={LayoutRightIcon}
            label="Files and changes"
            class="md:hidden"
            onClick={toggleSidePanel}
          />
        </Show>
      </Show>
    </header>
  );
}
