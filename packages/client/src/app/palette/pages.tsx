import { useLocation, useNavigate } from '@solidjs/router';

import { closeDrawer, toggleSidePanel, toggleSidebar } from '../../ui/layout';
import { isOwnProject } from '@bica/shared/projects';
import BotMark from '../../bots/BotMark';
import { openBotDialog } from '../../bots/BotDialog';
import { useBots } from '../../bots/bots';
import {
  CHATS_ID,
  currentTarget,
  useProjects,
  whereOf,
  workspaceName,
} from '../../projects/projects';
import type { SessionSummary } from '@bica/shared/protocol';
import { needsYou as needsYouNow, urgency } from '@bica/shared/status';
import { useSessionActions } from '../../sessions/actions';
import { renameSession, useSessions } from '../../sessions/sessions';
import { useRex, useTerminals } from '../../terminals/terminals';
import { setTheme, theme, type Theme } from '../../ui/theme';
import { age } from '@bica/ui/time/time';
import { useCurrentWorkspace } from '../../projects/projects';
import { pageKey } from '@bica/shared/pins';
import { faceOf, isOpenPage, openPage, usePins } from '../../pins/pins';
import { workspaceHref } from '../../files/files';
import { pageOf, paths } from '../../router';
import { openProjectPicker } from '../../projects/ProjectPicker';
import StatusDot from '../../sessions/StatusDot';
import {
  ArrowDownIcon,
  ArtifactIcon,
  BranchIcon,
  CheckIcon,
  ClockIcon,
  FolderIcon,
  BotIcon,
  SidePanelIcon,
  KeyboardIcon,
  PencilIcon,
  PinIcon,
  UnpinIcon,
  PlusIcon,
  SearchIcon,
  SessionIcon,
  SettingsIcon,
  SidebarIcon,
  TerminalIcon,
  ThemeIcon,
} from '@bica/ui/icons/icons';
import { toast } from '@bica/ui/toast/Toast';
import type { Command, Page } from './commands';

/**
 * What ⌘K offers: the root page, with the pages it opens, and every action
 * with a shortcut, which work with the palette closed too.
 */
