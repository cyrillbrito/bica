import { useLocation, useNavigate } from '@solidjs/router';
import type { JSX } from '@solidjs/web';
import {
  For,
  Loading,
  Show,
  createEffect,
  createMemo,
  createSignal,
} from 'solid-js';

import type { Bot, SessionSummary, WorkspaceItem } from '@bica/shared/protocol';
import { isBusy, needsYou, urgency } from '@bica/shared/status';
import BotMark from '../../bots/BotMark';
import { openBotDialog } from '../../bots/BotDialog';
import { useBots } from '../../bots/bots';
import PullRequestBadge from '../../projects/PullRequestBadge';
import { openProjectPicker } from '../../projects/ProjectPicker';
import { isRemoving } from '../../projects/remove';
import { useProjects, whereOf, type Target } from '../../projects/projects';
import { pageOf, paths } from '../../router';
import {
  itemHref,
  itemKey,
  itemOfPage,
  pin,
  commitTitle,
  unpin,
  usePinsWhenReady,
} from '../../pins/pins';
import { copyText } from '@bica/ui/clipboard/clipboard';
import { closeDrawer, inMacApp, toggleSidebar } from '../../ui/layout';
import { useChimes } from '../../sessions/alerts';
import { useSessions } from '../../sessions/sessions';
import StatusDot, { StatusTag } from '../../sessions/StatusDot';
import TitleInput from '../../sessions/TitleInput';
import { useSchedules } from '../../schedules/schedules';
import { useArtifacts } from '../../artifacts/artifacts';
import { useProposals } from '../../dreams/dreams';
import { useTerminals } from '../../terminals/terminals';
import { contextMenu, type MenuEntry } from '@bica/ui/context-menu/ContextMenu';
import { HistoryButtons, dragRegion } from '../WindowBar';
import { stored } from '../../ui/stored';
import { openPalette } from '../palette/CommandPalette';
import { bySection, workspaceGroups, type Group } from './groups';
import { createSidebarMenus } from './menus';
import { createSelection } from './selection';
import ServerMenu from './ServerMenu';
import {
  PlusIcon,
  ChevronLeftIcon,
  SidebarIcon,
  SessionIcon,
  FolderIcon,
  FolderOpenIcon,
  BranchIcon,
  ArtifactIcon,
  SearchIcon,
  SettingsIcon,
  TerminalIcon,
  ClockIcon,
  ChevronIcon,
  MoonIcon,
  DeleteIcon,
  ArchiveIcon,
  CloseIcon,
  RestoreIcon,
  CommitIcon,
  CopyIcon,
  DiffIcon,
  FilesIcon,
  PinIcon,
  UnpinIcon,
  type Icon,
} from '@bica/ui/icons/icons';
import { Button } from '@bica/ui/button/Button';
import { Counter } from '@bica/ui/counter/Counter';
import { Kbd } from '@bica/ui/kbd/Kbd';
import { age } from '@bica/ui/time/time';
import { SECTIONS } from '../settings/sections';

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
    // A dream's session is read from the Dreams page, not worked in.
    () =>
      sessions().filter((s) => !s.archivedAt && !s.bot && s.agent !== 'dream'),
    { name: 'sidebarLive' },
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
    { name: 'sidebarAttention' },
  );
  const running = createMemo(() => live().filter((s) => isBusy(s.status)), {
    name: 'sidebarRunning',
  });
  const pins = usePinsWhenReady();
  // The file, diff, or commit the page shows: the preview, unless pinned.
  const openItem = createMemo(
    () => {
      const page = pageOf(location);
      if (page.kind !== 'p' || !page.cwd) return undefined;
      const item = itemOfPage(
        { projectId: page.projectId, cwd: page.cwd },
        location.search,
      );
      if (item?.kind !== 'commit') return item;
      return { ...item, title: commitTitle(item) };
    },
    { name: 'sidebarOpenItem' },
  );
  const groups = createMemo(
    () =>
      workspaceGroups(
        projects(),
        terminals(),
        live(),
        pins() ?? [],
        openItem(),
      ),
    { name: 'sidebarGroups' },
  );
  const sections = createMemo(() => bySection(groups().filter((g) => !g.bot)), {
    name: 'sidebarSections',
  });
  const botSession = (b: Bot) =>
    sessions().find((s) => s.bot === b.id && !s.archivedAt);
  // Each project's archived sessions, newest first.
  const archived = createMemo(
    () => {
      const by = new Map<string, SessionSummary[]>();
      for (const s of sessions())
        if (s.archivedAt && !s.bot && s.agent !== 'dream' && s.projectId)
          by.set(s.projectId, [...(by.get(s.projectId) ?? []), s]);
      for (const list of by.values())
        list.sort((a, b) => b.archivedAt! - a.archivedAt!);
      return by;
    },
    { name: 'sidebarArchived' },
  );
  // A bot's main folder, for its row's menu: the workspace's usual actions.
  const botWorkspace = (b: Bot) =>
    groups().find(
      (g) => g.bot && g.projectKey === b.id && g.path === b.workspace,
    );
  // What runs in a bot's workspace, listed under its row: the projects
  // leave bots out, so nothing started there is lost.
  const botGroups = (b: Bot) =>
    groups().filter(
      (g) =>
        g.bot &&
        g.projectKey === b.id &&
        (g.sessions.length || g.terminals.length || g.items.length),
    );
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
    isOpenItem: (i: WorkspaceItem) => {
      const open = openItem();
      return !!open && itemKey(open) === itemKey(i);
    },
    botSession,
    botWorkspace,
    botGroups,
    archivedIn: (projectId: string) => archived().get(projectId) ?? [],
    whereOf: (s: SessionSummary) => whereOf(projects(), s),
    selection: createSelection({ sessions, isOpen }),
  };
}
type Data = ReturnType<typeof createSidebarData>;

