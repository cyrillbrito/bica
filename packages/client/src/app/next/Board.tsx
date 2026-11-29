import { Title } from '@solidjs/meta';
import type { JSX } from '@solidjs/web';
import { For, Show, createMemo, createSignal } from 'solid-js';

import type { SessionStatus, SessionSummary } from '@bica/shared/protocol';
import { isBusy, needsYou, urgency } from '@bica/shared/status';
import { Badge, type BadgeColor } from '@bica/ui/badge/Badge';
import { Button } from '@bica/ui/button/Button';
import { Dialog, DialogContent, DialogHeader } from '@bica/ui/dialog/Dialog';
import {
  AddIcon,
  ArrowRightSIcon,
  ChatNewIcon,
  GitBranchIcon,
  GitPullRequestIcon,
  KanbanIcon,
  ListCheckIcon,
  Loader4Icon,
  MoneyDollarIcon,
  QuestionAnswerIcon,
  type Icon,
} from '@bica/ui/icons/icons';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@bica/ui/segmented-control/SegmentedControl';
import { kept } from '../../files/files';
import { useProjects } from '../../projects/projects';
import { paths } from '../../router';
import NewSessionForm from '../../sessions/NewSessionForm';
import { useSessions } from '../../sessions/sessions';
import StatusDot from '../../sessions/StatusDot';
import { useTerminals } from '../../terminals/terminals';
import { contextMenu } from '../../ui/ContextMenu';
import { age, elapsed, formatShort } from '../../ui/time';
import { stored } from '../../ui/stored';
import { workspaceGroups, type Group } from '../sidebar/groups';
import { createSidebarMenus } from '../sidebar/menus';
import { composing, setComposing } from './mode';
import NextTopBar from './NextTopBar';

/**
 * BoardUI's page header: a breadcrumb, the page's title, and its actions at
 * the end, the primary one filled.
 */
export function PageHeader(props: {
  crumbs: string[];
  title: JSX.Element;
  actions?: JSX.Element;
}) {
  return (
    <div class="flex flex-col gap-1 px-4 pb-3 md:px-6">
      <nav
        aria-label="Breadcrumb"
        class="flex items-center gap-1 text-caption-1-regular text-muted max-md:hidden"
      >
        <For each={props.crumbs}>
          {(c, i) => (
            <>
              <Show when={i() > 0}>
                <ArrowRightSIcon class="size-3.5 text-faint" />
              </Show>
              <span>{c}</span>
            </>
          )}
        </For>
      </nav>
      <div class="flex min-w-0 flex-wrap items-center gap-3">
        <h1 class="min-w-0 flex-1 truncate text-title-1-medium">
          {props.title}
        </h1>
        <div class="flex items-center gap-2">{props.actions}</div>
      </div>
    </div>
  );
}

/** A KPI card, as on BoardUI's dashboards: an icon tile, a label, a big number. */
function Stat(props: {
  icon: Icon;
  label: string;
  value: JSX.Element;
  note?: JSX.Element;
  tone?: BadgeColor;
}) {
  return (
    <div class="flex min-w-0 flex-col gap-3 rounded-tray bg-panel p-3 md:p-4">
      <span class="grid size-8 max-md:hidden place-items-center rounded-lg border border-line bg-surface text-muted shadow-2xs">
        {props.icon({ class: 'size-4' })}
      </span>
      <div class="flex min-w-0 flex-col gap-0.5">
        <span class="truncate text-body-regular text-muted">{props.label}</span>
        <span class="flex items-center gap-2">
          <span class="text-display-medium tabular-nums">{props.value}</span>
          <Show when={props.note}>
            <Badge color={props.tone ?? 'soft'} variant="caption">
              {props.note}
            </Badge>
          </Show>
        </span>
      </div>
    </div>
  );
}

// How each status reads on a card: BoardUI's priority chips, recoloured.
const CHIP: Record<SessionStatus, { label: string; color: BadgeColor }> = {
  waiting: { label: 'Waiting', color: 'orange' },
  error: { label: 'Failed', color: 'rose' },
  done: { label: 'Unread', color: 'blue' },
  running: { label: 'Running', color: 'lime' },
  retrying: { label: 'Retrying', color: 'yellow' },
  idle: { label: 'Idle', color: 'soft' },
};