export function useCommands() {
  const navigate = useNavigate();
  const location = useLocation();
  const sessions = useSessions();
  const projects = useProjects();
  const terminals = useTerminals();
  const rex = useRex();
  const workspace = useCurrentWorkspace();
  const bots = useBots();
  const pins = usePins();

  const sessionId = () => {
    const page = pageOf(location);
    return page.kind === 's' ? page.id : undefined;
  };
  // Set on a bot's own session.
  const botId = () => sessions().find((s) => s.id === sessionId())?.bot;

  const { actionsFor, startIn, openTerminalIn } = useSessionActions();

  const sessionItem = (s: SessionSummary, group?: string): Command => ({
    id: `s:${s.id}`,
    label: s.title || 'Untitled',
    hint: [whereOf(projects(), s), s.archivedAt && 'archived']
      .filter(Boolean)
      .join(' · '),
    icon: () => <StatusDot status={s.archivedAt ? 'idle' : s.status} />,
    meta: age(s.updatedAt),
    group,
    run: () => navigate(paths.s(s.id)()),
  });

  // Where a new session would start: this page's workspace, else the last one picked.
  const newSessionHere = () => {
    const w = workspace();
    startIn(w && { projectId: w.project.id, cwd: w.workspace.path });
  };

  // Waiting first, then unread answers, then failures; newest first in each.
  // The open one is skipped, so pressing again moves on.
  const needsYou = () =>
    sessions()
      .filter((s) => !s.archivedAt && needsYouNow(s.status))
      .sort(
        (a, b) =>
          urgency(a.status) - urgency(b.status) || b.updatedAt - a.updatedAt,
      );

  const nextNeedsYou = () => {
    const next = needsYou().find((s) => s.id !== sessionId());
    if (!next) return toast('Nothing needs you');
    closeDrawer();
    navigate(paths.s(next.id)());
  };

  const targetsPage = (): Page => ({
    title: 'New session',
    placeholder: 'Where should it start?',
    items: () =>
      projects().flatMap((p): Command[] =>
        p.id === CHATS_ID
          ? [
              {
                id: `t:${p.id}`,
                label: 'New chat',
                hint: 'no project',
                icon: SessionIcon,
                run: () =>
                  startIn({ projectId: p.id, cwd: p.path, worktree: true }),
              },
            ]
          : [
              ...p.workspaces.map((w) => ({
                id: `t:${p.id}:${w.path}`,
                label: workspaceName(p, w.path),
                hint: w.branch ?? undefined,
                icon: p.bot ? BotIcon : FolderIcon,
                run: () => startIn({ projectId: p.id, cwd: w.path }),
              })),
              ...(p.git && !p.bot
                ? [
                    {
                      id: `t:${p.id}:new`,
                      label: `${p.name} / New worktree`,
                      words: 'branch',
                      icon: BranchIcon,
                      run: () =>
                        startIn({
                          projectId: p.id,
                          cwd: p.path,
                          worktree: true,
                        }),
                    },
                  ]
                : []),
            ],
      ),
  });

  const workspaceItems = (): Command[] =>
    projects()
      .filter(isOwnProject)
      .flatMap((p) =>
        p.workspaces.map((w) => ({
          id: `w:${p.id}:${w.path}`,
          label: workspaceName(p, w.path),
          hint: w.branch ?? undefined,
          words: 'project',
          icon: w.main ? FolderIcon : BranchIcon,
          group: 'Projects',
          run: () => navigate(workspaceHref({ projectId: p.id, cwd: w.path })),
        })),
      );

  const workspacesPage = (): Page => ({
    title: 'Go to workspace',
    placeholder: 'Search projects and worktrees…',
    items: () => workspaceItems().map((c) => ({ ...c, group: undefined })),
  });

  const themePage = (): Page => ({
    title: 'Theme',
    placeholder: 'Pick a theme…',
    items: () =>
      (['system', 'light', 'dark'] as Theme[]).map((t) => ({
        id: `theme:${t}`,
        label: t[0]!.toUpperCase() + t.slice(1),
        icon: theme() === t ? CheckIcon : undefined,
        run: () => setTheme(t),
      })),
  });

  const renamePage = (s: SessionSummary): Page => ({
    title: 'Rename',
    placeholder: s.title || 'New title…',
    raw: true,
    items: (q) =>
      q.trim()
        ? [
            {
              id: 'rename',
              label: `Rename to “${q.trim()}”`,
              icon: PencilIcon,
              run: () => void renameSession(s.id, q.trim()),
            },
          ]
        : [],
  });

  const shortcutsPage = (): Page => ({
    title: 'Keyboard shortcuts',
    placeholder: 'Search shortcuts…',
    items: () => [
      {
        id: 'k:palette',
        label: 'Open the command palette',
        icon: SearchIcon,
        keys: { code: 'KeyK', mod: true },
      },
      ...actions()
        .filter((c) => c.keys)
        .map((c) => ({ ...c, group: undefined })),
    ],
  });

  const botActions = (): Command[] => {
    const bot = bots().find((b) => b.id === botId());
    if (!bot) return [];
    return [
      {
        id: 'b:edit',
        label: 'Edit bot',
        hint: bot.name,
        words: 'settings rename color instructions soul',
        icon: SettingsIcon,
        group: 'This bot',
        run: () => openBotDialog(bot.id),
      },
    ];
  };

  const botItems = (): Command[] =>
    bots()
      .filter((b) => b.id !== botId())
      .map((b) => ({
        id: `bot:${b.id}`,
        label: b.name,
        words: 'bot',
        icon: () => <BotMark bot={b} />,
        group: 'Bots',
        run: () => navigate(paths.b(b.id)()),
      }));

  // Pins, then the preview; the one on screen and those of a removed
  // project are left out, as in the sidebar.
  const pageItems = (): Command[] => {
    const preview = pins.preview();
    return [...(preview ? [preview] : []), ...pins.list()].flatMap((p) => {
      const project =
        'cwd' in p
          ? projects().find(
              (x) =>
                x.id === p.projectId &&
                x.workspaces.some((w) => w.path === p.cwd),
            )
          : undefined;
      if (isOpenPage(p) || ('cwd' in p && !project)) return [];
      const face = faceOf(p);
      return [
        {
          id: `pin:${pageKey(p)}`,
          label: face.label,
          hint:
            'cwd' in p && project ? workspaceName(project, p.cwd) : undefined,
          words: `${face.detail} pin pinned preview`,
          icon: () => face.icon({}),
          group: 'Pages',
          run: () => navigate(face.href),
        },
      ];
    });
  };

  const pinAction = (group: string): Command[] => {
    const page = openPage();
    if (!page) return [];
    const pinned = pins.isPinned(page);
    return [
      {
        id: 'a:pin',
        label: pinned ? 'Unpin this page' : 'Pin this page',
        hint: faceOf(page).label,
        words: 'sidebar keep tab file diff commit artifact',
        icon: pinned ? UnpinIcon : PinIcon,
        group,
        run: () => void pins.toggle(page),
      },
    ];
  };

  // The open session's own actions, as in its menus. Ones that can't run now
  // are left out, since ⌘K has no disabled rows.
  const sessionActions = (): Command[] => {
    const s = sessions().find((s) => s.id === sessionId());
    if (!s) return [];
    return actionsFor(s, () => {})
      .filter((a) => !a.disabled)
      .map((a) => ({
        id: `c:${a.id}`,
        label: a.label,
        words: a.words,
        icon: a.icon,
        group: 'This session',
        ...(a.id === 'rename' ? { page: () => renamePage(s) } : { run: a.run }),
      }));
  };

  // Pages outside any workspace. The sidebar hides Schedules and Artifacts
  // until one exists, so these are the sure way in.
  const placeItems = (): Command[] => {
    const group = 'Go to';
    return [
      {
        id: 'a:schedules',
        label: 'Schedules',
        words: 'reminders routines later repeat cron',
        icon: ClockIcon,
        group,
        run: () => navigate(paths.schedules()),
      },
      {
        id: 'a:artifacts',
        label: 'Artifacts',
        words: 'reports pages dashboards html',
        icon: ArtifactIcon,
        group,
        run: () => navigate(paths.artifacts()),
      },
      {
        id: 'a:settings',
        label: 'Settings',
        words: 'preferences models providers',
        icon: SettingsIcon,
        group,
        run: () => navigate(paths.settings()),
      },
    ];
  };

  const actions = (): Command[] => {
    const group = 'Actions';
    const w = workspace();
    const here = w
      ? workspaceName(w.project, w.workspace.path)
      : (projects().find((p) => p.id === currentTarget()?.projectId)?.name ??
        undefined);
    return [
      {
        id: 'a:new-here',
        label: 'New session',
        hint: here,
        words: 'chat start create',
        icon: SessionIcon,
        keys: { code: 'KeyO', mod: true, shift: true },
        group,
        run: newSessionHere,
      },
      {
        id: 'a:new',
        label: 'New session in…',
        words: 'chat start create worktree',
        icon: SessionIcon,
        group,
        page: targetsPage,
      },
      {
        id: 'a:new-bot',
        label: 'New bot',
        words: 'create agent assistant',
        icon: BotIcon,
        group,
        run: () => openBotDialog(),
      },
      ...pinAction(group),
      {
        id: 'a:next',
        label: 'Next session that needs you',
        words: 'unread waiting inbox jump answer',
        icon: ArrowDownIcon,
        keys: { code: 'ArrowDown', alt: true, shift: true },
        group,
        run: nextNeedsYou,
      },
      ...(w && rex()
        ? [
            {
              id: 'a:terminal',
              label: 'New terminal',
              hint: here,
              words: 'shell console',
              icon: TerminalIcon,
              keys: { code: 'Backquote', ctrl: true },
              group,
              run: () => void openTerminalIn(w.ref),
            },
          ]
        : []),
      {
        id: 'a:workspaces',
        label: 'Go to workspace…',
        words: 'open project worktree branch',
        icon: FolderIcon,
        group,
        page: workspacesPage,
      },
      {
        id: 'a:add-project',
        label: 'Add project',
        words: 'folder repo',
        icon: FolderIcon,
        group,
        run: openProjectPicker,
      },
      {
        id: 'a:sidebar',
        label: 'Show or hide the sidebar',
        words: 'sessions toggle panel',
        icon: SidebarIcon,
        keys: { code: 'KeyB', mod: true },
        group,
        run: toggleSidebar,
      },
      {
        id: 'a:side-panel',
        label: 'Show or hide files and changes',
        words: 'inspector git diff toggle panel',
        icon: SidePanelIcon,
        keys: { code: 'KeyB', mod: true, alt: true },
        group,
        run: toggleSidePanel,
      },
      {
        id: 'a:theme',
        label: 'Theme…',
        words: 'dark light appearance',
        icon: ThemeIcon,
        group,
        page: themePage,
      },
      {
        id: 'a:shortcuts',
        label: 'Keyboard shortcuts',
        words: 'keys help',
        icon: KeyboardIcon,
        keys: { code: 'Slash', mod: true },
        group,
        page: shortcutsPage,
      },
    ];
  };

  const root: Page = {
    placeholder: 'Search sessions, projects, and actions…',
    items: (q) => {
      const open = sessions().filter((s) => s.id !== sessionId());
      if (q)
        return [
          // Live sessions before archived ones, newest first in each.
          ...[...open]
            .sort(
              (a, b) =>
                Number(!!a.archivedAt) - Number(!!b.archivedAt) ||
                b.updatedAt - a.updatedAt,
            )
            .map((s) => sessionItem(s)),
          ...pageItems(),
          ...botItems(),
          ...workspaceItems(),
          ...terminals().map((t) => ({
            id: `term:${t.id}`,
            label: t.title,
            hint: projects().find((p) => p.id === t.projectId)?.name,
            words: 'terminal',
            icon: TerminalIcon,
            run: () => navigate(paths.t(t.id)()),
          })),
          ...botActions(),
          ...sessionActions(),
          ...placeItems(),
          ...actions(),
        ];
      const waiting = needsYou().filter((s) => s.id !== sessionId());
      const recent = open
        .filter((s) => !s.archivedAt && !needsYouNow(s.status))
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, 5);
      return [
        ...waiting.slice(0, 9).map((s) => sessionItem(s, 'Needs you')),
        ...recent.map((s) => sessionItem(s, 'Recent')),
        ...pageItems().slice(0, 5),
        ...botItems(),
        ...botActions(),
        ...sessionActions(),
        ...placeItems(),
        ...actions(),
      ];
    },
  };

  return { root, actions, shortcutsPage };
}
