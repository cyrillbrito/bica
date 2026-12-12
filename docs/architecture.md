# Architecture

Bica is a Bun server on the dev machine and a web app that talks to it over one WebSocket. The server owns the agent, the data, the disk, and git. The browser only shows what the server sends.

```
 Browser (laptop, phone)                     Server (dev machine, one process)
┌───────────────────────────┐              ┌──────────────────────────────────────┐
│ Solid app                 │              │ Pi Durable harness                   │
│  sessions · transcript    │   one        │  conversations, runs, tools, queue   │
│  project page · git       │◀─WebSocket──▶│  → .data/harness.sqlite              │
│  terminals · settings     │   per tab    │ Projects, settings, keys, usage      │
│                           │              │  → small JSON files in .data/        │
│ no disk access            │              │ Git, files, and terminals via Rex    │
└───────────────────────────┘              └──────────────────────────────────────┘
```

## Concepts

[GLOSSARY.md](./GLOSSARY.md) names every concept. These are the ones the rest builds on.

- A project is a folder on the dev machine, usually a git repo. A workspace is the exact folder work happens in: the project's main folder or one of its worktrees. See [projects.md](./projects.md).
- A session is one agent conversation in one workspace. See [sessions.md](./sessions.md).
- An agent is what a session runs as: its system prompt, model, extensions, and skills. See [agents.md](./agents.md).
- A run is the agent working on a prompt until it replies, made of turns: one model response and its tool calls each.
- A terminal is a shell in a workspace, shared by you and the agents. Rex, a separate terminal multiplexer, runs it, and Bica shows it and lets agents drive it. See [terminals.md](./terminals.md).
- The harness is Pi Durable's engine inside the server. It runs every session and saves each turn before anyone sees it.

## Packages

Every package lives in `packages/`, each with its own `package.json`. Three of them make up Bica, one per side, so each runs and type-checks on its own:

- `client`: the Solid app, built by Vite, which runs in the browser. Its types have the DOM and no Bun or Node. `vite.config.ts` runs in Node, so `tsconfig.node.json` checks it apart, with Node's types.
- `server`: plain Bun, with the socket, the agents, git, and the connection to Rex for terminals. Its types have Bun and no DOM. It reaches for Bun's own APIs before Node's: git runs only through `git/commands.ts`, one typed function per git command, with network ones under a timeout and never prompting (lint fails on raw git elsewhere), other commands through `Bun.spawn` (which has `timeout` and `maxBuffer`), timed jobs through `Bun.cron`, and outside calls through Bun's `WebSocket`, which takes headers. Paths, files, and logs stay on `node:fs` and `node:path`, where Bun has nothing better.
- `shared`: the code both run, imported as `@bica/shared/...`: the message types, the agents' names, what a session's status means (`status.ts`), and the transcript projection.

The client can't import the server, because its `package.json` doesn't list it. Bun installs each package's dependencies apart, so a package sees only what it lists.

Dependencies that several packages share, such as Solid, Tailwind, and Pi Durable, take their version from the catalog in the root `package.json`, so they move together. [dependencies.md](./dependencies.md) has the catalog and the rules for versions.

`native` holds the Mac and iPhone apps, a Tauri shell that imports neither: it loads the client from a server, see [native.md](native.md). `site` is the website.

`ui` is the component library, BoardUI's look on UI SDK's behavior, which the client draws its shared components from. It imports nothing from Bica. `ui-lab` imports `ui` and judges it: the stories, a playground, BoardUI's real React components to compare against, and the browser test suites. React is a dependency of the lab alone, so it never reaches the kit or the app. See [packages/ui/AGENTS.md](../packages/ui/AGENTS.md) and [packages/ui-lab/AGENTS.md](../packages/ui-lab/AGENTS.md).

## Feature folders

Inside the client and the server, code is grouped by feature, and a feature has the same folder name on both sides: terminals is `packages/client/src/terminals` and `packages/server/src/terminals`. A feature gets a folder on a side once it has two files there. A single file joins the feature it builds on: the stuck strip sits in `packages/client/src/sessions`, and housekeeping in `packages/server/src/sessions`.

