import { Show } from 'solid-js';

import type { WorkspaceRef } from '@bica/shared/protocol';
import type { Open } from '../files/files';
import { asList, toggleAsList } from '../files/ChangeList';
import { Button } from '@bica/ui/button/Button';
import Empty from '@bica/ui/empty/Empty';
import { CommitIcon, ListIcon, TreeIcon } from '@bica/ui/icons/icons';
import { useGitStatus } from './git';
import GitPanel from './GitPanel';

/** The side panel's Changes tab; its id keeps the older name, as stored. */
export const gitTab = {
  id: 'git',
  label: 'Changes',
  icon: CommitIcon,
  actions: GitTabActions,
  content: GitTab,
};

function GitTab(props: { workspace: WorkspaceRef; open: Open | undefined }) {
  const status = useGitStatus(() => props.workspace);
  return (
    <Show when={status()} fallback={<Empty>Not a git repository</Empty>}>
      {(s) => (
        <GitPanel workspace={props.workspace} status={s()} open={props.open} />
      )}
    </Show>
  );
}

// In the panel's header while the Changes tab is picked.
function GitTabActions() {
  return (
    <Button
      square
      variant="ghost"
      size="small"
      title={asList() ? 'Show changes as a tree' : 'Show changes as a list'}
      onClick={toggleAsList}
    >
      {asList() ? <TreeIcon /> : <ListIcon />}
    </Button>
  );
}