/** A toolbar button: transparent, one icon, named by its label. */
export function ToolButton(props: {
  icon: Icon;
  label: string;
  onClick?: (e: MouseEvent) => void;
  class?: string;
}) {
  return (
    <Button
      square
      variant="ghost"
      size="small"
      title={props.label}
      class={props.class}
      onClick={(e) => props.onClick?.(e)}
    >
      {props.icon({ class: 'size-4.5' })}
    </Button>
  );
}

// In the Mac app the window buttons get a row of their own, with the toggle
// and Back and Forward after them, and the row drags the window. In a browser
// the sidebar starts with Search, the toggle beside it.
function TopRow() {
  const toggle = (props: { class?: string }) => (
    <ToolButton
      icon={SidebarIcon}
      label="Hide the sidebar (⌘B)"
      class={props.class}
      onClick={toggleSidebar}
    />
  );
  return (
    <>
      <Show when={inMacApp}>
        <div
          {...dragRegion}
          class="box-content flex h-11 shrink-0 items-center gap-0.5 pt-[9px] pr-3 pl-[86px]"
        >
          {toggle({})}
          <HistoryButtons />
        </div>
      </Show>
      <div class="box-content flex h-12 shrink-0 items-center gap-1 px-3 pt-[max(--spacing(1.5),env(safe-area-inset-top))] mac:h-9 mac:pt-1 mac:pb-3">
        <SearchButton />
        <Show when={!inMacApp}>{toggle({ class: 'max-md:hidden' })}</Show>
      </div>
    </>
  );
}

function SearchButton() {
  return (
    <button
      class="flex h-9 w-full items-center gap-2 rounded-full bg-active p-2 text-left text-ui text-muted transition-colors hover:bg-line-strong/40 touch:h-11"
      onClick={() => {
        closeDrawer();
        openPalette();
      }}
    >
      <SearchIcon class="size-5" />
      <span class="flex-1 truncate">Search</span>
      <Kbd>⌘K</Kbd>
    </button>
  );
}

// The sidebar's links. The page you're on gets a quiet grey fill, as in
// Linear, so the sidebar doesn't compete with the page.
const NAV =
  'flex h-9 w-full items-center gap-2 rounded-card p-2 text-left text-ui font-medium text-muted transition-colors hover:bg-hover hover:text-fg aria-[current=page]:bg-active aria-[current=page]:text-fg touch:h-11 [&>svg]:size-5 [&>svg]:shrink-0';

function NavItem(props: {
  href?: string;
  icon: Icon;
  label: string;
  current?: boolean;
  count?: number;
  /** What the count means, as the item's tooltip and accessible name. */
  countLabel?: string;
  onClick?: () => void;
}) {
  const named = () =>
    props.count && props.countLabel
      ? `${props.label}, ${props.countLabel}`
      : undefined;
  return (
    <a
      href={props.href}
      role={props.href ? undefined : 'button'}
      tabindex={props.href ? undefined : 0}
      class={[NAV, 'group cursor-pointer']}
      aria-current={props.current ? 'page' : undefined}
      title={named()}
      aria-label={named()}
      onClick={() => {
        closeDrawer();
        props.onClick?.();
      }}
    >
      {props.icon({})}
      <span class="flex-1 truncate">{props.label}</span>
      <Show when={props.count}>
        <Counter class="tabular-nums">{props.count}</Counter>
      </Show>
    </a>
  );
}

