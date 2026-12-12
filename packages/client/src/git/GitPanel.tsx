import { useNavigate } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import { For, Show, createSignal } from 'solid-js';

import { copyText } from '@bica/ui/clipboard/clipboard';
import { closeDrawer } from '../ui/layout';
import type { GitChange, GitStatus, WorkspaceRef } from '@bica/shared/protocol';
import {
  commit,
  discard,
  pull,
  push,
  stage,
  suggestMessage,
  unstage,
} from './git';
import { workspaceHref, type View } from '../files/files';
import { pin } from '../pins/pins';
import ChangeList from '../files/ChangeList';
import CommitBox, { type CommitAction } from './CommitBox';
import History from './History';
import { Button } from '@bica/ui/button/Button';
import { RollingNumber } from '@bica/ui/rolling-number/RollingNumber';
import { toast } from '@bica/ui/toast/Toast';
import Chevron from '@bica/ui/chevron/Chevron';
import { contextMenu, type MenuEntry } from '@bica/ui/context-menu/ContextMenu';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  BranchIcon,
  CopyIcon,
  FilesIcon,
  MinusIcon,
  PinIcon,
  PlusIcon,
  DeleteIcon,
  DiscardIcon,
} from '@bica/ui/icons/icons';
import { confirmAction } from '@bica/ui/confirm/Confirm';
import { trayCardClass, trayClass } from '@bica/ui/settings-card/SettingsCard';
import { errorText } from '../ui/errors';

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

/** Asks before throwing changes away; new files get deleted. */
async function confirmDiscard(changes: GitChange[]) {
  if (!changes.length) return false;
  const untracked = changes.filter((c) => c.status === 'U').length;
  const question =
    changes.length === 1
      ? untracked
        ? `Delete ${changes[0]!.path}?`
        : `Discard changes to ${changes[0]!.path}?`
      : `Discard changes to ${plural(changes.length, 'file')}?` +
        (untracked
          ? ` ${plural(untracked, 'untracked file')} will be deleted.`
          : '');
  return confirmAction({
    title: untracked ? 'Delete files?' : 'Discard changes?',
    message: `${question} This can't be undone.`,
    action: untracked ? 'Delete' : 'Discard',
  });
}

/**
 * The workspace's repo, then each submodule with something to do, as its
 * own section: separate repos make separate commits.
 */
export default function GitPanel(props: {
  workspace: WorkspaceRef;
  status: GitStatus;
  open?: { path: string; view: View };
}) {
  const many = () => props.status.submodules.length > 0;
  return (
    <div class="flex flex-1 flex-col gap-2 overflow-y-auto overscroll-contain px-2 pb-[max(--spacing(2),env(safe-area-inset-bottom))]">
      <Repo
        workspace={props.workspace}
        repo=""
        title={many() ? props.workspace.cwd.split('/').pop() : undefined}
        status={props.status}
        open={props.open}
      />
      <For each={props.status.submodules} keyed={(s) => s.path}>
        {(sub) => (
          <div>
            <Repo
              workspace={props.workspace}
              repo={sub().path}
              title={sub().path}
              status={sub()}
              open={props.open}
            />
          </div>
        )}
      </For>
    </div>
  );
}

