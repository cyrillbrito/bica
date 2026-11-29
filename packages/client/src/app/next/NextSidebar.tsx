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

import type { Bot, SessionSummary } from '@bica/shared/protocol';
import { isBusy, needsYou, urgency } from '@bica/shared/status';
import { Button } from '@bica/ui/button/Button';
import { Kbd } from '@bica/ui/kbd/Kbd';
import {
  AddIcon,
  ArrowLeftSIcon,
  ArrowRightSIcon,
  ChatNewIcon,
  ExpandUpDownIcon,
  Folder3Icon,
  FolderOpenIcon,
  GitBranchIcon,
  Home5Icon,
  LayoutLeftIcon,
  MoonIcon,
  PagesIcon,
  SearchIcon,
  Settings3Icon,
  SunIcon,
  TerminalBoxIcon,
  TimeIcon,
  type Icon,
} from '@bica/ui/icons/icons';
import { Progress } from '@bica/ui/progress/Progress';
import { useTopic } from '../../socket/socket';
import { setTheme, theme } from '../../ui/theme';
import { age } from '../../ui/time';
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
import { PANEL_CARD } from './chrome';
import { SECTIONS } from '../settings/sections';
import { macChrome } from './mode';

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

// BoardUI's account switcher, as the server you're on: the Mac app has one
// server, a browser or the phone may have more (a switcher is on the list).
function ServerRow() {
  return (
    <a
      href={paths()}
      class="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-1 hover:bg-hover"
      onClick={closeDrawer}
    >
      <span class="grid size-7 shrink-0 place-items-center rounded-full border border-line bg-surface">
        <Logo size={16} />
      </span>
      <span class="truncate text-body-medium">Bica</span>
      <span class="truncate text-caption-1-regular text-muted">
        {location.hostname}
      </span>
      <ExpandUpDownIcon class="size-4 shrink-0 text-muted" />
    </a>
  );
}

// In the Mac app the title bar is hidden (mac-app-chrome.html): the top row
// holds the window buttons, back and forward, and room to drag the window.
function TopRow() {
  return (
    <div class="box-content flex h-12 shrink-0 items-center gap-0.5 px-3 pt-[max(--spacing(1.5),env(safe-area-inset-top))]">
      <Show when={macChrome()} fallback={<ServerRow />}>
        <span class="contents max-md:hidden">
          <MacLights />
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
          <span class="flex-1 self-stretch" data-tauri-drag-region />
        </span>
        <span class="contents md:hidden">
          <ServerRow />
        </span>
      </Show>
      <ToolButton
        icon={LayoutLeftIcon}
        label="Hide the sidebar (⌘B)"
        class="max-md:hidden"
        onClick={toggleSidebar}
      />
    </div>
  );
}

function SearchButton() {
  return (
    <button
      class="flex h-9 w-full items-center gap-2 rounded-full bg-field p-2 text-left text-body-regular text-muted transition-colors hover:bg-line-strong/40 touch:h-11"
      onClick={() => {
        closeDrawer();
        openPalette();
      }}
    >
      <SearchIcon class="size-5" />
      <span class="flex-1 truncate">Quick search</span>
      <Kbd subtle>⌘K</Kbd>
    </button>
  );
}

// BoardUI's nav rows: the page you're on is filled with the accent.
const NAV =
  'flex h-9 w-full items-center gap-2 rounded-card p-2 text-left text-body-medium text-muted transition-colors hover:bg-panel-hover hover:text-fg aria-[current=page]:bg-button-primary aria-[current=page]:text-on-fill aria-[current=page]:shadow-control touch:h-11 [&>svg]:size-5 [&>svg]:shrink-0';

function NavItem(props: {
  href?: string;
  icon: Icon;
  label: string;
  current?: boolean;
  count?: number;
  onClick?: () => void;
}) {
  return (
    <a
      href={props.href}
      role={props.href ? undefined : 'button'}
      tabindex={props.href ? undefined : 0}
      class={[NAV, 'group cursor-pointer']}
      aria-current={props.current ? 'page' : undefined}
      onClick={() => {
        closeDrawer();
        props.onClick?.();
      }}
    >
      {props.icon({})}
      <span class="flex-1 truncate">{props.label}</span>
      <Show when={props.count}>
        <span class="rounded-sm bg-field px-1 py-px text-caption-1-medium text-muted tabular-nums group-aria-[current=page]:bg-on-fill/20 group-aria-[current=page]:text-on-fill">
          {props.count}
        </span>
      </Show>
    </a>
  );
}

function MainNav(props: { data: Data }) {
  const location = useLocation();
  return (
    <div class="flex flex-col gap-0.5">
      <NavItem
        href={paths()}
        icon={Home5Icon}
        label="Home"
        current={location.pathname === '/'}
        count={props.data.attention().length}
      />
      <NavItem
        href={paths.new()}
        icon={ChatNewIcon}
        label="New session"
        current={location.pathname === '/new'}
      />
      <NavItem
        href={paths.schedules()}
        icon={TimeIcon}
        label="Schedules"
        current={location.pathname.startsWith('/schedules')}
      />
      <NavItem
        href={paths.artifacts()}
        icon={PagesIcon}
        label="Artifacts"
        current={location.pathname.startsWith('/artifacts')}
      />
    </div>
  );
}

