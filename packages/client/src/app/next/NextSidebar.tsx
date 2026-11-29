import { useLocation, useNavigate } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import { For, Show, createMemo, createSignal } from 'solid-js';

import type { Bot, SessionSummary } from '@bica/shared/protocol';
import { isBusy, needsYou, urgency } from '@bica/shared/status';
import { Button } from '@bica/ui/button/Button';
import { Kbd } from '@bica/ui/kbd/Kbd';
import {
  AddIcon,
  ArrowDownSIcon,
  ArrowLeftSIcon,
  ArrowRightSIcon,
  EditBoxIcon,
  Folder3Icon,
  GitBranchIcon,
  InboxIcon,
  LayoutLeftIcon,
  PagesIcon,
  SearchIcon,
  Settings3Icon,
  TerminalBoxIcon,
  TimeIcon,
  type Icon,
} from '@bica/ui/icons/icons';
import BotMark from '../../bots/BotMark';
import { useBots } from '../../bots/bots';
import { kept } from '../../files/files';
import PullRequestBadge from '../../projects/PullRequestBadge';
import { useProjects, whereOf } from '../../projects/projects';
import { paths } from '../../router';
import { useChimes } from '../../sessions/alerts';
import { useSessions } from '../../sessions/sessions';
import StatusDot, { StatusTag } from '../../sessions/StatusDot';
import { useTerminals } from '../../terminals/terminals';
import { contextMenu } from '../../ui/ContextMenu';
import { closeDrawer, toggleSidebar } from '../../ui/layout';
import { Logo } from '../../ui/Logo';
import { stored } from '../../ui/stored';
import { openPalette } from '../palette/CommandPalette';
import { bySection, workspaceGroups, type Group } from '../sidebar/groups';
import { createSidebarMenus } from '../sidebar/menus';
import { macChrome, sidebarShape } from './mode';

// The data both sidebar shapes read: every live session, what needs you,
// what runs, and the projects with their workspaces.
function createSidebarData() {
  const sessions = useSessions();
  useChimes(sessions);
  const projects = useProjects();
  const terminals = useTerminals();
  const bots = useBots();
  const location = useLocation();
  const isOpen = (s: SessionSummary) => location.pathname === paths.s(s.id)();
  // The open session is being read; the server catches up a moment later.
  const statusOf = (s: SessionSummary) =>
    s.status === 'done' && isOpen(s) ? 'idle' : s.status;
  const live = createMemo(
    () => sessions().filter((s) => !s.archivedAt && !s.bot),
    { name: 'nextLive' },
  );
  const attention = createMemo(
    () =>
      live()
        .filter((s) => needsYou(statusOf(s)))
        .toSorted(
          (a, b) =>
            urgency(statusOf(a)) - urgency(statusOf(b)) ||
            b.updatedAt - a.updatedAt,
        ),
    { name: 'nextAttention' },
  );
  const running = createMemo(() => live().filter((s) => isBusy(s.status)), {
    name: 'nextRunning',
  });
  const sections = createMemo(
    () =>
      bySection(
        workspaceGroups(projects(), terminals(), kept(), live()).filter(
          (g) => !g.bot,
        ),
      ),
    { name: 'nextSections' },
  );
  const botSession = (b: Bot) =>
    sessions().find((s) => s.bot === b.id && !s.archivedAt);
  return {
    sessions,
    projects,
    bots,
    live,
    attention,
    running,
    sections,
    statusOf,
    isOpen,
    botSession,
    whereOf: (s: SessionSummary) => whereOf(projects(), s),
  };
}
type Data = ReturnType<typeof createSidebarData>;

const ROW =
  'flex h-8 w-full items-center gap-2 rounded-lg px-2 text-left text-body-regular text-fg transition-colors hover:bg-hover aria-[current=page]:bg-active aria-[current=page]:text-body-medium touch:h-11';

const ICON_BUTTON = 'text-muted hover:text-fg';

/** A toolbar button: transparent, one icon, named by its label. */
export function ToolButton(props: {
  icon: Icon;
  label: string;
  onClick?: (e: MouseEvent) => void;
  class?: string;
}) {
  return (
    <Button
      variant="ghost"
      size="small"
      square
      icon={props.icon}
      aria-label={props.label}
      title={props.label}
      class={[ICON_BUTTON, props.class].filter(Boolean).join(' ')}
      onClick={props.onClick}
    />
  );
}

