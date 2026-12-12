import { useLocation } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import { Errored, Loading, Show } from 'solid-js';

import { Drawer, DrawerContent } from '@bica/ui/drawer/Drawer';
import Failed from '../ui/Failed';
import {
  closeDrawer,
  drawer,
  noPanels,
  sidePanelHidden,
  sidePanelW,
  sidebarHidden,
  sliding,
} from '../ui/layout';
import { reportError } from '../telemetry/telemetry';
import SidePanel from './SidePanel';
import Sidebar from './sidebar/Sidebar';

// The app's frame, after Linear: the sidebar on the left and files and
// changes on the right sit flat on the grey ground, and the page is the one
// card in front, with a hairline edge and as little inset as reads. On the
// phone the page fills the screen, and both panels come in as drawers.
export default function Shell(props: { children: JSX.Element }) {
  const sidebarWidth = () => 272;
  const location = useLocation();
  // Only pages in a workspace have files and changes to show.
  const inWorkspace = () => /^\/[pst]\//.test(location.pathname);
  return (
    <div class="flex h-dvh overflow-hidden bg-bg md:bg-ground">
      <div
        class={[
          'hidden shrink-0 justify-end overflow-hidden md:flex',
          sliding() &&
            'motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out',
        ]}
        style={{ width: sidebarHidden() ? '0px' : `${sidebarWidth()}px` }}
      >
        <div class="flex shrink-0" style={{ width: `${sidebarWidth()}px` }}>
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
          'md:my-2 md:mr-2 md:rounded-card md:border md:border-frame md:pt-1 md:shadow-[0_1px_2px_#0000000a]',
          sidebarHidden() && 'md:ml-2',
        ]}
        style={{ '--sidebar-w': '0px', '--panel-w': '0px' }}
      >
        <div class="@container flex min-h-0 min-w-0 flex-1 flex-col">
          {props.children}
        </div>
      </main>

      {/* From xl, files and changes are a column, like the sidebar. */}
      <Show when={!noPanels() && inWorkspace()}>
        <div
          class={[
            'hidden shrink-0 overflow-hidden xl:flex',
            sliding() &&
              'motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out',
          ]}
          style={{ width: sidePanelHidden() ? '0px' : `${sidePanelW()}px` }}
        >
          <div class="flex shrink-0" style={{ width: `${sidePanelW()}px` }}>
            <Loading fallback={<aside class="flex-1" />}>
              <SidePanel column />
            </Loading>
          </div>
        </div>
      </Show>

      <Drawer
        placement="start"
        open={drawer() === 'sidebar'}
        onOpenChange={(open) => !open && closeDrawer()}
      >
        <DrawerContent size="sm" aria-label="Sessions" class="flex! p-0!">
          <Loading fallback={<nav class="flex-1" />}>
            <Sidebar drawer />
          </Loading>
        </DrawerContent>
      </Drawer>
      <Drawer
        placement="bottom"
        open={drawer() === 'side-panel'}
        onOpenChange={(open) => !open && closeDrawer()}
      >
        <DrawerContent aria-label="Workspace" class="flex! h-[80dvh] p-0!">
          <Loading fallback={<aside class="flex-1" />}>
            <SidePanel onClose={closeDrawer} />
          </Loading>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
