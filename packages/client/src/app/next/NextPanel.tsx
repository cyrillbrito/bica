import { useLocation } from '@solidjs/router';
import { Dynamic } from '@solidjs/web';
import { Errored, Loading, Show, createMemo } from 'solid-js';

import {
  CloseIcon,
  FileList3Icon,
  GitCommitIcon,
  LayoutRightIcon,
} from '@bica/ui/icons/icons';
import { toggleSidePanel } from '../../ui/layout';
import { PANEL_CARD, PanelHeader, PillTabs } from './chrome';
import { openFromSearch } from '../../files/files';
import { filesTab } from '../../files/FilesTab';
import { gitTab } from '../../git/GitTab';
import { useCurrentWorkspace } from '../../projects/projects';
import Empty from '../../ui/Empty';
import Failed from '../../ui/Failed';
import { stored } from '../../ui/stored';
import { ToolButton } from './NextSidebar';

export type PanelTab = 'files' | 'git';
const TABS = { files: filesTab, git: gitTab } as const;

const [picked, setPicked] = stored<PanelTab>('next.panelTab', 'git', [
  'files',
  'git',
]);
export { picked as panelTab, setPicked as setPanelTab };

/**
 * The workspace's files and changes, for the side column, the phone's sheet,
 * and the inline column. `tabs` false: a parent picks the tab (the inline
 * column, where the centre header holds the switch).
 */
export default function NextPanel(props: {
  tabs?: boolean;
  // In the side column: the sidebar's card, so the two match.
  card?: boolean;
  onClose?: () => void;
  class?: string;
}) {
  const location = useLocation();
  const current = useCurrentWorkspace();
  const tab = () => TABS[picked()];
  // Only Git has header buttons.
  const open = createMemo(
    () =>
      /^\/[ps]\//.test(location.pathname)
        ? openFromSearch(location.search)
        : undefined,
    { name: 'nextPanelOpen' },
  );
  return (
    <aside
      class={[
        'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
        props.card && PANEL_CARD,
        props.class,
      ]}
      aria-label="Workspace"
    >
      <PanelHeader
        end={
          <>
            <Show when={'actions' in tab() ? gitTab.actions : undefined}>
              {(actions) => <Dynamic component={actions()} />}
            </Show>
            <Show when={props.card}>
              <ToolButton
                icon={LayoutRightIcon}
                label="Hide the side panel (⌥⌘B)"
                onClick={toggleSidePanel}
              />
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
        <Show
          when={props.tabs !== false}
          fallback={
            <span class="px-1 text-body-medium">
              {picked() === 'git' ? 'Changes' : 'Files'}
            </span>
          }
        >
          <PillTabs
            label="Side panel"
            value={picked()}
            onChange={setPicked}
            tabs={[
              { value: 'git', label: 'Changes', icon: GitCommitIcon },
              { value: 'files', label: 'Files', icon: FileList3Icon },
            ]}
          />
        </Show>
      </PanelHeader>
      <Errored fallback={(error) => <Failed error={error()} />}>
        <Loading on={[location.pathname, current()?.workspace.path, picked()]}>
          <Show
            when={current()}
            fallback={<Empty>Open a project or session to see its files</Empty>}
          >
            {(c) => (
              <div class="flex min-h-0 min-w-0 flex-1 flex-col">
                <Dynamic
                  component={tab().content}
                  workspace={c().ref}
                  open={open()}
                />
              </div>
            )}
          </Show>
        </Loading>
      </Errored>
    </aside>
  );
}