/** The Mac's window buttons, drawn only to judge the top row in a browser. */
export function MacLights() {
  return (
    <div
      class="flex w-[70px] shrink-0 items-center gap-2 pl-1"
      aria-hidden="true"
    >
      <span class="size-3 rounded-full" style={{ background: '#ff5f57' }} />
      <span class="size-3 rounded-full" style={{ background: '#febc2e' }} />
      <span class="size-3 rounded-full" style={{ background: '#28c840' }} />
    </div>
  );
}

// Window buttons, the sidebar toggle, back and forward, and room to drag
// the window: the artifact on the Mac's title bar asks for nothing else
// here (mac-app-chrome.html).
function TopRow(props: { end?: JSX.Element }) {
  return (
    <div class="flex h-12 shrink-0 items-center gap-0.5 px-2 pt-[env(safe-area-inset-top)] box-content">
      {/* The Mac app is never phone sized: there the logo stays. */}
      <a
        href={paths()}
        class={[
          'mr-1 flex items-center gap-2 rounded-lg px-1.5 py-1 text-headline-semibold',
          macChrome() && 'md:hidden',
        ]}
        onClick={closeDrawer}
      >
        <Logo size={20} />
        Bica
      </a>
      <Show when={macChrome()}>
        <span class="max-md:hidden">
          <MacLights />
        </span>
      </Show>
      <ToolButton
        icon={LayoutLeftIcon}
        label="Hide the sidebar (⌘B)"
        onClick={toggleSidebar}
      />
      <Show when={macChrome()}>
        <span class="flex max-md:hidden">
          <ToolButton
            icon={ArrowLeftSIcon}
            label="Back (⌘[)"
            onClick={() => history.back()}
          />
          <ToolButton
            icon={ArrowRightSIcon}
            label="Forward (⌘])"
            onClick={() => history.forward()}
          />
        </span>
      </Show>
      <span class="flex-1 self-stretch" data-tauri-drag-region />
      {props.end}
    </div>
  );
}

function SearchButton() {
  return (
    <button
      class="flex h-8 w-full items-center gap-2 rounded-lg border border-line bg-surface px-2 text-left text-body-regular text-muted shadow-2xs transition-colors hover:border-line-strong touch:h-11"
      onClick={() => {
        closeDrawer();
        openPalette();
      }}
    >
      <SearchIcon class="size-4" />
      <span class="flex-1 truncate">Search or run a command</span>
      <Kbd subtle>⌘K</Kbd>
    </button>
  );
}

/** A session in the sidebar: its status, title, and where it runs when that helps. */
function SessionItem(props: {
  data: Data;
  session: SessionSummary;
  where?: boolean;
  indent?: boolean;
}) {
  const s = () => props.session;
  const menus = createSidebarMenus({ rename: () => {} });
  const status = () => props.data.statusOf(s());
  return (
    <a
      href={paths.s(s().id)()}
      aria-current={props.data.isOpen(s()) ? 'page' : undefined}
      class={[
        ROW,
        'context-target',
        props.where && 'h-auto! min-h-11 py-1.5',
        props.indent && 'pl-7',
      ]}
      onClick={closeDrawer}
      {...contextMenu(() => menus.sessionMenu(s()))}
    >
      <StatusDot status={status()} />
      <span class="flex min-w-0 flex-1 flex-col">
        <span
          dir="auto"
          class={[
            'truncate',
            status() === 'idle' && !props.where && 'text-muted',
            needsYou(status()) && 'text-body-medium',
          ]}
        >
          {s().title || 'New session'}
        </span>
        <Show when={props.where && props.data.whereOf(s())}>
          {(where) => (
            <span class="truncate text-caption-1-regular text-muted">
              {where()}
            </span>
          )}
        </Show>
      </span>
      <StatusTag
        status={status()}
        since={s().runningSince}
        updatedAt={s().updatedAt}
      />
    </a>
  );
}

function SectionHead(props: {
  label: string;
  count?: number;
  open?: boolean;
  onToggle?: () => void;
}) {
  return (
    <button
      class="group flex h-7 w-full items-center gap-1.5 px-2 text-left text-caption-1-medium text-muted hover:text-fg"
      aria-expanded={props.open === false ? 'false' : 'true'}
      onClick={props.onToggle}
    >
      <span class="flex-1">{props.label}</span>
      <Show when={props.count}>
        <span class="tabular-nums">{props.count}</span>
      </Show>
      <ArrowDownSIcon
        class={`size-4 opacity-0 transition-transform group-hover:opacity-100 ${props.open === false ? '-rotate-90' : ''}`}
      />
    </button>
  );
}

const [attentionOpen, setAttentionOpen] = stored('next.attentionOpen', true);
const [runningOpen, setRunningOpen] = stored('next.runningOpen', true);