// Schedules and Artifacts join the nav once there's one of them, and Dreams
// while a proposal waits for review, so a new install starts with less to
// read; ⌘K's Go to reaches all three before that.
function MainNav() {
  const location = useLocation();
  const schedules = useSchedules();
  const artifacts = useArtifacts();
  const dreams = useProposals();
  const on = (path: string) => location.pathname.startsWith(path);
  return (
    <div class="flex flex-col gap-0.5">
      <NavItem
        href={paths()}
        icon={SessionIcon}
        label="New session"
        current={location.pathname === '/'}
      />
      <Loading>
        <Show when={schedules().length || on('/schedules')}>
          <NavItem
            href={paths.schedules()}
            icon={ClockIcon}
            label="Schedules"
            current={on('/schedules')}
          />
        </Show>
      </Loading>
      <Loading>
        <Show when={artifacts().list.length || on('/artifacts')}>
          <NavItem
            href={paths.artifacts()}
            icon={ArtifactIcon}
            label="Artifacts"
            current={on('/artifacts')}
          />
        </Show>
      </Loading>
      <Loading>
        <Show when={dreams().length || on('/dreams')}>
          <NavItem
            href={String(paths.dreams())}
            icon={MoonIcon}
            label="Dreams"
            count={dreams().length}
            countLabel={`${dreams().length} to review`}
            current={on('/dreams')}
          />
        </Show>
      </Loading>
    </div>
  );
}

function Heading(props: { label: string; end?: JSX.Element }) {
  return (
    <div class="group flex h-8 items-center pr-1 pl-2 text-ui font-medium text-muted touch:h-11">
      <span class="flex-1">{props.label}</span>
      {props.end}
    </div>
  );
}

/** A heading's + : shown on hover or focus, always on touch. */
function HeadingAdd(props: { label: string; onClick: () => void }) {
  return (
    <ToolButton
      icon={PlusIcon}
      label={props.label}
      class="size-6! opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 touch:opacity-100"
      onClick={() => {
        closeDrawer();
        props.onClick();
      }}
    />
  );
}

/** A heading that folds what's under it, its chevron shown on hover. */
function FoldHeading(props: {
  label: string;
  open: boolean;
  onToggle: () => void;
  end?: JSX.Element;
}) {
  return (
    <div class="group flex items-center pr-1">
      <button
        class="group flex h-8 items-center gap-1 rounded-card px-2 text-left text-ui font-medium text-muted transition-colors hover:text-fg touch:h-11"
        aria-expanded={props.open ? 'true' : 'false'}
        onClick={() => props.onToggle()}
      >
        {props.label}
        <ChevronIcon
          class={
            props.open
              ? 'size-4 rotate-90 opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 touch:opacity-100'
              : 'size-4'
          }
        />
      </button>
      <span class="flex-1" />
      {props.end}
    </div>
  );
}

// A row in the bots list and the project tree, with its age in a small
// pill at the end, or what it needs from you.
const TREE_ROW =
  'flex h-8 w-full min-w-0 items-center gap-2 rounded-lg px-2 text-left text-ui text-muted transition-colors hover:bg-hover hover:text-fg aria-[current=page]:bg-active aria-[current=page]:text-fg touch:h-11';

// The tree tells its levels apart by type more than by indent, after Linear
// and Conductor: a guide line and 26px a level cut session titles short.
// Project 0, branch 12px, session 20px; 12px when there's no branch line.
const INDENT = ['pl-2', 'pl-5', 'pl-7'] as const;
type Depth = 1 | 2;

const ROW =
  'flex h-8 w-full min-w-0 items-center rounded-lg pr-2 text-left transition-colors hover:bg-hover aria-[current=page]:bg-active touch:h-11';
// Sessions and terminals read in full colour; the branch above them is
// smaller and muted.
const LEAF_ROW = `${ROW} gap-2 text-ui text-fg`;
const BRANCH_ROW = `${ROW} gap-1.5 text-meta text-muted hover:text-fg aria-[current=page]:text-fg`;