function SessionCard(props: { session: SessionSummary; group?: Group }) {
  const s = () => props.session;
  const menus = createSidebarMenus({ rename: () => {} });
  const chip = () => CHIP[s().status];
  return (
    <a
      href={paths.s(s().id)()}
      class="context-target flex flex-col gap-2 rounded-card border border-line bg-surface p-3 shadow-2xs transition-[border-color,box-shadow] hover:border-line-strong hover:shadow-raised"
      {...contextMenu(() => menus.sessionMenu(s()))}
    >
      <div class="flex min-w-0 items-center gap-1 text-caption-1-regular text-muted">
        <span class="truncate">{props.group?.projectName ?? 'No project'}</span>
        <Show when={props.group?.worktree && props.group.branch}>
          {(b) => (
            <>
              <ArrowRightSIcon class="size-3.5 shrink-0 text-faint" />
              <GitBranchIcon class="size-3 shrink-0" />
              <span class="truncate font-mono">{b()}</span>
            </>
          )}
        </Show>
      </div>
      <div class="flex flex-wrap items-center gap-1.5">
        <Badge color={chip().color} variant="caption">
          {s().status === 'running' && s().runningSince
            ? `Running ${formatShort(elapsed(s().runningSince!))}`
            : chip().label}
        </Badge>
        <Show when={props.group?.pr}>
          {(pr) => (
            <Badge color="purple" variant="caption">
              <GitPullRequestIcon />#{pr().number}
            </Badge>
          )}
        </Show>
        <Show when={s().parent}>
          <Badge color="neutral" variant="caption">
            Child
          </Badge>
        </Show>
      </div>
      <span dir="auto" class="line-clamp-2 text-body-medium text-fg">
        {s().title || 'New session'}
      </span>
      <span class="flex items-center gap-2 text-caption-1-regular text-muted tabular-nums">
        <span>Updated {age(s().updatedAt)}</span>
        <Show when={s().cost >= 0.01}>
          <span class="text-faint">·</span>
          <span>${s().cost.toFixed(2)}</span>
        </Show>
      </span>
    </a>
  );
}

type Column = {
  key: string;
  label: string;
  sessions: SessionSummary[];
};

// Idle work piles up; the board shows the newest and counts the rest.
const IDLE_CAP = 12;

function BoardColumn(props: {
  column: Column;
  groupOf: (s: SessionSummary) => Group | undefined;
  onNew?: () => void;
}) {
  const [all, setAll] = createSignal(false, { name: 'columnAll' });
  const shown = () =>
    all() ? props.column.sessions : props.column.sessions.slice(0, IDLE_CAP);
  return (
    <section class="flex min-w-0 shrink-0 flex-col rounded-tray bg-panel md:min-h-0 md:min-w-64 md:flex-1 md:shrink">
      <header class="flex h-10 shrink-0 items-center gap-1.5 px-3">
        <span class="text-body-medium">{props.column.label}</span>
        <span class="text-body-regular text-muted tabular-nums">
          {props.column.sessions.length}
        </span>
        <span class="flex-1" />
        <Show when={props.onNew}>
          <Button
            variant="ghost"
            size="xs"
            square
            icon={AddIcon}
            aria-label="New session"
            onClick={props.onNew}
          />
        </Show>
      </header>
      <div class="flex flex-col gap-1.5 px-1.5 pb-1.5 md:min-h-0 md:overflow-y-auto md:overscroll-contain">
        <For each={shown()} keyed={(s) => s.id}>
          {(s) => <SessionCard session={s()} group={props.groupOf(s())} />}
        </For>
        <Show when={!props.column.sessions.length}>
          <span class="px-2 py-6 text-center text-body-regular text-faint">
            Nothing here
          </span>
        </Show>
        <Show when={props.column.sessions.length > shown().length}>
          <button
            class="h-8 rounded-lg text-body-regular text-muted hover:bg-hover hover:text-fg"
            onClick={() => setAll(true)}
          >
            Show {props.column.sessions.length - shown().length} more
          </button>
        </Show>
      </div>
    </section>
  );
}

function ListView(props: {
  columns: Column[];
  groupOf: (s: SessionSummary) => Group | undefined;
}) {
  return (
    <div class="flex flex-col gap-6 px-4 pb-6 md:px-6">
      <For each={props.columns}>
        {(c) => (
          <Show when={c.sessions.length}>
            <section class="flex flex-col">
              <h2 class="flex items-center gap-1.5 px-1 pb-1 text-body-medium">
                {c.label}
                <span class="text-body-regular text-muted">
                  {c.sessions.length}
                </span>
              </h2>
              <div class="flex flex-col divide-y divide-separator overflow-hidden rounded-tray border border-line">
                <For each={c.sessions.slice(0, 30)} keyed={(s) => s.id}>
                  {(s) => {
                    const g = () => props.groupOf(s());
                    return (
                      <a
                        href={paths.s(s().id)()}
                        class="flex h-11 items-center gap-3 bg-surface px-3 hover:bg-hover"
                      >
                        <StatusDot status={s().status} />
                        <span class="min-w-0 flex-1 truncate text-body-regular">
                          {s().title || 'New session'}
                        </span>
                        <span class="w-40 truncate text-caption-1-regular text-muted max-md:hidden">
                          {g()?.projectName}
                          {g()?.worktree && g()?.branch
                            ? ` › ${g()!.branch}`
                            : ''}
                        </span>
                        <Badge color={CHIP[s().status].color} variant="caption">
                          {CHIP[s().status].label}
                        </Badge>
                        <span class="w-10 text-right text-caption-1-regular text-muted tabular-nums">
                          {age(s().updatedAt)}
                        </span>
                      </a>
                    );
                  }}
                </For>
              </div>
            </section>
          </Show>
        )}
      </For>
    </div>
  );
}

const [view, setView] = stored<'board' | 'list'>('next.homeView', 'board', [
  'board',
  'list',
]);

