import { useLocation } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import { Errored, Loading, Show } from 'solid-js';

import { Drawer, DrawerContent } from '@bica/ui/drawer/Drawer';
import Failed from '../../ui/Failed';
import {
  closeDrawer,
  drawer,
  noPanels,
  sidePanelHidden,
  sidePanelW,
  sidebarHidden,
  sliding,
} from '../../ui/layout';
import { HoldMusic } from '../../voice/CallBar';
import { centreView, panelMode, sidebarShape } from './mode';
import NextPanel from './NextPanel';
import NextSidebar from './NextSidebar';

// The layout spike's frame. Chrome (sidebar, side panel) sits on the grey
// ground, and the page you read is one white card on it, as in BoardUI's
// dashboards: the eye goes to the card. On the phone the card fills the
// screen, and the sidebar and the panel come in as BoardUI's drawers.
export default function NextShell(props: { children: JSX.Element }) {
  const sidebarWidth = () => (sidebarShape() === 'rail' ? 312 : 272);
  const location = useLocation();
  // Only pages in a workspace have files and changes to show.
  const inWorkspace = () => /^\/[pst]\//.test(location.pathname);
  return (
    <div class="flex h-dvh overflow-hidden bg-panel">
      <div
        class={[
          'hidden shrink-0 justify-end overflow-hidden md:flex',
          sliding() &&
            'motion-safe:transition-[width] motion-safe:duration-200 motion-safe:ease-out',
        ]}
        style={{ width: sidebarHidden() ? '0px' : `${sidebarWidth()}px` }}
      >
        <div class="flex shrink-0" style={{ width: `${sidebarWidth()}px` }}>
          <Errored fallback={(error) => <Failed error={error()} />}>
            <Loading fallback={<nav class="flex-1" />}>
              <NextSidebar />
              <HoldMusic />
            </Loading>
          </Errored>
        </div>
      </div>

      <main
        class={[
          'relative flex min-w-0 flex-1 flex-col overflow-hidden bg-bg',
          'md:my-2 md:mr-2 md:rounded-sheet md:border md:border-line md:shadow-2xs',
          sidebarHidden() && 'md:ml-2',
        ]}
        style={{ '--sidebar-w': '0px', '--panel-w': '0px' }}
      >
        <div class="flex min-h-0 flex-1">
          {/* Inline mode: the files or changes sit beside the page they open
              into, inside the card, so a diff gets the card's full width. */}
          <Show when={panelMode() === 'tabs' && centreView() !== 'chat'}>
            <div class="hidden w-80 shrink-0 border-r border-line md:flex">
              <Loading fallback={<aside class="flex-1" />}>
                <NextPanel tabs={false} />
              </Loading>
            </div>
          </Show>
          <div class="@container flex min-w-0 flex-1 flex-col">
            {props.children}
          </div>
        </div>
      </main>

      {/* Side mode: a column on the ground from xl, like the sidebar. */}
      <Show when={panelMode() === 'side' && !noPanels() && inWorkspace()}>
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
              <NextPanel />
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
            <NextSidebar />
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
            <NextPanel onClose={closeDrawer} />
          </Loading>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