function Heading(props: { label: string; end?: JSX.Element }) {
  return (
    <div class="flex h-8 items-center px-2 text-body-medium text-muted">
      <span class="flex-1">{props.label}</span>
      {props.end}
    </div>
  );
}

// A row in the tree, as in BoardUI's AI chat: muted until it's open, its
// age in a small pill at the end, or what it needs from you.
const TREE_ROW =
  'flex h-8 w-full min-w-0 items-center gap-2 rounded-card px-2 text-left text-body-regular text-muted transition-colors hover:bg-panel-hover hover:text-fg aria-[current=page]:bg-field aria-[current=page]:text-fg touch:h-11';

function TreeSession(props: { data: Data; session: SessionSummary }) {
  const s = () => props.session;
  const menus = createSidebarMenus({ rename: () => {} });
  const status = () => props.data.statusOf(s());
  return (
    <a
      href={paths.s(s().id)()}
      aria-current={props.data.isOpen(s()) ? 'page' : undefined}
      class={[TREE_ROW, 'context-target', needsYou(status()) && 'text-fg']}
      onClick={closeDrawer}
      {...contextMenu(() => menus.sessionMenu(s()))}
    >
      <span
        dir="auto"
        class={['flex-1 truncate', needsYou(status()) && 'text-body-medium']}
      >
        {s().title || 'New session'}
      </span>
      <Show
        when={status() !== 'idle'}
        fallback={
          <span class="rounded-sm bg-field px-1 py-px text-caption-1-medium text-muted tabular-nums">
            {age(s().updatedAt)}
          </span>
        }
      >
        <StatusDot status={status()} />
        <StatusTag
          status={status()}
          since={s().runningSince}
          updatedAt={s().updatedAt}
        />
      </Show>
    </a>
  );
}

/** The guide line BoardUI draws down the left of an open folder. */
function Guide(props: { children: JSX.Element }) {
  return (
    <div class="ml-[17px] flex flex-col gap-0.5 border-l border-line pl-2">
      {props.children}
    </div>
  );
}

function WorkspaceTree(props: { data: Data; group: Group; named: boolean }) {
  const menus = createSidebarMenus({ rename: () => {} });
  const location = useLocation();
  const g = () => props.group;
  const href = () =>
    g().target
      ? `${paths.p(g().projectKey)()}?w=${encodeURIComponent(g().path ?? '')}`
      : undefined;
  const items = () => (
    <>
      <For each={g().terminals} keyed={(t) => t.id}>
        {(t) => (
          <a
            href={paths.t(t().id)()}
            class={TREE_ROW}
            aria-current={
              location.pathname === paths.t(t().id)() ? 'page' : undefined
            }
            onClick={closeDrawer}
          >
            <TerminalBoxIcon class="size-4 shrink-0" />
            <span class="flex-1 truncate">{t().title}</span>
          </a>
        )}
      </For>
      <For each={g().sessions} keyed={(s) => s.id}>
        {(s) => <TreeSession data={props.data} session={s()} />}
      </For>
    </>
  );
  return (
    <Show when={props.named} fallback={items()}>
      <a
        href={href()}
        class={[TREE_ROW, 'context-target']}
        aria-current={
          href() && location.pathname + location.search === href()
            ? 'page'
            : undefined
        }
        onClick={closeDrawer}
        {...contextMenu(() => menus.workspaceMenu(g()))}
      >
        <GitBranchIcon class="size-4 shrink-0" />
        <span class="flex-1 truncate font-mono text-body-2-regular">
          {g().branch ?? g().folder ?? 'main'}
        </span>
        <Show when={g().pr}>{(pr) => <PullRequestBadge pr={pr()} />}</Show>
      </a>
      <Show when={g().sessions.length || g().terminals.length}>
        <Guide>{items()}</Guide>
      </Show>
    </Show>
  );
}

const [openProjects, setOpenProjects] = stored<string[]>(
  'next.openProjects',
  [],
);

function ProjectTree(props: {
  data: Data;
  section: { key: string; name: string; groups: Group[] };
}) {
  const menus = createSidebarMenus({ rename: () => {} });
  const live = () =>
    props.section.groups.some((g) =>
      g.sessions.some((s) => props.data.statusOf(s) !== 'idle'),
    );
  // Closed by default, as BoardUI's repositories are; one with work going
  // on, or the one you're in, opens itself.
  const open = () =>
    openProjects().includes(props.section.key) ||
    props.section.groups.some((g) => g.sessions.some(props.data.isOpen));
  const main = () => props.section.groups.find((g) => !g.worktree);
  const named = () =>
    props.section.groups.length > 1 || !!props.section.groups[0]?.worktree;
  return (
    <div class="flex flex-col gap-px">
      <div
        class="group context-target flex h-9 items-center rounded-card pr-1 text-muted hover:bg-panel-hover hover:text-fg touch:h-11"
        {...contextMenu(() => (main() ? menus.workspaceMenu(main()!) : []))}
      >
        <button
          class="flex min-w-0 flex-1 items-center gap-2 self-stretch pl-2 text-left text-body-medium"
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
            fallback={<Folder3Icon class="size-5 shrink-0" />}
          >
            <FolderOpenIcon class="size-5 shrink-0" />
          </Show>
          <span class="truncate">{props.section.name}</span>
          <Show when={live() && !open()}>
            <span class="size-1.5 shrink-0 rounded-full bg-accent" />
          </Show>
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
        <Guide>
          <For each={props.section.groups} keyed={(g) => g.key}>
            {(g) => (
              <WorkspaceTree data={props.data} group={g()} named={named()} />
            )}
          </For>
        </Guide>
      </Show>
    </div>
  );
}

