import { Title } from '@solidjs/meta';
import { useLocation } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import { Errored, Loading, Show, createMemo, onSettled } from 'solid-js';

import CommandPalette from './app/palette/CommandPalette';
import ContextMenu from './ui/ContextMenu';
import Confirm from './ui/Confirm';
import DataToggle from './app/DataToggle';
import Toaster from './ui/Toast';
import Failed from './ui/Failed';
import SidePanel from './app/SidePanel';
import EditProject from './projects/EditProject';
import BotDialog from './bots/BotDialog';
import ProjectPicker from './projects/ProjectPicker';
import ArchiveDialog from './sessions/ArchiveDialog';
import Resizer from './ui/Resizer';
import Sidebar from './app/sidebar/Sidebar';
import TopBar from './app/TopBar';
import NextShell from './app/next/NextShell';
import { isNext } from './app/next/mode';
import {
  closeDrawer,
  drawer,
  sidePanelHidden,
  sidePanelMax,
  sidePanelW,
  sidePanelWidth,
  noPanels,
  setSidePanelW,
  setSidebarW,
  sidebarHidden,
  sidebarMax,
  sidebarW,
  sidebarWidth,
  sliding,
} from './ui/layout';
import { Router, pageOf } from './router';
import { Telemetry, reportError } from './telemetry/telemetry';
import './App.css';

// Without `on`, a navigation holds the old page until the new one's data
// arrives, so a tap looks ignored. With it, the new page's frame shows at
// once and fills in: no spinner, just an answer to the tap. Keyed by the kind
// of page: within one kind, the page keeps its frame and its own boundaries
// wait for the rest (the session page does).
function Page(props: { children: JSX.Element }) {
  const location = useLocation();
  const kind = createMemo(
    () => {
      const page = pageOf(location);
      return page.kind === 'other' ? page.name : page.kind;
    },
    { name: 'pageKind' },
  );
  return (
    <Loading on={kind()} fallback={<TopBar />}>
      {props.children}
    </Loading>
  );
}

