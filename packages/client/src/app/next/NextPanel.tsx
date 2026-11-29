import { useLocation } from '@solidjs/router';
import { Dynamic } from '@solidjs/web';
import { Errored, Loading, Show, createMemo } from 'solid-js';

import {
  SegmentedControl,
  SegmentedControlItem,
} from '@bica/ui/segmented-control/SegmentedControl';
import { CloseIcon, FileList3Icon, GitCommitIcon } from '@bica/ui/icons/icons';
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
      class={['flex min-h-0 min-w-0 flex-1 flex-col', props.class]}
      aria-label="Workspace"
    >
      <header class="flex h-12 shrink-0 items-center gap-2 px-2">
        <Show
          when={props.tabs !== false}
          fallback={
            <span class="px-1 text-body-medium">
              {picked() === 'git' ? 'Changes' : 'Files'}
            </span>
          }
        >
          <SegmentedControl
            value={picked()}
            onValueChange={(v) => setPicked(v as PanelTab)}
            aria-label="Side panel"
          >
            <SegmentedControlItem value="git" class="gap-1.5">
              <GitCommitIcon class="size-4" />
              Changes
            </SegmentedControlItem>
            <SegmentedControlItem value="files" class="gap-1.5">
              <FileList3Icon class="size-4" />
              Files
            </SegmentedControlItem>
          </SegmentedControl>
        </Show>
        <span class="flex-1" />
        <Show when={'actions' in tab() ? gitTab.actions : undefined}>
          {(actions) => <Dynamic component={actions()} />}
        </Show>
        <Show when={props.onClose}>
          <ToolButton icon={CloseIcon} label="Close" onClick={props.onClose} />
        </Show>
      </header>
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