/** The fixed slot at a row's start, so titles line up whatever the icon. */
function Slot(props: { children: JSX.Element }) {
  return (
    <span class="grid size-4 shrink-0 place-items-center [&>svg]:size-3.5">
      {props.children}
    </span>
  );
}

// A session picked with ⌘ or shift click, see selection.tsx.
const SELECTED = 'bg-accent/15! hover:bg-accent/20!';

/**
 * A session link's clicks and menu: a plain click opens it, ⌘ or shift
 * picks it, and the menu of a picked row acts on all of them.
 */
function pickable(
  data: Data,
  s: () => SessionSummary,
  menu: (s: SessionSummary) => MenuEntry[],
) {
  return {
    'data-session-row': s().id,
    'data-archived': String(!!s().archivedAt),
    // Shift would also select the text it passes over.
    onMouseDown: (e: MouseEvent) => e.shiftKey && e.preventDefault(),
    onClick: (e: MouseEvent) => {
      if (!data.selection.click(e, s())) closeDrawer();
    },
    ...contextMenu(() => data.selection.menuFor(s()) ?? menu(s())),
  };
}

// The session whose title is being edited in place, by the menu's Rename
// or a double-click. One at a time, across both sidebars.
const [renaming, setRenaming] = createSignal<string | null>(null, {
  name: 'sidebarRenaming',
});

function TreeSession(props: {
  data: Data;
  session: SessionSummary;
  depth: Depth;
}) {
  const s = () => props.session;
  const menus = createSidebarMenus({ rename: setRenaming });
  const status = () => props.data.statusOf(s());
  return (
    <Show
      when={renaming() !== s().id}
      fallback={
        <div class={[LEAF_ROW, INDENT[props.depth], 'bg-active']}>
          <Slot>
            <StatusDot status={status()} />
          </Slot>
          <TitleInput
            id={s().id}
            value={s().title}
            onClose={() => setRenaming(null)}
            class="min-w-0"
          />
        </div>
      }
    >
      <a
        href={paths.s(s().id)()}
        aria-current={props.data.isOpen(s()) ? 'page' : undefined}
        class={[
          LEAF_ROW,
          INDENT[props.depth],
          'context-target',
          props.data.selection.isSelected(s().id) && SELECTED,
        ]}
        onDblClick={() => setRenaming(s().id)}
        {...pickable(props.data, s, menus.sessionMenu)}
      >
        <Slot>
          <StatusDot status={status()} />
        </Slot>
        <span
          dir="auto"
          class={['flex-1 truncate', needsYou(status()) && 'font-medium']}
        >
          {s().title || 'New session'}
        </span>
        <StatusTag
          status={status()}
          since={s().runningSince}
          updatedAt={s().updatedAt}
        />
      </a>
    </Show>
  );
}

function itemIcon(i: WorkspaceItem): Icon {
  if (i.kind === 'commit') return CommitIcon;
  return i.view === 'file' ? FilesIcon : DiffIcon;
}

function itemLabel(i: WorkspaceItem) {
  if (i.kind === 'file') return i.path.slice(i.path.lastIndexOf('/') + 1);
  return i.title || i.hash.slice(0, 7);
}

function itemTooltip(i: WorkspaceItem) {
  if (i.kind === 'file') return i.path;
  return [i.hash.slice(0, 7), i.title].filter(Boolean).join(' ');
}

/**
 * A pinned file, diff, or commit, or the preview: the one open on the page
 * and not pinned, in italics, gone once the page moves on. Double-click or
 * the pin at its end keeps it.
 */
function ItemRow(props: {
  data: Data;
  item: WorkspaceItem;
  pinned: boolean;
  depth: Depth;
}) {
  const i = () => props.item;
  const current = () => props.data.isOpenItem(i());
  const menu = (): MenuEntry[] => [
    props.pinned
      ? {
          label: 'Unpin',
          icon: <UnpinIcon />,
          onSelect: () => void unpin(i()),
        }
      : { label: 'Pin', icon: <PinIcon />, onSelect: () => void pin(i()) },
    {
      label: i().kind === 'file' ? 'Copy path' : 'Copy hash',
      icon: <CopyIcon />,
      onSelect: () => {
        const x = i();
        void copyText(x.kind === 'file' ? x.path : x.hash);
      },
    },
  ];
  return (
    <div
      class={[
        'group context-target flex items-center rounded-lg pr-1 transition-colors hover:bg-hover',
        current() && 'bg-active',
      ]}
      {...contextMenu(menu)}
    >
      <a
        href={itemHref(i())}
        aria-current={current() ? 'page' : undefined}
        class={[
          LEAF_ROW,
          INDENT[props.depth],
          'flex-1 hover:bg-transparent aria-[current=page]:bg-transparent',
        ]}
        title={itemTooltip(i())}
        onClick={closeDrawer}
        onDblClick={() => !props.pinned && void pin(i())}
      >
        <Slot>{itemIcon(i())({ class: 'text-muted' })}</Slot>
        <span
          dir="auto"
          class={['flex-1 truncate', !props.pinned && 'text-muted italic']}
        >
          {itemLabel(i())}
        </span>
      </a>
      <ToolButton
        icon={props.pinned ? UnpinIcon : PinIcon}
        label={props.pinned ? 'Unpin' : 'Pin to the sidebar'}
        class="size-6! opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 touch:opacity-100"
        onClick={() => void (props.pinned ? unpin(i()) : pin(i()))}
      />
    </div>
  );
}

