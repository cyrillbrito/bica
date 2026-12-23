import { useLocation } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import { Errored, Loading, Show } from 'solid-js';

import { Drawer, DrawerContent } from '@bica/ui/drawer/Drawer';
import Failed from '@bica/ui/failed/Failed';
import {
  closeDrawer,
  drawer,
  noPanels,
  setSidePanelW,
  setSidebarW,
  sidePanelHidden,
  sidePanelMax,
  sidePanelW,
  sidePanelWidth,
  sidebarHidden,
  sidebarMax,
  sidebarW,
  sidebarWidth,
  sliding,
} from '../ui/layout';
import Resizer from '@bica/ui/resizer/Resizer';
import { reportError } from '../telemetry/telemetry';
import { useCurrentWorkspace } from '../projects/projects';
import { pageOf } from '../router';
import { useSessions } from '../sessions/sessions';
import SidePanel from './SidePanel';
import Sidebar from './sidebar/Sidebar';

/**
 * Whether the page is in a workspace, so it has files and changes to show.
 * A bot's session belongs to no workspace of yours, and pages such as
 * Schedules, Artifacts, and Settings to none at all.
 */
export function useInWorkspace() {
  const current = useCurrentWorkspace();
  const sessions = useSessions();
  const location = useLocation();
  return () => {
    const w = current();
    if (!w || w.project.bot) return false;
    const page = pageOf(location);
    if (page.kind !== 's') return true;
    const s = sessions().find((s) => s.id === page.id);
    return !!s && !s.bot;
  };
}

// The app's frame, after Linear: the sidebar on the left and files and
// changes on the right sit flat on the grey ground, and the page is the one
// card in front, with a hairline edge and as little inset as reads. On the
// phone the page fills the screen, and both panels come in as drawers.
export default function Shell(props: { children: JSX.Element }) {
  const inWorkspace = useInWorkspace();
  const location = useLocation();
  // The setup fills the window: there is nothing to go to yet.
  const bare = () => {
    const page = pageOf(location);
    return page.kind === 'other' && page.name === 'setup';
  };
  // From xl the side column starts at the card's edge, where its resize line
  // sits, as the sidebar's does. Its content's own padding is the gap.
  const sideColumn = () => !noPanels() && inWorkspace() && !sidePanelHidden();
  return (
    <div class="flex h-dvh overflow-hidden bg-bg md:bg-ground">
      <div
        class={[
          'relative hidden shrink-0 justify-end overflow-hidden md:flex',
          sliding() &&
            'motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out',
        ]}
        inert={bare()}
        style={{ width: bare() || sidebarHidden() ? '0px' : `${sidebarW()}px` }}
      >
        <Resizer
          side="right"
          label="Resize the sidebar"
          width={sidebarW()}
          min={sidebarWidth.min}
          initial={sidebarWidth.initial}
          max={sidebarMax()}
          onResize={setSidebarW}
        />
        {/* Isolated, so its sticky rows can't cover the resize handle. */}
        <div class="isolate flex shrink-0" style={{ width: `${sidebarW()}px` }}>
          <Errored
            fallback={(error) => <Failed error={reportError(error())} />}
          >
            <Loading fallback={<nav class="flex-1" />}>
              <Sidebar />
            </Loading>
          </Errored>
        </div>
      </div>

      <main
        class={[
          'relative flex min-w-0 flex-1 flex-col overflow-hidden bg-bg',
          'md:my-2 md:mr-2 md:rounded-card md:border md:border-frame md:pt-1 md:shadow-raised',
          (bare() || sidebarHidden()) && 'md:ml-2',
          sideColumn() && 'xl:mr-0',
          sliding() &&
            'motion-safe:transition-[margin] motion-safe:duration-200 motion-safe:ease-out',
        ]}
      >
        <div class="@container flex min-h-0 min-w-0 flex-1 flex-col">
          {props.children}
        </div>
      </main>

      {/* From xl, files and changes are a column, like the sidebar. */}
      <Loading>
        <Show when={!noPanels() && inWorkspace()}>
          <div
            class={[
              'relative hidden shrink-0 overflow-hidden xl:flex',
              sliding() &&
                'motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out',
            ]}
            style={{ width: sidePanelHidden() ? '0px' : `${sidePanelW()}px` }}
          >
            <Resizer
              side="left"
              label="Resize the side panel"
              width={sidePanelW()}
              min={sidePanelWidth.min}
              initial={sidePanelWidth.initial}
              max={sidePanelMax()}
              onResize={setSidePanelW}
            />
            {/* Isolated, as the sidebar's content is. */}
            <div
              class="isolate flex shrink-0"
              style={{ width: `${sidePanelW()}px` }}
            >
              <Errored
                fallback={(error) => <Failed error={reportError(error())} />}
              >
                <Loading fallback={<aside class="flex-1" />}>
                  <SidePanel column />
                </Loading>
              </Errored>
            </div>
          </div>
        </Show>
      </Loading>

      <Drawer
        placement="start"
        open={drawer() === 'sidebar'}
        onOpenChange={(open) => !open && closeDrawer()}
      >
        <DrawerContent size="sm" aria-label="Sessions" class="gap-0! py-0!">
          <Errored
            fallback={(error) => <Failed error={reportError(error())} />}
          >
            <Loading fallback={<nav class="flex-1" />}>
              <Sidebar />
            </Loading>
          </Errored>
        </DrawerContent>
      </Drawer>
      <Drawer
        placement="bottom"
        open={drawer() === 'side-panel'}
        onOpenChange={(open) => !open && closeDrawer()}
      >
        <DrawerContent aria-label="Workspace" class="h-[80dvh] gap-0! py-0!">
          <Errored
            fallback={(error) => <Failed error={reportError(error())} />}
          >
            <Loading fallback={<aside class="flex-1" />}>
              <SidePanel onClose={closeDrawer} />
            </Loading>
          </Errored>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
