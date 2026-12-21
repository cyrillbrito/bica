# Layout

Every page has three parts: the sidebar on the left, the page itself in the centre, and the side panel on the right. On a tablet or wider, the sidebar and side panel sit flat on a grey ground and the page is a white card ([UI.md](./UI.md#layout)).

## The sidebar

- It starts with search and New session, then your [bots](./bots.md), then your projects with their workspaces and sessions ([projects.md](./projects.md)). The Bica menu sits at its foot.
- Bots fold under their heading, as a project does, each with its workspace's sessions and terminals below it. It lists at most five bots, the ones that need you first, then the ones that ran last; "N more" lists the rest.
- Dreams joins them while a dream's proposal waits for review ([dreams.md](./dreams.md)).
- Schedules and Artifacts join New session once you have one, so a new install starts with less to read. ⌘K always reaches both ([command-palette.md](./command-palette.md)).
- The Bica menu names the server the page talks to and the plan account in use, and holds Settings, Providers, and Server.
- A ring beside it shows that account's tightest limit: grey, then warn from 80%, and danger at the limit. Its panel lists every limit of every plan account and when each resets.

## The centre and the side panel

The centre shows what you opened: a new session, a session, a workspace page with a file, diff, or commit ([files.md](./files.md)), an artifact ([artifacts.md](./artifacts.md)), a terminal, a dream's proposal, or Settings. Home is a new session.

The side panel shows the open workspace in two tabs, Changes ([git.md](./git.md)) and Files. Pages that belong to no workspace have no side panel and no toggle for it: a bot's or dream's session, artifacts, schedules, and Settings.

## Settings

Settings takes over the sidebar with its sections, and Back to app on top. They come in the order a new install needs them:

- General: appearance, voice calls, dreams, and telemetry.
- Providers: plans and API keys.
- Models: the default and fast models, and the model picker's list.
- Tools: web access, connected apps, and MCP servers.
- Server: which server the page talks to.

Each section has its own address, such as `/settings/models`. `/settings/connections`, `/settings/dreams`, and `/settings#providers` still open the right section. On the phone, `/settings` lists the sections and each opens on its own page.

## On each screen

| Screen | Sidebar | Side panel |
| --- | --- | --- |
| Phone | Slides in from the left | Slides up from the bottom |
| Tablet | A column | Slides up from the bottom |
| Wide screen | A column | A column |

- ⌘B shows or hides the sidebar and ⌥⌘B the side panel. With the sidebar hidden, its toggle moves to the page's header, with a count of sessions that need you.
- Drag the inner edge of the sidebar or side panel to resize it, or use the arrow keys once the edge has focus. Double-click resets it. Each width stays on the device, and the centre keeps a minimum width.
- In the Mac app the window has no title bar. The window buttons, the sidebar toggle, and Back and Forward share the sidebar's top row, which drags the window ([native.md](./native.md#mac)).

## Side panel tabs

The side panel keeps the tab you picked last, since you usually want the same view when switching sessions. Each tab lives in its feature's folder, and `packages/client/src/app/SidePanel.tsx` lists them.

## Sources

- VS Code's side views, which each say where they show: https://code.visualstudio.com/api/references/contribution-points#contributes.views
- Linear's layout, where the sidebar steps back and the page comes forward: https://linear.app/now/behind-the-latest-design-refresh