export default function App() {
  onSettled(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeDrawer();
    };
    // An overlay left open would turn into a column and keep main inert.
    const queries = ['(min-width: 48rem)', '(min-width: 80rem)'].map((q) =>
      matchMedia(q),
    );
    addEventListener('keydown', onKey);
    queries.forEach((q) => q.addEventListener('change', closeDrawer));
    return () => {
      removeEventListener('keydown', onKey);
      queries.forEach((q) => q.removeEventListener('change', closeDrawer));
    };
  });

  return (
    <Router>
      {(props) => (
        <>
          <Title>Bica</Title>
          <Show
            when={!isNext()}
            fallback={
              <NextShell>
                <Errored fallback={(error) => <Failed error={error()} />}>
                  <Page>{props.children}</Page>
                </Errored>
              </NextShell>
            }
          >
            <div class="flex h-dvh overflow-hidden">
              {/* Phone: drawer from the left. md+: a column. */}
              <div
                class={[
                  'fixed inset-y-0 left-0 z-30 flex w-[min(18rem,85vw)] transition-[translate,visibility] duration-200 ease-drawer',
                  'md:relative md:w-(--w) md:min-w-0 md:shrink-0 md:translate-x-0',
                  // Hidden is zero wide, not gone, so it can slide: the content
                  // keeps its width and is pushed out past the left edge.
                  'md:justify-end md:[&>nav]:min-w-(--full)',
                  sliding() &&
                    'md:motion-safe:transition-[width,visibility] md:motion-safe:duration-200 md:motion-safe:ease-out',
                  (sidebarHidden() || sliding()) && 'md:overflow-hidden',
                  drawer() === 'sidebar'
                    ? 'translate-x-0 shadow-sheet md:shadow-none'
                    : 'invisible -translate-x-full',
                  sidebarHidden() ? 'md:invisible' : 'md:visible',
                ]}
                style={{
                  '--w': sidebarHidden() ? '0px' : `${sidebarW()}px`,
                  '--full': `${sidebarW()}px`,
                }}
              >
                <Resizer
                  class="hidden md:block"
                  side="right"
                  label="Resize sessions"
                  width={sidebarW()}
                  min={sidebarWidth.min}
                  initial={sidebarWidth.initial}
                  max={sidebarMax()}
                  onResize={setSidebarW}
                />
                {/* Blank until the data arrives: it is quick, a spinner would only flash. */}
                <Errored
                  fallback={(error) => <Failed error={reportError(error())} />}
                >
                  <Loading fallback={<nav class="flex-1 bg-panel" />}>
                    <Sidebar />
                  </Loading>
                </Errored>
              </div>

              <main
                class={[
                  '@container flex min-w-0 flex-1 flex-col',
                  // The panels' widths glide with the panels, so the chat column
                  // follows them frame by frame (chat-column in App.css).
                  sliding() &&
                    'motion-safe:transition-[--sidebar-w,--panel-w] motion-safe:duration-200 motion-safe:ease-out',
                ]}
                inert={drawer() !== null}
                style={{
                  '--sidebar-w': `${sidebarHidden() ? 0 : sidebarW()}px`,
                  '--panel-w': `${noPanels() || sidePanelHidden() ? 0 : sidePanelW()}px`,
                }}
              >
                <Errored
                  fallback={(error) => <Failed error={reportError(error())} />}
                >
                  <Page>{props.children}</Page>
                </Errored>
              </main>

              {/* Phone: bottom sheet. md–xl: drawer from the right. xl+: a column. */}
              <Show when={!noPanels()}>
                <div
                  class={[
                    'fixed inset-x-0 bottom-0 z-30 flex h-[85dvh] overflow-hidden rounded-t-sheet transition-[translate,visibility] duration-200 ease-drawer',
                    'md:inset-y-0 md:left-auto md:h-auto md:w-96 md:max-w-[85vw] md:rounded-none',
                    'xl:relative xl:w-(--w) xl:max-w-none xl:min-w-0 xl:shrink-0 xl:translate-0',
                    // Like the sidebar: zero wide when hidden, content slides out right.
                    'xl:[&>aside]:min-w-(--full)',
                    sliding() &&
                      'xl:motion-safe:transition-[width,visibility] xl:motion-safe:duration-200 xl:motion-safe:ease-out',
                    sidePanelHidden() || sliding()
                      ? 'xl:overflow-hidden'
                      : 'xl:overflow-visible',
                    drawer() === 'side-panel'
                      ? 'translate-0 shadow-sheet xl:shadow-none'
                      : 'invisible translate-y-full md:translate-x-full md:translate-y-0',
                    sidePanelHidden() ? 'xl:invisible' : 'xl:visible',
                  ]}
                  style={{
                    '--w': sidePanelHidden() ? '0px' : `${sidePanelW()}px`,
                    '--full': `${sidePanelW()}px`,
                  }}
                >
                  <Resizer
                    class="hidden xl:block"
                    side="left"
                    label="Resize files and changes"
                    width={sidePanelW()}
                    min={sidePanelWidth.min}
                    initial={sidePanelWidth.initial}
                    max={sidePanelMax()}
                    onResize={setSidePanelW}
                  />
                  <Loading fallback={<aside class="flex-1 bg-panel" />}>
                    <SidePanel />
                  </Loading>
                </div>
              </Show>

              <Show when={drawer()}>
                <button
                  class={[
                    'fixed inset-0 z-20 cursor-default bg-backdrop',
                    drawer() === 'sidebar' ? 'md:hidden' : 'xl:hidden',
                  ]}
                  aria-label="Close panel"
                  tabindex="-1"
                  onClick={closeDrawer}
                />
              </Show>
            </div>
          </Show>
          <ProjectPicker />
          {/* Reads the projects topic, which the root mount mustn't wait on. */}
          <Loading>
            <EditProject />
            <BotDialog />
          </Loading>
          <ArchiveDialog />
          <CommandPalette />
          <ContextMenu />
          <Confirm />
          <Toaster />
          <Telemetry />
          {import.meta.env.DEV && <DataToggle />}
        </>
      )}
    </Router>
  );
}