function Repo(props: {
  workspace: WorkspaceRef;
  // A submodule's path; '' for the workspace's own repo.
  repo: string;
  // Shown, and collapsible, when there is more than one repo.
  title?: string;
  status: GitStatus;
  open?: { path: string; view: View };
}) {
  const navigate = useNavigate();
  const [folded, setFolded] = createSignal(false);
  const [error, setError] = createSignal('');
  const [busy, setBusy] = createSignal<string | false>(false);
  const [closed, setClosed] = createSignal<Record<string, boolean>>({});

  const staged = () => props.status.staged;
  const unstaged = () => props.status.unstaged;
  // Nothing staged: Commit takes everything, like `git commit --all` plus new files.
  const commitAll = () => !staged().length && unstaged().length > 0;
  const toCommit = () => (commitAll() ? unstaged() : staged());

  // Long work you want to hear back from (commit, push, pull) also gets a
  // toast whose spinner turns into a check or a cross.
  const run = async (
    label: string,
    work: (ref: WorkspaceRef, repo: string) => Promise<unknown>,
    say?: { loading: string; success: string; error: string },
  ) => {
    setBusy(label);
    try {
      const p = work(props.workspace, props.repo);
      await (say
        ? toast.promise(p, {
            loading: say.loading,
            success: say.success,
            error: (e) => ({
              title: say.error,
              description: errorText(e),
            }),
          })
        : p);
      setError('');
      return true;
    } catch (e) {
      setError(errorText(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const onCommit = async (text: string, action?: string) => {
    const amend = action === 'amend';
    // Amend rewords or adds what's staged; it never sweeps in everything.
    const all = commitAll() && !amend;
    const n = toCommit().length;
    const subject = text.split('\n')[0] || 'the last commit';
    const ok = await run(
      amend ? 'amend' : 'commit',
      (ref, repo) => commit(ref, text, { all, amend, repo }),
      {
        loading: amend
          ? 'Amending the last commit…'
          : `Committing ${plural(n, 'file')}…`,
        success: amend ? `Amended: ${subject}` : `Committed: ${subject}`,
        error: amend ? 'Amend failed' : 'Commit failed',
      },
    );
    if (ok && action === 'push') await run('push', push, pushSay());
    return ok;
  };

  const commitActions = (): CommitAction[] => [
    {
      id: 'push',
      label: 'Commit and push',
      icon: <ArrowUpIcon />,
      disabled: !toCommit().length && 'Nothing to commit',
    },
    {
      id: 'amend',
      label: 'Amend last commit',
      icon: <PlusIcon />,
      keepsMessage: true,
      disabled: !props.status.recent.length && 'No commit to amend',
    },
  ];

  const toggle = (view: Exclude<View, 'file'>, paths?: string[]) =>
    run('stage', (ref, repo) =>
      view === 'staged' ? unstage(ref, paths, repo) : stage(ref, paths, repo),
    );

  const onDiscard = async (changes: GitChange[]) => {
    if (!(await confirmDiscard(changes))) return;
    const paths = changes.map((c) => c.path);
    void run('discard', (ref, repo) => discard(ref, paths, repo));
  };

  const pushSay = () => {
    const s = props.status;
    return s.upstream
      ? {
          loading: `Pushing to ${s.upstream}…`,
          success: `Pushed to ${s.upstream}`,
          error: 'Push failed',
        }
      : {
          loading: `Publishing ${s.branch}…`,
          success: `Published ${s.branch}`,
          error: 'Publish failed',
        };
  };

  const Sync = () => {
    const s = () => props.status;
    const canPush = () => s().ahead > 0 || (!s().upstream && !!s().branch);
    return (
      <div class="flex h-9 items-center gap-1.5 pr-1 pl-2.5 touch:h-11">
        <span class="text-muted">
          <BranchIcon />
        </span>
        <span
          class="min-w-0 flex-1 truncate text-ui font-medium"
          title={s().upstream ? `Tracking ${s().upstream}` : 'No upstream'}
        >
          {s().branch ?? 'Detached HEAD'}
        </span>
        <Show when={s().behind > 0}>
          <Button
            variant="secondary"
            size="xs"
            title={`Pull ${plural(s().behind, 'commit')} (fast-forward)`}
            loading={busy() === 'pull'}
            disabled={!!busy() && busy() !== 'pull'}
            onClick={() =>
              void run('pull', pull, {
                loading: `Pulling ${plural(s().behind, 'commit')}…`,
                success: `Pulled ${plural(s().behind, 'commit')}`,
                error: 'Pull failed',
              })
            }
          >
            <ArrowDownIcon />
            <RollingNumber value={s().behind} />
          </Button>
        </Show>
        <Show when={canPush()}>
          <Button
            variant="secondary"
            size="xs"
            title={
              s().upstream
                ? `Push ${plural(s().ahead, 'commit')} to ${s().upstream}`
                : 'Publish this branch'
            }
            loading={busy() === 'push'}
            disabled={!!busy() && busy() !== 'push'}
            onClick={() => void run('push', push, pushSay())}
          >
            <ArrowUpIcon />
            {s().upstream ? <RollingNumber value={s().ahead} /> : 'Publish'}
          </Button>
        </Show>
      </div>
    );
  };

  const CommitBoxHere = () => (
    <CommitBox
      label={!toCommit().length ? '' : commitAll() ? 'Commit all' : 'Commit'}
      hint={
        commitAll()
          ? `Nothing is staged: commit all ${plural(unstaged().length, 'file')}.`
          : `Commit ${plural(staged().length, 'staged file')}.`
      }
      busy={busy()}
      suggest={(fresh) =>
        suggestMessage(props.workspace, {
          all: commitAll(),
          fresh,
          repo: props.repo,
        })
      }
      onCommit={onCommit}
      actions={commitActions}
      error={error()}
    />
  );

  // A tray's title row: a label, its count, and the totals, as BoardUI's
  // changes panel heads its list. The chevron and the section's button show
  // on hover, and always on touch. It sticks while its list scrolls under.
  const SectionHeader = (p: {
    id: string;
    title: string;
    count?: number;
    // Lines added and removed across the section, rolling as they change.
    lines?: { added: number; removed: number };
    menu?: () => MenuEntry[];
    children?: JSX.Element;
  }) => (
    <h3
      class="group context-target sticky top-0 z-10 flex h-9 items-center gap-1 rounded-t-sheet bg-panel pr-1 touch:h-11"
      {...(p.menu ? contextMenu(p.menu) : {})}
    >
      <button
        class="flex h-full min-w-0 flex-1 items-center gap-1.5 px-2.5 text-left text-ui font-medium text-fg"
        aria-expanded={closed()[p.id] ? 'false' : 'true'}
        onClick={() => setClosed((c) => ({ ...c, [p.id]: !c[p.id] }))}
      >
        <span class="truncate">{p.title}</span>
        <Show when={p.count !== undefined}>
          <span class="font-normal text-muted tabular-nums">
            {p.count?.toLocaleString()}
          </span>
        </Show>
        <span
          class={[
            'grid text-muted transition-opacity [&_svg]:size-3.5',
            closed()[p.id]
              ? 'opacity-100'
              : 'opacity-0 group-hover:opacity-100 touch:opacity-100',
          ]}
        >
          <Chevron open={!closed()[p.id]} />
        </span>
      </button>
      <Show when={p.lines && (p.lines.added || p.lines.removed)}>
        <span
          class="flex shrink-0 gap-1 px-1 text-meta tabular-nums"
          title="Lines added and removed"
        >
          <span class="text-added">
            +
            <RollingNumber
              value={p.lines!.added}
              format={(n) => n.toLocaleString()}
            />
          </span>
          <span class="text-removed">
            −
            <RollingNumber
              value={p.lines!.removed}
              format={(n) => n.toLocaleString()}
            />
          </span>
        </span>
      </Show>
      {p.children}
    </h3>
  );

  const Section = (p: {
    title: string;
    view: Exclude<View, 'file'>;
    changes: GitChange[];
  }) => {
    const isStaged = () => p.view === 'staged';
    const rowMenu = (changes: GitChange[]): MenuEntry[] => {
      const one = changes.length === 1 ? changes[0] : undefined;
      const paths = changes.map((c) => c.path);
      const n = one ? '' : ` ${plural(changes.length, 'file')}`;
      return [
        {
          label: (isStaged() ? 'Unstage' : 'Stage') + n,
          icon: isStaged() ? <MinusIcon /> : <PlusIcon />,
          onSelect: () => void toggle(p.view, paths),
        },
        ...(one
          ? [
              {
                label: 'Open file',
                icon: <FilesIcon />,
                disabled: one.status === 'D' && 'Deleted',
                onSelect: () => {
                  closeDrawer();
                  navigate(
                    workspaceHref(props.workspace, {
                      path: one.path,
                      view: 'file',
                    }),
                  );
                },
              },
              {
                label: 'Pin to the sidebar',
                icon: <PinIcon />,
                onSelect: () =>
                  void pin({
                    ...props.workspace,
                    kind: 'file',
                    path: one.path,
                    view: p.view,
                  }),
              },
            ]
          : []),
        {
          label: one ? 'Copy path' : 'Copy paths',
          icon: <CopyIcon />,
          onSelect: () => void copyText(paths.join('\n')),
        },
        ...(isStaged()
          ? []
          : [
              'separator' as const,
              {
                label:
                  one?.status === 'U'
                    ? 'Delete file'
                    : `Discard changes${one ? '' : ` to${n}`}`,
                icon: one?.status === 'U' ? <DeleteIcon /> : <DiscardIcon />,
                danger: true,
                disabled:
                  changes.some((c) => c.status === '!') &&
                  'Resolve the conflict first',
                onSelect: () => void onDiscard(changes),
              },
            ]),
      ];
    };
    return (
      <section class={trayClass}>
        <SectionHeader
          id={p.view}
          title={p.title}
          count={p.changes.length}
          lines={{
            added: p.changes.reduce((n, c) => n + (c.added ?? 0), 0),
            removed: p.changes.reduce((n, c) => n + (c.removed ?? 0), 0),
          }}
          menu={() => [
            {
              label: isStaged() ? 'Unstage all' : 'Stage all',
              icon: isStaged() ? <MinusIcon /> : <PlusIcon />,
              onSelect: () => void toggle(p.view),
            },
            ...(isStaged()
              ? []
              : [
                  {
                    label: 'Discard all changes',
                    icon: <DiscardIcon />,
                    danger: true,
                    onSelect: () =>
                      void onDiscard(p.changes.filter((c) => c.status !== '!')),
                  },
                ]),
          ]}
        >
          <Button
            square
            variant="ghost"
            size="xs"
            class="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 touch:opacity-100"
            title={isStaged() ? 'Unstage all' : 'Stage all'}
            disabled={!!busy()}
            onClick={() => void toggle(p.view)}
          >
            {isStaged() ? <MinusIcon /> : <PlusIcon />}
          </Button>
        </SectionHeader>
        <Show when={!closed()[p.view]}>
          <div class={[trayCardClass, 'py-1 [--side-bg:var(--color-surface)]']}>
            <ChangeList
              changes={p.changes}
              open={props.open?.view === p.view ? props.open.path : undefined}
              onOpen={(c) => {
                closeDrawer();
                navigate(
                  workspaceHref(props.workspace, {
                    path: c.path,
                    view: p.view,
                  }),
                );
              }}
              menu={rowMenu}
            />
          </div>
        </Show>
      </section>
    );
  };

  const Commits = () => (
    <section class={trayClass}>
      <SectionHeader id="recent" title="Commits" />
      <Show when={!closed().recent}>
        <div class={trayCardClass}>
          <History
            workspace={props.workspace}
            repo={props.repo}
            status={props.status}
          />
        </div>
      </Show>
    </section>
  );

  const RepoHeader = (p: { title: string }) => (
    <h2 class="flex h-9 items-center pt-1 touch:h-11">
      <button
        class="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-lg px-1.5 text-left text-ui font-medium transition-colors hover:bg-hover touch:h-10"
        aria-expanded={folded() ? 'false' : 'true'}
        onClick={() => setFolded((f) => !f)}
      >
        <Chevron open={!folded()} />
        <span class="truncate">{p.title}</span>
        <Show when={folded()}>
          <span class="ml-auto shrink-0 text-meta font-normal text-muted tabular-nums">
            {plural(staged().length + unstaged().length, 'change')}
          </span>
        </Show>
      </button>
    </h2>
  );

  return (
    <div class="flex flex-col gap-2">
      <Show when={props.title}>
        {(title) => <RepoHeader title={title()} />}
      </Show>
      <Show when={!folded()}>
        <Body />
      </Show>
    </div>
  );

  function Body() {
    return (
      <>
        <section class={trayClass} aria-label="Commit">
          <Sync />
          <CommitBoxHere />
        </section>
        <Show when={staged().length}>
          <Section title="Staged" view="staged" changes={staged()} />
        </Show>
        <Show when={unstaged().length}>
          <Section title="Changes" view="changes" changes={unstaged()} />
        </Show>
        <Show when={!staged().length && !unstaged().length}>
          <p class="px-3 py-1 text-ui text-muted">No changes</p>
        </Show>
        <Show when={props.status.recent.length}>
          <Commits />
        </Show>
      </>
    );
  }
}
