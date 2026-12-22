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
- A run is the agent working on a prompt until it replies. It is made of turns: one model response and its tool calls each.
- A terminal is a shell in a workspace, shared by you and the agents. Rex, a separate terminal multiplexer, runs it. See [terminals.md](./terminals.md).
- The harness is Pi Durable's engine inside the server. It runs every session and saves each turn before anyone sees it.

## Packages

Every package lives in `packages/` with its own `package.json`. Three make up Bica, so each side runs and type-checks on its own:

- `client`: the Solid app, built by Vite, run in the browser. Its types have the DOM and no Bun or Node. `vite.config.ts` runs in Node, so `tsconfig.node.json` checks it apart.
- `server`: plain Bun, with the socket, the agents, git, and the connection to Rex. Its types have Bun and no DOM. It uses Bun's own APIs first, and `node:fs` and `node:path` where Bun has nothing better. Git runs only through `git/commands.ts`, one typed function per git command; lint fails on raw git elsewhere.
- `shared`: the code both run, imported as `@bica/shared/...`: the message types, the agents' names, what a status means, and the transcript projection.

A package sees only the dependencies it lists, so the client can't import the server. Shared dependencies take their version from the root catalog ([dependencies.md](./dependencies.md)).

The other packages:

- `native`: the Mac and iPhone apps, a Tauri shell that loads the client from a server ([native.md](native.md)).
- `site`: the website.
- `ui`: the component library, BoardUI's look on UI SDK's behavior. It imports nothing from Bica ([packages/ui/AGENTS.md](../packages/ui/AGENTS.md)).
- `ui-lab`: judges `ui` with stories, a playground, BoardUI's React components to compare against, and browser tests. React stays in the lab alone ([packages/ui-lab/AGENTS.md](../packages/ui-lab/AGENTS.md)).

## Feature folders

Code in the client and the server is grouped by feature, with the same folder name on both sides, such as `packages/client/src/terminals` and `packages/server/src/terminals`. A feature gets a folder on a side once it has two files there. A single file joins the feature it builds on, such as housekeeping in `packages/server/src/sessions`.