function WorkspaceTree(props: { data: Data; group: Group; named: boolean }) {
  const menus = createSidebarMenus({ rename: setRenaming });
  const location = useLocation();
  const g = () => props.group;
  const href = () =>
    g().target
      ? `${paths.p(g().projectKey)()}?w=${encodeURIComponent(g().path ?? '')}`
      : undefined;
  const items = (depth: Depth) => (
    <>
      <For each={g().terminals} keyed={(t) => t.id}>
        {(t) => (
          <a
            href={paths.t(t().id)()}
            class={[LEAF_ROW, INDENT[depth]]}
            aria-current={
              location.pathname === paths.t(t().id)() ? 'page' : undefined
            }
            onClick={closeDrawer}
          >
            <Slot>
              <TerminalIcon class="text-muted" />
            </Slot>
            <span class="flex-1 truncate">{t().title}</span>
          </a>
        )}
      </For>
      <For each={g().items} keyed={(i) => itemKey(i.item)}>
        {(i) => (
          <ItemRow
            data={props.data}
            item={i().item}
            pinned={i().pinned}
            depth={depth}
          />
        )}
      </For>
      <For each={g().sessions} keyed={(s) => s.id}>
        {(s) => <TreeSession data={props.data} session={s()} depth={depth} />}
      </For>
    </>
  );
  return (
    <div
      class={[
        'flex flex-col gap-px transition-opacity',
        isRemoving(g().target?.cwd) && 'pointer-events-none opacity-40',
      ]}
    >
      <Show when={props.named} fallback={items(1)}>
        <a
          href={href()}
          class={[BRANCH_ROW, INDENT[1], 'context-target']}
          aria-current={
            href() && location.pathname + location.search === href()
              ? 'page'
              : undefined
          }
          title={[g().path, g().note].filter(Boolean).join('\n') || undefined}
          onClick={closeDrawer}
          {...contextMenu(() => menus.workspaceMenu(g()))}
        >
          <BranchIcon class="size-3.5 shrink-0" />
          <span class="flex min-w-0 flex-1 items-center gap-1">
            <Show when={g().branch ?? g().folder ?? (g().note ? '' : 'main')}>
              {(label) => <span class="min-w-0 truncate">{label()}</span>}
            </Show>
            {/* Its own span, so a long name can't push it out of sight. */}
            <Show when={g().note}>
              <span class="shrink-0 opacity-70">
                {(g().branch ?? g().folder) && '· '}
                {g().note}
              </span>
            </Show>
          </span>
          <Show when={g().pr}>
            {(pr) => <PullRequestBadge pr={pr()} plain />}
          </Show>
        </a>
        {items(2)}
      </Show>
    </div>
  );
}

const [openProjects, setOpenProjects] = stored<string[]>(
  'sidebar.openProjects',
  [],
);

