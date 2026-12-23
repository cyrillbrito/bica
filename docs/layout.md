# Layout and getting around

Every page has three parts: the sidebar on the left, the page in the centre, and the side panel on the right. ⌘K goes anywhere from any of them.

| Screen | Sidebar | Side panel |
| --- | --- | --- |
| Phone | Slides in from the left | Slides up from the bottom |
| Tablet | A column | Slides up from the bottom |
| Wide screen | A column | A column |

Columns can be hidden or resized by their inner edge, and each device remembers the widths.

## The sidebar

From top to bottom, it holds search and New session, your [bots](./bots.md), and your [projects](./projects.md). Schedules and Artifacts join once you have one, so a new install starts with less to read.

- A project starts folded, and opens while you are somewhere inside it. A dot on a folded one means a session needs you (blue) or runs (green).
- Inside, each workspace lists its terminals and then its sessions. A project with only its main folder skips the workspace line. Clicking a workspace opens its page ([files.md](./files.md)).
- Archived sessions sit folded at the end of their project.
- ⌘ click and shift click pick several sessions, to archive them together.

At the foot, the Bica menu names the plan account in use, with a ring for how much of its tightest limit is spent. It opens every account's limits, and the links to Settings, Providers, and Server.

## The side panel

It shows the open workspace in two tabs, Changes ([git.md](./git.md)) and Files, and keeps the tab you picked last. Pages that belong to no workspace have no side panel: a bot's session, artifacts, schedules, and Settings.

## Settings

Settings takes over the sidebar with its sections, in the order a new install needs them: General, Providers, Models, Tools, and Server. Each has its own address, such as `/settings/models`. On the phone they are a list of pages.

## The command palette

⌘K opens one search box for going anywhere and doing anything. On the phone, it is the search button at the top of the sidebar.

Opened empty, it answers "what needs me?": the sessions that need you, most urgent first, then recent ones, then what you can do here. Typing searches sessions, workspaces, terminals, and actions together, and forgives typos. Files aren't in it. An action ending in "…", such as New session in…, opens a second list.

## Shortcuts

Only actions you take many times a day get a shortcut, and each uses a modifier, since the composer usually has focus. The palette shows them on its rows, and ⌘/ lists them all.

- ⌘K opens the palette.
- ⇧⌘O starts a session in this page's workspace. The browser keeps ⌘N for its own windows.
- ⌥⇧↓ opens the next session that needs you.
- ⌃` opens a terminal here.
- ⌘B and ⌥⌘B show or hide the sidebar and the side panel.

`packages/client/src/app/palette/pages.tsx` lists the actions with their shortcuts.

## Sources

- [Linear](https://linear.app/now/behind-the-latest-design-refresh): the sidebar steps back and the page comes forward.
- [Superhuman](https://blog.superhuman.com/how-to-build-a-remarkable-command-palette/): one shortcut for everything, a search that forgives typos, and the shortcut on every row.
- [Raycast](https://manual.raycast.com/search-bar): recent items first when the box is empty.
