import { Title } from '@solidjs/meta';
import { useLocation, type RouteProps } from '@solidjs/router';
import { Show, createMemo } from 'solid-js';

import OpenFile from '../../files/OpenFile';
import CommitView from '../../git/CommitView';
import { commitFromSearch, sameCommit } from '../../git/git';
import PullRequestBadge from '../../projects/PullRequestBadge';
import TopBar from '../../app/TopBar';
import NewSession from '../../sessions/NewSession';
import { buttonClass } from '@bica/ui/button/Button';
import Empty from '@bica/ui/empty/Empty';
import { FolderIcon } from '@bica/ui/icons/icons';
import { paths } from '../../router';
import { workspaceName } from '../../projects/projects';
import { openFromSearch, sameOpen, workspaceHref } from '../../files/files';
import { useCurrentWorkspace } from '../../projects/projects';

export default function WorkspacePage(_props: RouteProps<'/p/:id'>) {
  const location = useLocation();
  const current = useCurrentWorkspace();
  const open = createMemo(() => openFromSearch(location.search), {
    name: 'openFile',
    equals: sameOpen,
  });
  const commit = createMemo(() => commitFromSearch(location.search), {
    name: 'openCommit',
    equals: sameCommit,
  });

  return (
    <Show
      when={current()}
      fallback={
        <>
          <Title>Workspace not found</Title>
          <TopBar />
          <Empty
            icon={<FolderIcon />}
            title="Workspace not found"
            action={
              <a
                href={paths()}
                class={buttonClass({
                  plain: true,
                  variant: 'secondary',
                  size: 'small',
                })}
              >
                <span class="px-0.5">Go home</span>
              </a>
            }
          >
            Its folder was removed, or the link is old.
          </Empty>
        </>
      }
    >
      {(c) => {
        const name = () => workspaceName(c().project, c().workspace.path);
        return (
          <Show
            when={commit() || open()}
            fallback={
              <>
                <Title>{name()}</Title>
                <TopBar bare />
                <NewSession at={c().ref} />
              </>
            }
          >
            <Title>
              {(commit()?.path ?? open()?.path)?.split('/').pop() ??
                commit()?.hash.slice(0, 7)}
            </Title>
            <TopBar>
              <h1 class="truncate font-semibold">{name()}</h1>
              <Show when={c().workspace.branch}>
                <span class="truncate font-mono text-meta text-muted">
                  {c().workspace.branch}
                </span>
              </Show>
              <Show when={c().workspace.pr}>
                {(pr) => <PullRequestBadge pr={pr()} />}
              </Show>
            </TopBar>
            <div class="flex min-h-0 flex-1 flex-col border-t border-line">
              <Show
                when={commit()}
                fallback={
                  <OpenFile
                    workspace={c()}
                    open={open()!}
                    href={(x) => workspaceHref(c().ref, x)}
                  />
                }
              >
                {(o) => <CommitView workspace={c().ref} open={o()} />}
              </Show>
            </div>
          </Show>
        );
      }}
    </Show>
  );
}