function ProjectTree(props: {
  data: Data;
  section: { key: string; name: string; groups: Group[] };
}) {
  const menus = createSidebarMenus({ rename: setRenaming });
  const location = useLocation();
  const statuses = () =>
    props.section.groups.flatMap((g) => g.sessions.map(props.data.statusOf));
  // On a folded project, what its sessions hold: blue when one needs you,
  // as everywhere, and green while one only runs.
  const dot = () =>
    statuses().some(needsYou)
      ? 'bg-accent'
      : statuses().some(isBusy)
        ? 'bg-running'
        : undefined;
  // Closed by default, so a long list stays short; the one you're in, by a
  // session or a terminal, opens itself.
  const open = () =>
    openProjects().includes(props.section.key) ||
    props.section.groups.some(
      (g) =>
        g.sessions.some(props.data.isOpen) ||
        g.items.some((i) => props.data.isOpenItem(i.item)) ||
        g.terminals.some((t) => location.pathname === paths.t(t.id)()),
    );
  const main = () => props.section.groups.find((g) => !g.worktree);
  // One workspace goes unnamed, unless it's a worktree or its HEAD is
  // detached; a main folder without git says nothing new.
  const named = () =>
    props.section.groups.length > 1 ||
    !!props.section.groups[0]?.worktree ||
    props.section.groups[0]?.note === 'detached';
  return (
    <div class="flex flex-col gap-px">
      <div
        class="group context-target flex h-9 items-center rounded-lg pr-1 text-fg transition-colors hover:bg-hover touch:h-11"
        {...contextMenu(() => (main() ? menus.workspaceMenu(main()!) : []))}
      >
        <button
          class="flex min-w-0 flex-1 items-center gap-2 self-stretch pl-2 text-left text-ui font-semibold"
          aria-expanded={open() ? 'true' : 'false'}
          onClick={() =>
            setOpenProjects(
              open()
                ? openProjects().filter((k) => k !== props.section.key)
                : [...openProjects(), props.section.key],
            )
          }
        >
          <Show
            when={open()}
            fallback={<FolderIcon class="size-4.5 shrink-0 text-muted" />}
          >
            <FolderOpenIcon class="size-4.5 shrink-0 text-muted" />
          </Show>
          <span class="truncate">{props.section.name}</span>
          <Show when={!open() && dot()}>
            {(tint) => (
              <span class={['size-1.5 shrink-0 rounded-full', tint()]} />
            )}
          </Show>
        </button>
        <Show when={main()?.target}>
          <ToolButton
            icon={PlusIcon}
            label={`New session in ${props.section.name}`}
            class="size-6! opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 touch:opacity-100"
            onClick={() => {
              closeDrawer();
              menus.newSession(main()!.target!);
            }}
          />
        </Show>
      </div>
      <Show when={open()}>
        <div class="flex flex-col gap-px pb-2">
          <For each={props.section.groups} keyed={(g) => g.key}>
            {(g) => (
              <WorkspaceTree data={props.data} group={g()} named={named()} />
            )}
          </For>
          <ArchivedList data={props.data} projectKey={props.section.key} />
        </div>
      </Show>
    </div>
  );
}

// Past this, "N more" lists the rest: a busy project archives hundreds.
const ARCHIVED_SHOWN = 10;

// The project's archived sessions, folded under one quiet row at its end,
// newest first. Each opens the session, and its menu has Unarchive.
function ArchivedList(props: { data: Data; projectKey: string }) {
  const menus = createSidebarMenus({ rename: setRenaming });
  const [open, setOpen] = createSignal(false, { name: 'archivedOpen' });
  const [all, setAll] = createSignal(false, { name: 'allArchived' });
  const list = () => props.data.archivedIn(props.projectKey);
  const shown = () => (all() ? list() : list().slice(0, ARCHIVED_SHOWN));
  return (
    <Show when={list().length}>
      <button
        class={[BRANCH_ROW, INDENT[1]]}
        aria-expanded={open() ? 'true' : 'false'}
        onClick={() => setOpen(!open())}
      >
        <ArchiveIcon class="size-3.5 shrink-0" />
        <span class="flex-1 truncate">Archived</span>
        <Counter class="tabular-nums">{list().length}</Counter>
      </button>
      <Show when={open()}>
        <For each={shown()} keyed={(s) => s.id}>
          {(s) => (
            <Show
              when={renaming() !== s().id}
              fallback={
                <div class={[LEAF_ROW, INDENT[2], 'bg-active']}>
                  <TitleInput
                    id={s().id}
                    value={s().title}
                    onClose={() => setRenaming(null)}
                    class="min-w-0"
                  />
                </div>
              }
            >
              <a
                href={paths.s(s().id)()}
                aria-current={props.data.isOpen(s()) ? 'page' : undefined}
                class={[
                  LEAF_ROW,
                  INDENT[2],
                  'context-target text-muted! hover:text-fg! aria-[current=page]:text-fg!',
                  props.data.selection.isSelected(s().id) && SELECTED,
                ]}
                title={props.data.whereOf(s())}
                {...pickable(props.data, s, menus.sessionMenu)}
              >
                <span dir="auto" class="flex-1 truncate">
                  {s().title || 'New session'}
                </span>
                <Counter class="tabular-nums">{age(s().archivedAt!)}</Counter>
              </a>
            </Show>
          )}
        </For>
        <Show when={!all() && list().length > ARCHIVED_SHOWN}>
          <button class={[BRANCH_ROW, INDENT[2]]} onClick={() => setAll(true)}>
            {list().length - ARCHIVED_SHOWN} more
          </button>
        </Show>
      </Show>
    </Show>
  );
}