- `sessions/`: the transcript, the composer, prompts and the queue, notes from Bica, archive, and housekeeping ([sessions.md](./sessions.md)).
- `orchestration/`: sessions working with other sessions, built on `sessions/`: the session tools, parents and child sessions, Detach, watching, and the notes when a run ends ([orchestration.md](./orchestration.md)). Bots build on it from their own folder.
- `agents/` (server): Coding, the shared prompt sections, the registry that lists every agent, and `extensions.ts`, which installs the extensions behind the names agents pick into Pi Durable's registry at startup ([agents.md](./agents.md), [system-prompt.md](./system-prompt.md)). `tools/` holds the agent's general tools, and `harness.ts` opens Pi Durable ([tools.md](./tools.md)).
- `models/`: models, keys, sign-ins, and plan accounts ([models.md](./models.md)). The rest of the folder works the same for every provider: what Bica knows about particular ones sits in `known-providers.ts`, and Exa's key in `exa.ts`.
- `projects/`: projects, worktrees, chats, pull requests, and the workspace the current page is about ([projects.md](./projects.md)). On the server, `worktrees.ts` makes and removes worktrees, and `workspace.ts` checks a workspace ref before file or git code touches its folder.
- `files/` and `git/`: file and diff views, reading files, and the file list; status, staging, and commits ([files.md](./files.md), [git.md](./git.md)). `pins/` keeps the sidebar's pins and preview. Git's diffs read file contents through `packages/server/src/files/files.ts`, so what counts as text, media, or too large is decided once.
- `markdown/` (client): rendered Markdown for replies, notes, and file previews, with code highlighting, links to paths, and a streaming reply typing in ([sessions.md](./sessions.md#the-transcript)).
- `connectors/`: connected apps through Composio, its tools, and approvals ([connectors.md](./connectors.md)).
- `mcp/`: native MCP client connections, workspace-scoped processes, private configuration and OAuth, and Settings ([mcp.md](./mcp.md)). MCP tools join the existing code mode extension, so stored Coding and Bot selections discover them without a session migration.
- `artifacts/`: the HTML report pages agents build, with the kit, its themes, and the artifacts skill on the server, and the list and viewer in the client ([artifacts.md](./artifacts.md)). The kit's own code runs in the artifact's page, so it is plain JavaScript the server serves as text.
- `requests/` (client): the frame of the cards a session waits on you with, questions and approvals; the server answers them from `sessions/requests.ts` ([requests.md](./requests.md)).
- `bots/`: the bots you make, their store in `bots.json`, the Bot agent, the Watching strip, the dialog, and sidebar rows ([bots.md](./bots.md)). Each bot's workspace is listed as a project by `projects/`, which reads the store and nothing else of `bots/`.
- `dreams/`: the nightly dreams, the Dream agent, its prompts, the digest, and the proposals on the server, and the Dreams page in the client ([dreams.md](./dreams.md)).
- `terminals/`, `voice/`, `schedules/`, `context-usage/`, `telemetry/`: one feature each, with its doc. Bots define their agent in their own folder.

A file goes to the feature that owns it, not the one that uses it first. Features import each other freely, with no layering between them. The pieces every feature touches stay in one place each: `packages/shared/src/protocol.ts`, the socket's table of calls in `packages/server/src/socket.ts`, the sidebar in `packages/client/src/app/sidebar/`, and ⌘K in `packages/client/src/app/palette/`. A piece of one moves into its feature only when it owns state there, as terminal and kept-file rows did.

A client feature folder mixes components (`PascalCase.tsx`) with stores and helpers (`kebab-case.ts`). The file named after the feature, such as `sessions/sessions.ts`, holds its state and its requests to the server. The `shared` package stays flat: `protocol.ts` holds every call and topic in one file.

Some folders aren't features. In the client, `app/` is the frame around pages (sidebar, ⌘K, top bar, side panel), `ui/` the design system and DOM helpers, with no knowledge of sessions or other features, `socket/` the browser end of the socket, `fixtures/` the test data, and `routes/` the pages, one file per URL. On the server, the root files do one job each: `serve.ts` is the HTTP server and its few routes and starts Bica's background work once its port is taken, `socket.ts` is the one table of calls and topics, each passing its arguments to the feature that owns the call, and `testing/` starts a real Bica for the tests.

Features call each other directly, by relative path to the file they need, with no `index.ts` in between. Only `routes/` and `App.tsx` import `app/`, and `router.ts` is open to all. No package has import cycles, and lint fails on one. The session tools start sessions, and sessions need the tools, so nothing in `sessions/` imports `orchestration/`: `serve.ts` installs them through `agents/extensions.ts` before the harness opens, and sessions find them by name in Pi Durable's registry.

The app renders only in the browser. In development, `bun run dev` runs two processes: Vite serves the pages on 3142 and forwards the socket and the server's HTTP routes (`packages/server/src/serve.ts`) to the server one port up. `bun run start` and the `bica` binary, which the Mac app runs, are one server that serves the built app too ([running.md](./running.md)). The server doesn't hot-reload: it runs as it started until Bica restarts. Page edits still reload.

## How a prompt travels

1. You send from the composer, and the browser sends a request with a fresh id.
2. The server hands the prompt to the session, which queues it if a run is going.
3. The harness runs the agent in the workspace and saves every turn and tool call to SQLite.
4. Each save produces a small list of changes, which the server forwards to every tab watching that session.

A restart resumes unfinished runs, and a dropped phone reconnects to fresh data. See [realtime-communication.md](./realtime-communication.md).

## Where data lives

Bica's data sits in a data folder: `~/.bica/data` for the Mac app, `bica`, and `bun run start`, and the repo's `.data/` for `bun run dev`. `BICA_DATA_DIR` moves it. The paths below are inside it. The browser keeps small preferences per device, such as the theme, and a cache of what it last showed.

| What | Where |
| --- | --- |
| Sessions, transcripts, queues | `harness.sqlite` |
| Projects | `projects.json` |
| Bots, in sidebar order | `bots.json` |
| Schedules | `schedules.json` |
| Terminals' parents and first commands, by Rex block id ([terminals.md](./terminals.md)) | `terminals.json` |
| Bots' homes, unless one picked another folder: their files and memory | `bots/<id>/` |
| Settings | `settings.json` |
| The install id, and whether the telemetry notice was shown ([telemetry.md](./telemetry.md)) | `telemetry.json` |
| Dreams: the last night and each target's window, the proposals, then each night's digest and dream log per target ([dreams.md](./dreams.md)) | `dreams/state.json`, `dreams/proposals.json`, `dreams/<target>/` |
| Keys and sign-ins | `auth.json`, readable only by you |
| Plan accounts' emails and order | `accounts.json` |
| Plan limits for the meters | `plan-usage.json` |
| Composio's user and session ids | `composio.json` |
| MCP server configuration, cached tool schemas, and OAuth state, readable only by you | `mcp.json`, `mcp-catalog.json`, `mcp-auth.json` |
| Images sent with prompts, by content hash: copies of what `harness.sqlite` holds | `attachments/` |
| Artifacts, one HTML file each ([artifacts.md](./artifacts.md)) | `artifacts/` |
| Skills that ship with Bica, written at each start | `bundled-skills/` |
| Worktrees, branches, files | git and the disk |

`packages/server/src/storage.ts` is the one way to these files: it knows where `.data` is, keeps keys private, saves through a temporary file so a crash never leaves half a file, and refuses to overwrite a file it can't read. In `harness.sqlite`, each session has Pi Durable's documents (`pi.agent`, `pi.live`, `pi.inbox`, and more) and Bica's own, `bica.session`, with its title, project, archive, and what the features around it keep. Code reads and changes it through `sessionMeta` and `editSession` in `packages/server/src/sessions/store.ts`.

Settings are the same on every device, and the server sends them as their own topic. Preferences of one device, like the theme, stay in its browser.

Your own files for Bica live in `~/.bica/`: an `AGENTS.md` and skills for every session ([system-prompt.md](./system-prompt.md)), and the chat folders ([projects.md](./projects.md#chats)).

## Safety

There is no login. Bica is reached on localhost or over Tailscale, and that network is the security boundary. The socket refuses other websites, by its `Origin` and its `Host`, and every file or git request must stay inside its workspace. See [running.md](./running.md).
