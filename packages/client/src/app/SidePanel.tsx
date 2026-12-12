import { useLocation } from '@solidjs/router';
import { Dynamic } from '@solidjs/web';
import { Errored, For, Loading, Show, createMemo } from 'solid-js';

import { PanelHeader } from './panel';
import { openFromSearch } from '../files/files';
import { filesTab } from '../files/FilesTab';
import { gitTab } from '../git/GitTab';
import { useCurrentWorkspace } from '../projects/projects';
import Empty from '@bica/ui/empty/Empty';
import { Tabs, TabsList, TabsPanel, TabsTab } from '@bica/ui/tabs/Tabs';
import Failed from '@bica/ui/failed/Failed';
import { stored } from '../ui/stored';
import { ToolButton } from './sidebar/Sidebar';
import { CloseIcon } from '@bica/ui/icons/icons';
import { reportError, track } from '../telemetry/telemetry';

export type PanelTab = 'files' | 'git';
const TABS = { files: filesTab, git: gitTab } as const;

const [picked, setPicked] = stored<PanelTab>('sidePanel.tab', 'git', [
  'files',
  'git',
]);

// The workspace's files and changes, for the side column and the phone's
// sheet.
export default function SidePanel(props: {
  // In the side column on the grey ground; the page's header hides it.
  column?: boolean;
  onClose?: () => void;
  class?: string;
}) {
  const location = useLocation();
  const current = useCurrentWorkspace();
  const tab = () => TABS[picked()];
  const open = createMemo(
    () =>
      /^\/[ps]\//.test(location.pathname)
        ? openFromSearch(location.search)
        : undefined,
    { name: 'sidePanelOpen' },
  );
  return (
    <Tabs
      value={picked()}
      onValueChange={(t) => {
        if (!t) return;
        if (t !== picked()) track('side_panel_tab_open', { tab: t });
        setPicked(t);
      }}
      class={[
        'min-w-0 flex-1 overflow-hidden',
        // What it sits on, for sticky rows and trees that must be opaque:
        // the grey ground as a column, the sheet's white as a sheet.
        props.column
          ? '[--side-bg:var(--color-ground)]'
          : '[--side-bg:var(--color-bg)]',
        props.class,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <aside
        class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
        aria-label="Workspace"
      >
        <PanelHeader
          end={
            <>
              {/* Only Changes has header buttons. */}
              <Show when={'actions' in tab() ? gitTab.actions : undefined}>
                {(actions) => <Dynamic component={actions()} />}
              </Show>
              <Show when={props.onClose}>
                <ToolButton
                  icon={CloseIcon}
                  label="Close"
                  onClick={props.onClose}
                />
              </Show>
            </>
          }
        >
          {/* Grey, not BoardUI's blue: the accent is kept for what needs
              you, and a panel stays quiet next to the page. */}
          <TabsList aria-label="Side panel" variant="gray">
            <For each={[gitTab, filesTab]}>
              {(t) => (
                <TabsTab value={t.id as PanelTab} icon={t.icon}>
                  {t.label}
                </TabsTab>
              )}
            </For>
          </TabsList>
        </PanelHeader>
        <Errored fallback={(error) => <Failed error={reportError(error())} />}>
          <Loading
            on={[location.pathname, current()?.workspace.path, picked()]}
          >
            <Show
              when={current()}
              fallback={
                <Empty>Open a project or session to see its files</Empty>
              }
            >
              {(c) => (
                <TabsPanel
                  value={picked()}
                  class="flex min-h-0 min-w-0 flex-1 flex-col"
                >
                  <Dynamic
                    component={tab().content}
                    workspace={c().ref}
                    open={open()}
                  />
                </TabsPanel>
              )}
            </Show>
          </Loading>
        </Errored>
      </aside>
    </Tabs>
  );
}