// More than a handful stops being a glance; the rest are one click away.
const CAP = 5;
const [allAttention, setAllAttention] = createSignal(false, {
  name: 'allAttention',
});

// Needs you, then Running, across every project: what a developer running
// many sessions looks for first.
function Inbox(props: { data: Data }) {
  return (
    <>
      <Show when={props.data.attention().length}>
        <div class="flex flex-col gap-px">
          <SectionHead
            label="Needs you"
            count={props.data.attention().length}
            open={attentionOpen()}
            onToggle={() => setAttentionOpen(!attentionOpen())}
          />
          <Show when={attentionOpen()}>
            <For
              each={
                allAttention()
                  ? props.data.attention()
                  : props.data.attention().slice(0, CAP)
              }
              keyed={(s) => s.id}
            >
              {(s) => <SessionItem data={props.data} session={s()} where />}
            </For>
            <Show when={!allAttention() && props.data.attention().length > CAP}>
              <button
                class="h-7 rounded-lg px-2 text-left text-caption-1-medium text-muted hover:text-fg"
                onClick={() => setAllAttention(true)}
              >
                Show {props.data.attention().length - CAP} more
              </button>
            </Show>
          </Show>
        </div>
      </Show>
      <Show when={props.data.running().length}>
        <div class="flex flex-col gap-px">
          <SectionHead
            label="Running"
            count={props.data.running().length}
            open={runningOpen()}
            onToggle={() => setRunningOpen(!runningOpen())}
          />
          <Show when={runningOpen()}>
            <For each={props.data.running()} keyed={(s) => s.id}>
              {(s) => <SessionItem data={props.data} session={s()} where />}
            </For>
          </Show>
        </div>
      </Show>
    </>
  );
}

function WorkspaceBlock(props: { data: Data; group: Group; named: boolean }) {
  const menus = createSidebarMenus({ rename: () => {} });
  const location = useLocation();
  const g = () => props.group;
  const href = () =>
    g().target
      ? `${paths.p(g().projectKey)()}?w=${encodeURIComponent(g().path ?? '')}`
      : undefined;
  return (
    <div class="flex flex-col gap-px">
      <Show when={props.named}>
        <a
          href={href()}
          class={[ROW, 'context-target text-muted']}
          aria-current={
            href() && location.pathname + location.search === href()
              ? 'page'
              : undefined
          }
          onClick={closeDrawer}
          {...contextMenu(() => menus.workspaceMenu(g()))}
        >
          <GitBranchIcon class="size-4" />
          <span class="flex-1 truncate font-mono text-body-2-regular">
            {g().branch ?? g().folder ?? 'main'}
          </span>
          <Show when={g().pr}>{(pr) => <PullRequestBadge pr={pr()} />}</Show>
        </a>
      </Show>
      <For each={g().terminals} keyed={(t) => t.id}>
        {(t) => (
          <a
            href={paths.t(t().id)()}
            class={[ROW, 'text-muted', props.named && 'pl-7']}
            aria-current={
              location.pathname === paths.t(t().id)() ? 'page' : undefined
            }
            onClick={closeDrawer}
          >
            <TerminalBoxIcon class="size-4" />
            <span class="flex-1 truncate">{t().title}</span>
          </a>
        )}
      </For>
      <For each={g().sessions} keyed={(s) => s.id}>
        {(s) => (
          <SessionItem data={props.data} session={s()} indent={props.named} />
        )}
      </For>
    </div>
  );
}

const [closedProjects, setClosedProjects] = stored<string[]>(
  'next.closedProjects',
  [],
);

function ProjectBlock(props: {
  data: Data;
  section: { key: string; name: string; groups: Group[] };
}) {
  const menus = createSidebarMenus({ rename: () => {} });
  const open = () => !closedProjects().includes(props.section.key);
  const main = () => props.section.groups.find((g) => !g.worktree);
  const named = () =>
    props.section.groups.length > 1 || !!props.section.groups[0]?.worktree;
  return (
    <div class="flex flex-col gap-px">
      <div
        class="group context-target flex h-8 items-center rounded-lg pr-1 hover:bg-hover touch:h-11"
        {...contextMenu(() => (main() ? menus.workspaceMenu(main()!) : []))}
      >
        <button
          class="flex min-w-0 flex-1 items-center gap-2 self-stretch pl-2 text-left text-body-medium"
          aria-expanded={open() ? 'true' : 'false'}
          onClick={() =>
            setClosedProjects(
              open()
                ? [...closedProjects(), props.section.key]
                : closedProjects().filter((k) => k !== props.section.key),
            )
          }
        >
          <Folder3Icon class="size-4 text-muted" />
          <span class="truncate">{props.section.name}</span>
          <ArrowDownSIcon
            class={`size-4 shrink-0 text-muted opacity-0 transition-transform group-hover:opacity-100 ${open() ? '' : '-rotate-90'}`}
          />
        </button>
        <Show when={main()?.target}>
          <ToolButton
            icon={AddIcon}
            label={`New session in ${props.section.name}`}
            class="size-6! opacity-0 group-hover:opacity-100 touch:opacity-100"
            onClick={() => {
              closeDrawer();
              void menus.newSession(main()!.target!);
            }}
          />
        </Show>
      </div>
      <Show when={open()}>
        <For each={props.section.groups} keyed={(g) => g.key}>
          {(g) => (
            <WorkspaceBlock data={props.data} group={g()} named={named()} />
          )}
        </For>
      </Show>
    </div>
  );
}

