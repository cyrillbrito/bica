import { useNavigate } from '@solidjs/router';

import type { GitStatus, WorkspaceRef } from '@bica/shared/protocol';
import { repos, useGitStatus } from '../git/git';
import { copyText } from '@bica/ui/clipboard/clipboard';
import { CodeIcon, CopyIcon, FilesIcon, PinIcon } from '@bica/ui/icons/icons';
import { closeDrawer } from '../ui/layout';
import { TREE_STATUS } from './ChangeList';
import FileTree from './FileTree';
import { openInEditor, useFiles, workspaceHref, type Open } from './files';
import { pin } from '../pins/pins';

/** The side panel's Files tab: the workspace's tree, marked with git changes. */
export const filesTab = {
  id: 'files',
  label: 'Files',
  icon: FilesIcon,
  content: FilesTab,
};

function FilesTab(props: { workspace: WorkspaceRef; open: Open | undefined }) {
  const navigate = useNavigate();
  const status = useGitStatus(() => props.workspace);
  const files = useFiles(() => props.workspace);
  return (
    <FileTree
      paths={files()}
      remember={`${props.workspace.projectId}\n${props.workspace.cwd}`}
      status={treeStatus(status())}
      selected={props.open?.view === 'file' ? props.open.path : undefined}
      onOpen={(path) => {
        closeDrawer();
        navigate(workspaceHref(props.workspace, { path, view: 'file' }));
      }}
      menu={(paths) => [
        ...(paths.length === 1
          ? [
              {
                label: 'Open in editor',
                icon: <CodeIcon />,
                onSelect: () => void openInEditor(props.workspace, paths[0]),
              },
              {
                label: 'Pin to the sidebar',
                icon: <PinIcon />,
                onSelect: () =>
                  void pin({
                    ...props.workspace,
                    kind: 'file',
                    path: paths[0]!,
                    view: 'file',
                  }),
              },
            ]
          : []),
        {
          label: paths.length === 1 ? 'Copy path' : 'Copy paths',
          icon: <CopyIcon />,
          onSelect: () => void copyText(paths.join('\n')),
        },
      ]}
    />
  );
}

// Unstaged wins: it's what the file on disk looks like now.
function treeStatus(status: GitStatus | null | undefined) {
  const map = new Map<string, (typeof TREE_STATUS)[keyof typeof TREE_STATUS]>();
  for (const c of (status ? repos(status) : []).flatMap((r) => [
    ...r.staged,
    ...r.unstaged,
  ]))
    map.set(c.path, TREE_STATUS[c.status]);
  return [...map].map(([path, status]) => ({ path, status }));
}
