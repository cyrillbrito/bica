# Architecture

Bica is a Bun server on the dev machine and a web app that talks to it over one WebSocket. The server owns the agents, the data, the disk, and git. The browser only shows what the server sends.

```
 Browser (laptop, phone)                     Server (dev machine, one process)
┌───────────────────────────┐              ┌──────────────────────────────────────┐
│ Solid app                 │              │ Pi Durable harness                   │
│  sessions · transcript    │   one        │  sessions, runs, tools, queue        │
│  files · git · terminals  │◀─WebSocket──▶│  → harness.sqlite                    │
│  settings                 │   per tab    │ Projects, settings, keys             │
│                           │              │  → small JSON files                  │
│ no disk access            │              │ Git, files, and terminals via Rex    │
└───────────────────────────┘              └──────────────────────────────────────┘
```

## The ideas to know first

- A project is a folder on the dev machine, usually a git repo. A workspace is the exact folder work happens in: the project's main folder or one of its worktrees ([projects.md](./projects.md)).
- A session is one conversation with an agent, in one workspace ([sessions.md](./sessions.md)).
- An agent is what a session runs as: its prompt, model, and tools ([agents.md](./agents.md)).
- A run is the agent working on a prompt until it replies. It is made of turns: one model response each, with its tool calls.
- The harness is Pi Durable's engine inside the server. It runs every session, and saves each step before anyone sees it.

[GLOSSARY.md](./GLOSSARY.md) has the rest of the names.

## Packages

Three packages in `packages/` make up Bica:

- `client` is the Solid app that runs in the browser.
- `server` is plain Bun, with the socket, the agents, git, and the connection to Rex.
- `shared` is the code both run, imported as `@bica/shared/...`: the message types, what a status means, and how a conversation is slimmed down for the browser.

A package sees only the dependencies it lists, so the client can't import the server. Five more stand around them: `ui` is the component library and knows nothing of Bica, `ui-lab` tests it against the design it follows, `bombadil` clicks at random through the whole app to find bugs, `native` is the Mac and iPhone apps ([native.md](./native.md)), and `site` is the website ([website.md](./website.md)).

## Where code goes

Code is grouped by feature, with the same folder name in the client and the server, such as `terminals/` in both. The folder names match the docs.

`sessions/` is the core. Every feature builds on it, and it knows none of them, so a change to a feature can't break sending a prompt. A feature that has a part in what sessions do hands them a function when Bica starts. For example, `serve.ts` lists what follows the end of a run and an archive, and `agents/extensions.ts` installs the tools.

- A file goes to the feature that owns it, not the one that uses it first. A feature gets a folder once it has two files on that side.
- Features import each other directly by relative path, with no `index.ts` and no cycles.
- Git runs only through `packages/server/src/git/commands.ts`.
- Only `routes/` and `App.tsx` import the client's `app/`.
- In the client, components are `PascalCase.tsx`, and stores and helpers `kebab-case.ts`.

Lint enforces what it can of these.

A few folders aren't features. In the client, `app/` is the frame around the pages, with the sidebar and ⌘K, `routes/` has one file per URL, `ui/` holds shared pieces that keep app state, and `fixtures/` is the test data. On the server, `serve.ts` starts everything, `socket.ts` routes each call to its feature, and `create-session.ts` starts a session from a project, a workspace, and an agent.

## How a prompt travels

1. You send from the composer, and the browser sends a request with a fresh id, so a resend can't act twice.
2. The server hands it to the session. There is one way in, `send` in `packages/server/src/sessions/prompts.ts`, for prompts, notes from Bica, messages from other sessions, and answers alike. If a run is going, it joins that run or waits for the next.
3. The harness runs the agent in the workspace, and saves every step to SQLite.
4. Each save produces a small list of changes, which goes to every tab watching that session ([realtime-communication.md](./realtime-communication.md)).
5. When the run ends, Bica tells the features that listen, such as [orchestration](./orchestration.md), which sends a note to the session's parent.

A restart resumes unfinished runs, and a phone that lost its connection reconnects to fresh data.

## Where data lives

Bica's data sits in one data folder: `~/.bica/data`, or the repo's `.data/` for `bun run dev`. `BICA_DATA_DIR` moves it.

| What | Where |
| --- | --- |
| Sessions, transcripts, queues | `harness.sqlite` |
| Projects, pins, bots, schedules, settings | a JSON file each, such as `projects.json` |
| Provider keys and sign-ins, MCP servers, secrets from forms | `auth.json`, `mcp.json`, `mcp-auth.json`, `secrets.json`, readable only by you |
| Bots' homes, unless one picked another folder | `bots/<id>/` |
| Images sent with prompts | `attachments/` |
| Artifacts | `artifacts/` |
| Worktrees, branches, files | git and the disk, never copied into Bica |

`packages/server/src/storage.ts` is the one way to the JSON files. It never leaves a half-written file, and refuses to overwrite one it can't read.

Settings are the same on every device. The browser keeps only its own preferences, such as the theme, and a cache of what it last showed. Your own files live next to the data, in `~/.bica/`: an `AGENTS.md` and skills for every session, and the folders of chats.

## Safety

There is no login. Bica is reached on localhost or over Tailscale, and that network is the lock. The socket refuses other websites, and every file or git request must stay inside its workspace. See [running.md](./running.md#remote-access).