function BotList(props: { data: Data }) {
  const location = useLocation();
  return (
    <Show when={props.data.bots().length}>
      <div class="flex flex-col gap-px">
        <Heading label="Bots" />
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
                class={[TREE_ROW, 'text-fg']}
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

function ThemeSwitch() {
  const dark = () =>
    theme() === 'dark' ||
    (theme() === 'system' &&
      matchMedia('(prefers-color-scheme: dark)').matches);
  const choice = (value: 'light' | 'dark', icon: Icon) => (
    <button
      role="radio"
      aria-checked={(value === 'dark') === dark() ? 'true' : 'false'}
      aria-label={value === 'dark' ? 'Dark' : 'Light'}
      class="grid size-7 place-items-center rounded-full text-muted transition-colors hover:text-fg aria-checked:bg-surface aria-checked:text-fg aria-checked:shadow-control [&>svg]:size-4"
      onClick={() => setTheme(value)}
    >
      {icon({})}
    </button>
  );
  // BoardUI's theme pill: two round buttons in a grey track.
  return (
    <div
      role="radiogroup"
      aria-label="Theme"
      class="flex w-fit gap-0.5 rounded-full bg-field p-1"
    >
      {choice('light', SunIcon)}
      {choice('dark', MoonIcon)}
    </div>
  );
}

// BoardUI's plan card at the foot of the sidebar, as the plan you're on:
// the tightest limit of the account in use.
function PlanCard() {
  const usage = useTopic('plan.usage', () => ({}));
  const tightest = createMemo(
    () => {
      const list = usage() ?? [];
      const p =
        list.find((u) => u.inUse && u.windows.length) ??
        list.find((u) => u.windows.length);
      if (!p) return undefined;
      const w = p.windows.toSorted((a, b) => b.utilization - a.utilization)[0]!;
      return { name: p.name, window: w };
    },
    { name: 'planTightest' },
  );
  return (
    <Show when={tightest()}>
      {(t) => (
        // BoardUI's account card, holding the plan you're on.
        <div class="flex flex-col gap-2 rounded-sheet bg-field p-2.5">
          <div class="flex min-w-0 items-center gap-2">
            <span class="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-surface">
              <Logo size={16} />
            </span>
            <span class="flex min-w-0 flex-1 flex-col">
              <span class="truncate text-body-medium">{t().name}</span>
              <span class="truncate text-caption-1-regular text-muted">
                {t().window.label} · {Math.round(t().window.utilization * 100)}%
                used
              </span>
            </span>
          </div>
          <Progress
            size="sm"
            aria-label={`${t().window.label} limit`}
            value={Math.round(t().window.utilization * 100)}
          />
        </div>
      )}
    </Show>
  );
}

function Footer() {
  const location = useLocation();
  return (
    <div class="flex shrink-0 flex-col gap-2 px-3 pt-2 pb-[max(--spacing(3),env(safe-area-inset-bottom))]">
      <div class="flex items-center gap-2">
        <a
          href={paths.settings()}
          class={[NAV, 'flex-1']}
          aria-current={
            location.pathname.startsWith('/settings') ? 'page' : undefined
          }
          onClick={closeDrawer}
        >
          <Settings3Icon />
          <span class="flex-1">Settings</span>
        </a>
        <ThemeSwitch />
      </div>
      <Loading>
        <PlanCard />
      </Loading>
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
        icon={ArrowLeftSIcon}
        label="Back to app"
        count={props.data.attention().length}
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

export default function NextSidebar(props: { drawer?: boolean }) {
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
        'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-panel pl-[env(safe-area-inset-left)]',
        !props.drawer && PANEL_CARD,
      ]}
      aria-label="Sessions"
    >
      <TopRow />
      <Show when={!inSettings()} fallback={<SettingsNav data={data} />}>
        <div class="px-3 pb-3">
          <SearchButton />
        </div>
        <div class="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-3 pb-4">
          <MainNav data={data} />
          <BotList data={data} />
          <div class="flex flex-col gap-px">
            <Heading label="Projects" />
            <For each={data.sections()} keyed={(s) => s.key}>
              {(s) => <ProjectTree data={data} section={s()} />}
            </For>
          </div>
        </div>
        <Footer />
      </Show>
    </nav>
  );
}