/**
 * Home in the spike: every session at once, as BoardUI's project board, by
 * what each needs from you. A new session starts in a dialog.
 */
export default function Board() {
  const sessions = useSessions();
  const projects = useProjects();
  const terminals = useTerminals();
  const live = createMemo(
    () => sessions().filter((s) => !s.archivedAt && !s.bot),
    { name: 'boardLive' },
  );
  const groupBySession = createMemo(
    () => {
      const map = new Map<string, Group>();
      for (const g of workspaceGroups(projects(), terminals(), kept(), live()))
        for (const s of g.sessions) map.set(s.id, g);
      return map;
    },
    { name: 'boardGroups' },
  );
  const groupOf = (s: SessionSummary) => groupBySession().get(s.id);
  const columns = createMemo<Column[]>(
    () => {
      const need: SessionSummary[] = [];
      const run: SessionSummary[] = [];
      const review: SessionSummary[] = [];
      const idle: SessionSummary[] = [];
      for (const s of live()) {
        if (needsYou(s.status)) need.push(s);
        else if (isBusy(s.status)) run.push(s);
        else if (groupOf(s)?.pr) review.push(s);
        else idle.push(s);
      }
      const newest = (a: SessionSummary, b: SessionSummary) =>
        b.updatedAt - a.updatedAt;
      return [
        {
          key: 'need',
          label: 'Needs you',
          sessions: need.toSorted(
            (a, b) => urgency(a.status) - urgency(b.status) || newest(a, b),
          ),
        },
        { key: 'run', label: 'Running', sessions: run.toSorted(newest) },
        {
          key: 'review',
          label: 'In review',
          sessions: review.toSorted(newest),
        },
        { key: 'idle', label: 'Idle', sessions: idle.toSorted(newest) },
      ];
    },
    { name: 'boardColumns' },
  );
  const count = (key: string) =>
    columns().find((c) => c.key === key)?.sessions.length ?? 0;
  const prs = createMemo(
    () => {
      const seen = new Set<number>();
      for (const g of groupBySession().values())
        if (g.pr) seen.add(g.pr.number);
      return seen.size;
    },
    { name: 'boardPrs' },
  );
  const spend = () => live().reduce((sum, s) => sum + s.cost, 0);
  const startedToday = () => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    return live().filter((s) => s.createdAt >= day.getTime()).length;
  };

  return (
    <>
      <Title>Sessions · Bica</Title>
      <NextTopBar bare />
      <PageHeader
        crumbs={['Bica', 'Sessions']}
        title="Sessions"
        actions={
          <>
            <SegmentedControl
              value={view()}
              onValueChange={(v) => setView(v as 'board' | 'list')}
              aria-label="View"
            >
              <SegmentedControlItem value="board" class="gap-1.5">
                <KanbanIcon class="size-4" />
                <span class="max-md:hidden">Board</span>
              </SegmentedControlItem>
              <SegmentedControlItem value="list" class="gap-1.5">
                <ListCheckIcon class="size-4" />
                <span class="max-md:hidden">List</span>
              </SegmentedControlItem>
            </SegmentedControl>
            <Button
              variant="primary"
              size="small"
              icon={AddIcon}
              onClick={() => setComposing(true)}
            >
              New session
            </Button>
          </>
        }
      />
      <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
        <div class="grid grid-cols-2 gap-2 px-4 md:grid-cols-4 md:gap-3 md:px-6">
          <Stat
            icon={QuestionAnswerIcon}
            label="Needs you"
            value={count('need')}
            note={
              columns()[0]!.sessions.filter((s) => s.status === 'waiting')
                .length
                ? `${columns()[0]!.sessions.filter((s) => s.status === 'waiting').length} waiting`
                : undefined
            }
            tone="orange"
          />
          <Stat
            icon={Loader4Icon}
            label="Running"
            value={count('run')}
            note={startedToday() ? `+${startedToday()} today` : undefined}
            tone="lime"
          />
          <Stat
            icon={GitPullRequestIcon}
            label="Open pull requests"
            value={prs()}
          />
          <Stat
            icon={MoneyDollarIcon}
            label="Spent on open sessions"
            value={`$${spend().toFixed(2)}`}
          />
        </div>
        <Show
          when={view() === 'board'}
          fallback={<ListView columns={columns()} groupOf={groupOf} />}
        >
          <div class="flex gap-3 px-4 pb-4 max-md:flex-col md:min-h-[28rem] md:flex-1 md:overflow-x-auto md:px-6">
            <For each={columns()} keyed={(c) => c.key}>
              {(c) => (
                <BoardColumn
                  column={c()}
                  groupOf={groupOf}
                  onNew={
                    c().key === 'idle' ? () => setComposing(true) : undefined
                  }
                />
              )}
            </For>
          </div>
        </Show>
      </div>
      <Dialog open={composing()} onOpenChange={setComposing}>
        <DialogContent size="lg" aria-label="New session">
          <DialogHeader
            icon={ChatNewIcon}
            title="New session"
            description="Pick a project and folder, then say what to build."
          />
          <div class="px-4">
            <NewSessionForm />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