- `sessions/`: the transcript, the composer, prompts and the queue, run ends, forks, archive, and housekeeping ([sessions.md](./sessions.md)). Every feature builds on it, and it knows none of them.
- `orchestration/`: the session tools, parents and child sessions, Detach, watching, and the notes when a run ends ([orchestration.md](./orchestration.md)).
- `agents/` (server): Coding, the shared prompt sections, the registry of every agent, and `extensions.ts`, which installs the extensions into Pi Durable's registry at startup ([agents.md](./agents.md), [system-prompt.md](./system-prompt.md)). `tools/` holds the general tools, and `harness.ts` opens Pi Durable ([tools.md](./tools.md)).
- `models/`: models, keys, sign-ins, and plan accounts ([models.md](./models.md)). What Bica knows about particular providers sits in `known-providers.ts`.
- `projects/`: projects, worktrees, chats, and pull requests ([projects.md](./projects.md)). `workspace.ts` checks a workspace ref before file or git code touches its folder.
- `files/` and `git/`: file and diff views, the file list, status, staging, and commits ([files.md](./files.md), [git.md](./git.md)). Git's diffs read files through `files/files.ts`, so what counts as text, media, or too large is decided once. `pins/` keeps the sidebar's pins.
- `markdown/` (client): rendered Markdown for replies, notes, and file previews ([sessions.md](./sessions.md#the-transcript)).
- `connectors/`: connected apps through Composio, and approvals ([connectors.md](./connectors.md)).
- `mcp/`: native MCP servers, their configuration and OAuth, and Settings ([mcp.md](./mcp.md)). MCP tools join the existing code mode extension.
- `artifacts/`: the report pages agents build, with the kit, themes, and skill on the server, and the viewer in the client ([artifacts.md](./artifacts.md)). The kit runs in the artifact's page, so it is plain JavaScript served as text.
- `requests/` (client): the frame of request cards; the server answers them from `sessions/requests.ts` ([requests.md](./requests.md)).
- `bots/`: bots, their store, the Bot agent, the Watching strip, and sidebar rows ([bots.md](./bots.md)). `projects/` lists each bot's workspace from the store.
- `dreams/`: the nightly dreams, the Dream agent, the digest, the proposals, and the Dreams page ([dreams.md](./dreams.md)).
- `terminals/`, `voice/`, `schedules/`, `context-usage/`, `telemetry/`: one feature each, with its doc.

Rules for placing code:

- A file goes to the feature that owns it, not the one that uses it first.
- Features import each other directly by relative path, with no `index.ts`. Lint fails on import cycles.
- Pieces every feature touches stay in one place each: `packages/shared/src/protocol.ts`, the table of calls in `packages/server/src/socket.ts`, the sidebar in `packages/client/src/app/sidebar/`, and ⌘K in `packages/client/src/app/palette/`.
- In a client feature folder, components are `PascalCase.tsx` and stores and helpers `kebab-case.ts`. The file named after the feature, such as `sessions/sessions.ts`, holds its state and requests.
- Only `routes/` and `App.tsx` import `app/`.
- On the server, `sessions/` imports no feature, so a change to one can't break sending a prompt. It uses only general parts: the harness, storage, models, telemetry, and the function that saves a form's secret. Lint holds the list.
- A feature that has a part in what sessions do hands them a function when Bica starts. `serve.ts` says what follows a run's end and an archive, such as closing the terminals a session led. `agents/extensions.ts` installs the tools and gives the text that prompts keep as copies until a compaction, such as the connected apps.

Some folders aren't features. In the client, `app/` is the frame around pages, `ui/` what the component library can't hold because it keeps app state, `socket/` the browser end of the socket, `fixtures/` the test data, and `routes/` one file per URL. On the server, `serve.ts` is the HTTP server and starts the background work, `socket.ts` routes each call to its feature, `create-session.ts` starts a session from a project, a worktree, and an agent, and `testing/` starts a real Bica for the tests.

In development, `bun run dev` runs Vite on 3142, which forwards the socket and HTTP routes to the server one port up. `bun run start` and the `bica` binary are one server that also serves the built app ([running.md](./running.md)). The server doesn't hot-reload: it runs as it started until Bica restarts.

## How a prompt travels

1. You send from the composer, and the browser sends a request with a fresh id.
2. The server hands it to the session through `send` in `sessions/prompts.ts`, the one way in for notes, messages, and answers too. The sender is stored with it, and it queues if a run is going.
3. The harness runs the agent in the workspace and saves every turn and tool call to SQLite.
4. Each save produces a small list of changes, which the server forwards to every tab watching that session.
5. When the run ends, `sessions/runs.ts` tells whoever listens. `serve.ts` lists what happens then, in order: a scheduled run with nothing new is archived, its parent and watchers get a note, and a session told to archive goes.

A restart resumes unfinished runs, and a dropped phone reconnects to fresh data. See [realtime-communication.md](./realtime-communication.md).

## Where data lives

Bica's data sits in a data folder: `~/.bica/data` for the Mac app, `bica`, and `bun run start`, and the repo's `.data/` for `bun run dev`. `BICA_DATA_DIR` moves it. The paths below are inside it.

| What | Where |
| --- | --- |
| Sessions, transcripts, queues | `harness.sqlite` |
| Projects | `projects.json` |
| Bots, in sidebar order | `bots.json` |
| Schedules | `schedules.json` |
| Terminals' parents and first commands ([terminals.md](./terminals.md)) | `terminals.json` |
| Bots' homes, unless one picked another folder | `bots/<id>/` |
| Settings | `settings.json` |
| Install id and telemetry notice ([telemetry.md](./telemetry.md)) | `telemetry.json` |
| Dreams: state, proposals, digests, and logs ([dreams.md](./dreams.md)) | `dreams/` |
| Keys and sign-ins, readable only by you | `auth.json` |
| Plan accounts' emails and order | `accounts.json` |
| Plan limits for the meters | `plan-usage.json` |
| Composio's user and session ids | `composio.json` |
| MCP configuration, tool schemas, and OAuth, readable only by you | `mcp.json`, `mcp-catalog.json`, `mcp-auth.json` |
| Images sent with prompts, copies of what `harness.sqlite` holds | `attachments/` |
| Artifacts ([artifacts.md](./artifacts.md)) | `artifacts/` |
| Skills that ship with Bica, written at each start | `bundled-skills/` |
| Worktrees, branches, files | git and the disk |

- `packages/server/src/storage.ts` is the one way to these files. It saves through a temporary file, so a crash never leaves half a file, and refuses to overwrite a file it can't read.
- In `harness.sqlite`, each session has Pi Durable's documents and Bica's own, `bica.session`, with its title, project, and archive. Code reaches it through `packages/server/src/sessions/store.ts`.
- Settings are the same on every device. The browser keeps per-device preferences, such as the theme, and a cache of what it last showed.
- Your own files live in `~/.bica/`: an `AGENTS.md` and skills for every session ([system-prompt.md](./system-prompt.md)), and the chat folders ([projects.md](./projects.md#chats)).

## Safety

There is no login. Bica is reached on localhost or over Tailscale, and that network is the security boundary. The socket refuses other websites by `Origin` and `Host`, and every file or git request must stay inside its workspace. See [running.md](./running.md).
