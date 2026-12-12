import { Title } from '@solidjs/meta';
import { useLocation } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import { Errored, Loading, createMemo, onSettled } from 'solid-js';

import CommandPalette from './app/palette/CommandPalette';
import ContextMenu from '@bica/ui/context-menu/ContextMenu';
import Confirm from '@bica/ui/confirm/Confirm';
import DataToggle from './app/DataToggle';
import Toaster from '@bica/ui/toast/Toast';
import Failed from '@bica/ui/failed/Failed';
import EditProject from './projects/EditProject';
import BotDialog from './bots/BotDialog';
import ProjectPicker from './projects/ProjectPicker';
import ArchiveDialog from './sessions/ArchiveDialog';
import TopBar from './app/TopBar';
import Shell from './app/Shell';
import { closeDrawer } from './ui/layout';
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
          <Shell>
            <Errored
              fallback={(error) => <Failed error={reportError(error())} />}
            >
              <Page>{props.children}</Page>
            </Errored>
          </Shell>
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