const [botsOpen, setBotsOpen] = stored('sidebar.botsOpen', true);
// More than this and the bots push the projects off screen.
const BOTS_SHOWN = 5;

// Folds like a project. Shows the bots that need you, then the ones that ran
// last, up to five, and the one you're in; "N more" lists the rest.
function BotList(props: { data: Data }) {
  const location = useLocation();
  const navigate = useNavigate();
  const menus = createSidebarMenus({ rename: setRenaming });
  const target = (b: Bot): Target =>
    props.data.botWorkspace(b)?.target ?? {
      projectId: b.id,
      cwd: b.workspace,
    };
  const menu = (b: Bot): MenuEntry[] => {
    const main = props.data.botWorkspace(b);
    return [
      {
        label: 'Open',
        icon: <SessionIcon />,
        onSelect: () => {
          closeDrawer();
          navigate(paths.b(b.id)());
        },
      },
      ...(main
        ? menus.workspaceMenu(main)
        : [
            {
              label: 'New session here',
              icon: <PlusIcon />,
              onSelect: () => menus.newSession(target(b)),
            },
          ]),
      'separator',
      {
        label: 'Edit bot',
        icon: <SettingsIcon />,
        onSelect: () => openBotDialog(b.id),
      },
      {
        label: 'Delete bot',
        icon: <DeleteIcon />,
        danger: true,
        onSelect: () => openBotDialog(b.id, { delete: true }),
      },
    ];
  };
  const [all, setAll] = createSignal(false, { name: 'allBots' });
  const sessionOf = (b: Bot) => props.data.botSession(b);
  const statusOf = (b: Bot) => {
    const s = sessionOf(b);
    return s ? props.data.statusOf(s) : 'idle';
  };
  const isOpen = (b: Bot) => {
    const s = sessionOf(b);
    return !!s && location.pathname === paths.s(s.id)();
  };
  const ranked = createMemo(
    () => {
      const rows = [];
      for (const b of props.data.bots())
        rows.push({
          b,
          // A session in its workspace that waits keeps the bot in view.
          need: Number(
            needsYou(statusOf(b)) ||
              props.data
                .botGroups(b)
                .some((g) =>
                  g.sessions.some((s) => needsYou(props.data.statusOf(s))),
                ),
          ),
          at: sessionOf(b)?.updatedAt ?? 0,
        });
      rows.sort((x, y) => y.need - x.need || y.at - x.at);
      return rows.map((r) => r.b);
    },
    { name: 'rankedBots' },
  );
  const shown = () =>
    all() ? ranked() : ranked().filter((b, i) => i < BOTS_SHOWN || isOpen(b));
  const hidden = () => ranked().length - shown().length;
  const newBot = () => (
    <HeadingAdd label="New bot" onClick={() => openBotDialog()} />
  );
  return (
    <Show
      when={props.data.bots().length}
      fallback={<Heading label="Bots" end={newBot()} />}
    >
      <div class="flex flex-col gap-px">
        <FoldHeading
          label="Bots"
          open={botsOpen()}
          onToggle={() => setBotsOpen(!botsOpen())}
          end={newBot()}
        />
        <Show when={botsOpen()}>
          <For each={shown()} keyed={(b) => b.id}>
            {(b) => (
              <>
                <div
                  class={[
                    'group context-target flex items-center rounded-lg pr-1 transition-colors hover:bg-hover',
                    isOpen(b()) && 'bg-active',
                  ]}
                  {...contextMenu(() => menu(b()))}
                >
                  <a
                    href={paths.b(b().id)()}
                    class="flex h-8 min-w-0 flex-1 items-center gap-2 px-2 text-left text-ui text-fg touch:h-11"
                    aria-current={isOpen(b()) ? 'page' : undefined}
                    onClick={closeDrawer}
                  >
                    <BotMark bot={b()} />
                    <span class="flex-1 truncate">{b().name}</span>
                    <Show when={statusOf(b()) !== 'idle'}>
                      <StatusDot status={statusOf(b())} />
                    </Show>
                  </a>
                  <ToolButton
                    icon={PlusIcon}
                    label={`New session in ${b().name}'s workspace`}
                    class="size-6! opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 touch:opacity-100"
                    onClick={() => {
                      closeDrawer();
                      menus.newSession(target(b()));
                    }}
                  />
                </div>
                <For each={props.data.botGroups(b())} keyed={(g) => g.key}>
                  {(g) => (
                    <WorkspaceTree
                      data={props.data}
                      group={g()}
                      named={props.data.botGroups(b()).length > 1}
                    />
                  )}
                </For>
              </>
            )}
          </For>
          <Show when={hidden() > 0}>
            <button
              class={[TREE_ROW, 'text-meta']}
              onClick={() => setAll(true)}
            >
              <span class="w-4 shrink-0" />
              {hidden()} more
            </button>
          </Show>
        </Show>
      </div>
    </Show>
  );
}