function BotList(props: { data: Data }) {
  const location = useLocation();
  return (
    <Show when={props.data.bots().length}>
      <div class="flex flex-col gap-px">
        <SectionHead label="Bots" />
        <For each={props.data.bots()} keyed={(b) => b.id}>
          {(b) => {
            const session = () => props.data.botSession(b());
            const status = () => {
              const s = session();
              return s && props.data.statusOf(s);
            };
            return (
              <a
                href={paths.b(b().id)()}
                class={ROW}
                aria-current={
                  session() && location.pathname === paths.s(session()!.id)()
                    ? 'page'
                    : undefined
                }
                onClick={closeDrawer}
              >
                <BotMark bot={b()} />
                <span class="flex-1 truncate">{b().name}</span>
                <Show when={status() && status() !== 'idle'}>
                  <StatusDot status={status()!} />
                </Show>
              </a>
            );
          }}
        </For>
      </div>
    </Show>
  );
}

function NavLink(props: {
  href: string;
  icon: Icon;
  label: string;
  match: string;
}) {
  const location = useLocation();
  return (
    <a
      href={props.href}
      class={[ROW, 'text-muted hover:text-fg aria-[current=page]:text-fg']}
      aria-current={
        location.pathname.startsWith(props.match) ? 'page' : undefined
      }
      onClick={closeDrawer}
    >
      {props.icon({ class: 'size-4' })}
      <span class="flex-1 truncate">{props.label}</span>
    </a>
  );
}

function Footer() {
  return (
    <div class="flex shrink-0 flex-col gap-px px-2 pt-2 pb-[max(--spacing(2),env(safe-area-inset-bottom))]">
      <NavLink
        href={paths.artifacts()}
        icon={PagesIcon}
        label="Artifacts"
        match="/artifacts"
      />
      <NavLink
        href={paths.schedules()}
        icon={TimeIcon}
        label="Schedules"
        match="/schedules"
      />
      <NavLink
        href={paths.settings()}
        icon={Settings3Icon}
        label="Settings"
        match="/settings"
      />
    </div>
  );
}

function NewSessionButton() {
  const navigate = useNavigate();
  return (
    <ToolButton
      icon={EditBoxIcon}
      label="New session (⇧⌘O)"
      onClick={() => {
        closeDrawer();
        navigate(paths());
      }}
    />
  );
}

/** Option A: one column, attention on top, then the project tree. */
function TreeSidebar() {
  const data = createSidebarData();
  return (
    <nav
      class="flex min-h-0 min-w-0 flex-1 flex-col bg-panel pl-[env(safe-area-inset-left)]"
      aria-label="Sessions"
    >
      <TopRow end={<NewSessionButton />} />
      <div class="px-2 pb-2">
        <SearchButton />
      </div>
      <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-2 pt-1 pb-4">
        <Inbox data={data} />
        <div class="flex flex-col gap-1">
          <SectionHead label="Projects" />
          <For each={data.sections()} keyed={(s) => s.key}>
            {(s) => <ProjectBlock data={data} section={s()} />}
          </For>
        </div>
        <BotList data={data} />
      </div>
      <Footer />
    </nav>
  );
}

// The rail's picks: the inbox, or one project.
const [railPick, setRailPick] = createSignal<string>('inbox', {
  name: 'railPick',
});

