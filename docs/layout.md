# Layout

Every page has three parts: the sidebar on the left, the page itself in the centre, and the side panel on the right.

- The sidebar starts with search and New session, then your [bots](./bots.md), then your projects with their workspaces and each workspace's sessions ([projects.md](./projects.md)). The Bica menu sits at its foot.
- Bots fold under their heading, as a project does. Each lists the sessions and terminals in its workspace below it. It lists at most five bots, the ones that need you first and then the ones that ran last, plus the one you're in; "N more" lists the rest.
- Dreams joins them while a dream's proposal waits for review, with how many ([dreams.md](./dreams.md)).
- Schedules and Artifacts join New session once you have a schedule or an artifact, so a new install starts with less to read. Until then, ⌘K reaches both ([command-palette.md](./command-palette.md)).
- The Bica menu names the server the page talks to and the plan account in use. A ring beside it shows the tightest limit of that account: grey, then warn from 80%, and danger at the limit. Each opens its own panel, upward: the Bica menu holds Settings, Providers, and Server, and the ring lists every limit of every plan account and when each resets.
- The centre shows what you opened: a new session, a session, a workspace page with a file, diff, or commit ([files.md](./files.md)), an artifact ([artifacts.md](./artifacts.md)), a terminal, a dream's proposal, or Settings. Home is a new session.
- The side panel shows the open workspace in two tabs, Changes ([git.md](./git.md)) and Files. A bot's session, a dream's session, artifacts, schedules, and Settings belong to no workspace, so their pages have no side panel and no toggle for it.

The page is the one part in front: on a tablet or wider, the sidebar and the side panel sit flat on a grey ground, and the page is a white card with a thin edge. [UI.md](./UI.md#layout) has the details.

## Settings

Settings takes over the sidebar: in place of your sessions it lists its sections, with Back to app on top. They come in the order a new install needs them:

- General: appearance, voice calls, dreams, and telemetry.
- Providers: plans and API keys.
- Models: the default and fast models, and the model picker's list.
- Tools: web access, connected apps, and MCP servers.
- Server: which server the page talks to.

Each section has its own address, such as `/settings/models`, and opens with its title and one line about it. Old addresses still work: `/settings/connections` opens Tools, `/settings/dreams` opens General, and `/settings#providers` opens Providers. On the phone, `/settings` lists the sections and each opens on its own page. Cards sit flat on the page, with their title above them, and a list ends in one + Add row.

## On each screen

| Screen | Sidebar | Side panel |
| --- | --- | --- |
| Phone | Slides in from the left | Slides up from the bottom |
| Tablet | A column | Slides up from the bottom |
| Wide screen | A column | A column |

⌘B shows or hides the sidebar and ⌥⌘B the side panel. The sidebar's toggle sits beside search. When the sidebar is hidden, the toggle moves to the page's header, with a count of the sessions that need you beside the icon.

In the Mac app the window has no title bar. The window buttons sit in the sidebar's top row, followed by the toggle and Back and Forward, and dragging the row moves the window. With the sidebar hidden, the page's header holds them ([native.md](./native.md#mac)).

Drag the inner edge of the sidebar or of the side panel's column to resize it, or use the arrow keys once the edge has focus. Double-click resets it. Each width stays on the device, and the centre always keeps 400px.

## Side panel tabs

The side panel keeps the tab you picked last, since you usually want the same kind of view when switching sessions.

Each tab lives in its feature's folder, and `packages/client/src/app/SidePanel.tsx` lists them.

## Sources

- VS Code's side views, which each say where they show: https://code.visualstudio.com/api/references/contribution-points#contributes.views
- Linear's layout, where the sidebar steps back and the page comes forward: https://linear.app/now/behind-the-latest-design-refresh