// While several sessions are picked: how many, and what to do with them.
function SelectionBar(props: { data: Data }) {
  return (
    <Show when={props.data.selection.selected().length > 1}>
      <div class="flex h-10 shrink-0 items-center gap-1 border-t border-line pr-2 pl-5">
        <span class="flex-1 text-ui text-muted tabular-nums">
          {props.data.selection.selected().length} selected
        </span>
        <Show when={props.data.selection.canArchive()}>
          <ToolButton
            icon={ArchiveIcon}
            label="Archive selected"
            onClick={() => void props.data.selection.archive()}
          />
        </Show>
        <Show when={props.data.selection.canUnarchive()}>
          <ToolButton
            icon={RestoreIcon}
            label="Unarchive selected"
            onClick={() => void props.data.selection.unarchive()}
          />
        </Show>
        <ToolButton
          icon={CloseIcon}
          label="Clear selection (Esc)"
          onClick={props.data.selection.clear}
        />
      </div>
    </Show>
  );
}

function Footer() {
  return (
    <div class="shrink-0 px-3 pt-2 pb-[max(--spacing(3),env(safe-area-inset-bottom))]">
      <ServerMenu />
    </div>
  );
}

// Where "Back to app" returns: the last page outside settings.
const [lastAppPath, setLastAppPath] = createSignal('/', {
  name: 'lastAppPath',
});

// Settings takes the sidebar over, as in Linear and Slack: its sections
// replace the sessions, and Back returns to the page you left. Needs you
// rides on Back, so nothing waiting goes unseen while you're here.
function SettingsNav(props: { data: Data }) {
  const location = useLocation();
  const current = () => location.pathname.split('/')[2] || 'general';
  return (
    <div class="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-3 pb-4">
      <NavItem
        href={lastAppPath()}
        icon={ChevronLeftIcon}
        label="Back to app"
        count={props.data.attention().length}
        countLabel={`${props.data.attention().length} ${props.data.attention().length === 1 ? 'needs' : 'need'} you`}
      />
      <div class="flex flex-col gap-0.5">
        <Heading label="Settings" />
        <For each={SECTIONS}>
          {(s) => (
            <NavItem
              href={paths.settings(s.id)()}
              icon={s.icon}
              label={s.label}
              current={current() === s.id}
            />
          )}
        </For>
      </div>
    </div>
  );
}

export default function Sidebar() {
  const data = createSidebarData();
  const location = useLocation();
  const inSettings = () => location.pathname.startsWith('/settings');
  createEffect(
    () => location.pathname + location.search,
    (path) => {
      if (!path.startsWith('/settings')) setLastAppPath(path);
    },
    { name: 'trackLastAppPath' },
  );
  return (
    <nav
      class={[
        'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden pl-[env(safe-area-inset-left)]',
      ]}
      aria-label="Sessions"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && data.selection.ids().length) {
          e.stopPropagation();
          data.selection.clear();
        }
      }}
    >
      <TopRow />
      <Show when={!inSettings()} fallback={<SettingsNav data={data} />}>
        <div class="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-3 pb-4">
          <MainNav />
          <BotList data={data} />
          <div class="flex flex-col gap-px">
            <Heading
              label="Projects"
              end={
                <HeadingAdd label="Add project" onClick={openProjectPicker} />
              }
            />
            <For each={data.sections()} keyed={(s) => s.key}>
              {(s) => <ProjectTree data={data} section={s()} />}
            </For>
          </div>
        </div>
      </Show>
      <SelectionBar data={data} />
      <Footer />
    </nav>
  );
}