function RailTile(props: {
  label: string;
  picked: boolean;
  onClick: () => void;
  children: JSX.Element;
  count?: number;
}) {
  return (
    <button
      class={[
        'relative grid size-10 shrink-0 place-items-center rounded-card transition-colors',
        props.picked
          ? 'bg-surface text-fg shadow-2xs ring-1 ring-line'
          : 'text-muted hover:bg-hover hover:text-fg',
      ]}
      aria-label={props.label}
      aria-pressed={props.picked ? 'true' : 'false'}
      title={props.label}
      onClick={props.onClick}
    >
      {props.children}
      <Show when={props.count}>
        <span class="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-caption-1-semibold text-on-fill tabular-nums">
          {props.count}
        </span>
      </Show>
    </button>
  );
}

// Two letters, since projects often share the first one.
function initial(name: string) {
  const n = name.trim();
  return n ? n[0]!.toLocaleUpperCase() + (n[1] ?? '') : '?';
}

/** Option B: a rail of projects, and a list of the picked one. */
function RailSidebar() {
  const data = createSidebarData();
  const picked = createMemo(
    () =>
      railPick() === 'inbox'
        ? undefined
        : data.sections().find((s) => s.key === railPick()),
    { name: 'railPicked' },
  );
  const projectAttention = (key: string) =>
    data.attention().filter((s) => (s.projectId ?? '') === key).length;
  const recent = createMemo(
    () =>
      data
        .live()
        .filter((s) => !needsYou(data.statusOf(s)) && !isBusy(s.status))
        .toSorted((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 12),
    { name: 'railRecent' },
  );
  return (
    <nav
      class="flex min-h-0 min-w-0 flex-1 flex-col bg-panel pl-[env(safe-area-inset-left)]"
      aria-label="Sessions"
    >
      {/* The window buttons need ~78px, wider than the rail: one band spans both. */}
      <TopRow end={<NewSessionButton />} />
      <div class="flex min-h-0 flex-1">
        <div class="flex w-14 shrink-0 flex-col items-center gap-1.5 overflow-y-auto pt-1 pb-2">
          <RailTile
            label="Inbox"
            picked={railPick() === 'inbox'}
            count={data.attention().length}
            onClick={() => setRailPick('inbox')}
          >
            <InboxIcon class="size-5" />
          </RailTile>
          <span class="my-1 h-px w-6 bg-line" />
          <For each={data.sections()} keyed={(s) => s.key}>
            {(s) => (
              <RailTile
                label={s().name}
                picked={railPick() === s().key}
                count={projectAttention(s().key)}
                onClick={() => setRailPick(s().key)}
              >
                <span class="text-body-medium">{initial(s().name)}</span>
              </RailTile>
            )}
          </For>
          <span class="my-1 h-px w-6 bg-line" />
          <For each={data.bots()} keyed={(b) => b.id}>
            {(b) => (
              <a
                href={paths.b(b().id)()}
                class="grid size-10 place-items-center rounded-card hover:bg-hover"
                title={b().name}
                onClick={closeDrawer}
              >
                <BotMark bot={b()} size="md" />
              </a>
            )}
          </For>
          <span class="flex-1" />
          <a
            href={paths.artifacts()}
            class="grid size-10 place-items-center rounded-card text-muted hover:bg-hover hover:text-fg"
            title="Artifacts"
          >
            <PagesIcon class="size-5" />
          </a>
          <a
            href={paths.schedules()}
            class="grid size-10 place-items-center rounded-card text-muted hover:bg-hover hover:text-fg"
            title="Schedules"
          >
            <TimeIcon class="size-5" />
          </a>
          <a
            href={paths.settings()}
            class="grid size-10 place-items-center rounded-card text-muted hover:bg-hover hover:text-fg"
            title="Settings"
          >
            <Settings3Icon class="size-5" />
          </a>
        </div>
        <div class="flex min-w-0 flex-1 flex-col pr-2">
          <div class="pb-2">
            <SearchButton />
          </div>
          <div class="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pt-1 pb-4">
            <Show
              when={picked()}
              fallback={
                <>
                  <Inbox data={data} />
                  <div class="flex flex-col gap-px">
                    <SectionHead label="Recent" />
                    <For each={recent()} keyed={(s) => s.id}>
                      {(s) => <SessionItem data={data} session={s()} where />}
                    </For>
                  </div>
                </>
              }
            >
              {(s) => (
                <div class="flex flex-col gap-3">
                  <div class="px-2 text-headline-semibold">{s().name}</div>
                  <For each={s().groups} keyed={(g) => g.key}>
                    {(g) => <WorkspaceBlock data={data} group={g()} named />}
                  </For>
                </div>
              )}
            </Show>
          </div>
        </div>
      </div>
    </nav>
  );
}

export default function NextSidebar() {
  return (
    <Show when={sidebarShape() === 'rail'} fallback={<TreeSidebar />}>
      <RailSidebar />
    </Show>
  );
}
