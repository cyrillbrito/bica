# Bica

Bica is a fast web UI for Pi agents, built on Pi Durable. It runs on the dev machine as a Mac app, and works from the iPhone app or any browser.

The name is Bica, a Lisbon espresso, everywhere: the UI, docs, code, the binary, env vars, the data folder, the GitHub repo, and the package name. The domain is `bica.sh`. There is no second name.

## Mindset

Bica is built first for its author's own daily work: a complete development tool for one developer, not a product for teams. The repo is public, so anyone can read, run, or fork it, and everything in it is written for that stranger too. It should cover everything needed to build features with agents, from start to finish:

- Agent sessions are the core, but not the whole tool.
- Each feature gets its own worktree, so parallel agents never collide.
- Review happens in full-screen diffs, not a cramped side panel.
- Git covers commit, push, pull requests, and removing merged worktrees.
- Files can be opened, searched, and quickly edited.

If a daily dev task forces a switch to another app, that is a gap worth closing. Heavy editing in a full editor is the one accepted exception.

[Pi Roam](https://pi.dev/roam) is Bica's biggest inspiration. It is the Pi team's own web UI for Pi Durable agents, so it solves many of the same problems on the same base. Before designing a feature or changing how parts fit together, look at how [its source](https://github.com/earendil-works/pi/tree/main/apps/roam) does it. Take its discipline: features stay apart, and the core never names one. Leave what serves many users or other people's code, such as plugins, roles, and live reload.

There is no time to prove every idea here, so borrow from people who already built or measured it: other apps, Pi packages, studies, and posts. Look at several sources, take the part that gives the most benefit for the least complexity, and leave the rest. Treat their numbers with care, since anyone can find a benchmark that flatters their tool, but still link them: they show the direction is sound and where the idea came from. A doc for a feature built this way ends with its sources.

## Goals

- Remote first. The server runs on the dev machine, the Mac app can run it, and the iPhone app or any browser reaches it from elsewhere.
- Fast and polished. Interactions feel instant, output streams, and nothing jumps. Design quality counts as a feature.
- Many sessions at once. You can watch them stream, steer or queue prompts while the agent works, and reconnect or join late without losing anything.
- Reviewing the agent's work in full-size files and diffs.

## Out of scope

- The Pi coding agent itself. Bica runs its own agent on Pi Durable. The coding agent's code and extensions are a good source of ideas, since the APIs are close, but Bica never runs them.
- A full IDE. Heavy editing opens your editor.
- A native UI. The Mac and iPhone apps are thin shells that load the web app from a server ([native.md](docs/native.md)); features are built in the web app.
- A plugin system. Features are plain code in their own folders, and agent behavior uses Pi Durable's extensions where that's simple.

## Stack

- Bun 1.4.3 or newer runs the server, installs packages, type-checks, and runs the tests. Vite runs on Node, its tested runtime, and `bun run` falls back to Bun when Node isn't installed.
- Server, scripts, and tests use Bun's own APIs before Node's or a package: `Bun.spawn`, `Bun.sleep`, `Bun.file`, `Bun.serve`, `bun:sqlite`, and so on. The client runs in the browser, so it has none of them.
- Bun workspace packages in `packages/`, with shared versions in the root `package.json`'s catalog, see [dependencies.md](docs/dependencies.md). Three make up Bica: `client` (the Solid app), `server` (plain Bun), and `shared` (the code both run, as `@bica/shared/...`). See [architecture.md](docs/architecture.md#packages).
- `native` is the Mac and iPhone apps: a Tauri 2 shell in Rust that loads the web app from a server, see [native.md](docs/native.md).
- `ui` is the component library, `@bica/ui`: BoardUI's look on UI SDK's behavior, with its theme, Lucide icons, and behavior tests. The app draws every shared component from it; `packages/client/src/ui/` keeps only what holds app state. Read [packages/ui/AGENTS.md](packages/ui/AGENTS.md) before working there. The `boardui` and `ui-sdk` skills are for this package.
- `ui-lab` judges `ui`: its stories, a playground, BoardUI's real React components as twins of them, and Vitest suites for errors and axe, screenshots, and parity with BoardUI. See [packages/ui-lab/AGENTS.md](packages/ui-lab/AGENTS.md).
- `site` is the website at bica.sh: an Astro home page plus the user docs at `/docs` in Starlight, with D2 diagrams through `astro-d2`, deployed to Cloudflare. See [website.md](docs/website.md).
- Solid 2 through `@solidjs/vite-plugin` in client start mode: the app renders only in the browser, with no server-side rendering. This is not SolidStart.
- Pi Durable, with `pi-ai` for models, runs the agent and stores it in SQLite.
- Tailwind v4, with `packages/ui`'s theme as the base and Bica's tokens layered on it in the client's `App.css`, see [docs/UI.md](docs/UI.md).
- Pierre for diffs, file views, and the file tree, through their plain JavaScript entries, not the React ones.
- [Rex](https://www.superlogical.com/rex), a terminal multiplexer, runs every terminal. Bica connects to its server and never starts it. Its API is at `GET /llms.txt` on Rex's socket.
- Oxlint and Oxfmt for linting and formatting.

[docs/architecture.md](docs/architecture.md) explains how the parts fit together.

## Commands

Each package owns its scripts (`dev`, `build`, `test`, `typecheck`), and the root forwards to them: `--cwd <folder>` for one package, `--filter` or `--workspaces` for several. Lint, format, and `checks` cover the whole repo, so they live only at the root.

- `bun run checks` runs every check: types, lint, the format check, and the tests. Run it before every commit, and fix what fails.
- `bun run typecheck` type-checks with `bun check`, Bun's built-in checker, so `typescript` is not a dependency. `bun run lint` lints, and `bun run fmt` formats.
- `bun run test` runs the behavior tests with `bun test`, each file in its own process. `bun test <path>` runs one file. See [docs/testing.md](docs/testing.md) before writing a test.
- `bun run test:ui` runs the component library's browser tests: `packages/ui`'s behavior tests and `packages/ui-lab`'s suites. `checks` leaves them out; run them before committing a change to either package.
- `bun run dev` is the dev server: Vite on port 3142, forwarding the socket to the server on 3143. See Verifying UI below.
- `bun run dev:site`, `bun run build:site`, and `bun run deploy:site` run, build, and deploy the website.
- `bun run dev:native` and `bun run build:native` run and build the Mac app. In `packages/native/`, `bun run doctor` (`-- --ios` for the phone) checks the toolchain, `bun run ios` builds and installs the iPhone app, and `bun run test` runs the Rust tests, which `checks` leaves out. See [native.md](docs/native.md#building).
- `bun run build` and `bun run start` run a built copy, see [docs/running.md](docs/running.md).
- `bun run build:bica` compiles the server into the `bica` binary, `dist/bica/bica`, which the Mac app bundles, see the same doc.
- The `release` workflow, run by hand from GitHub Actions, builds the signed Mac app and the binaries into a draft release, see [releasing.md](docs/releasing.md).
- `bunx skills add <owner/repo> -a codex -y` adds a skill for agents working on this repo. `-a codex` keeps it in `.agents/skills` alone, with no `.claude/` link. The CLI also records it in `skills-lock.json`, so commit both.
- Ports: 3141 for the Mac app's server, `bica`, and `bun run start`, 3142 for Vite in dev, 3143 for the dev server, 3144 for the website, 3145 for the UI lab. `BICA_PORT` moves the dev pair.

## Next

[TODO.md](TODO.md) is the one list of work still to do: what ships before the release, approved work, and ideas. Add new work there, and delete an item once it's done.

## Library docs

Pi Durable, Solid 2, and Pierre are new and change often, and the web may describe a newer version than the one installed. Read the installed copy first.

- Bun: https://bun.com/llms.txt indexes the docs, one Markdown page each. Look there before reaching for a Node API or a package.
- Pi Durable: `packages/server/node_modules/@earendil-works/pi-durable/README.md` and `CHANGELOG.md`, plus the READMEs of `pi-ai` and `chord` next to it. Examples: https://github.com/earendil-works/pi/tree/main/packages/durable.
- Pi packages as inspiration: https://github.com/earendil-works/pi/tree/main/packages. Before building or changing an agent tool, prompt, or session feature, look at how Pi does it, mostly `coding-agent` (its tools in `src/core/tools`, and `examples`), `agent`, and `ai`. Bica never runs that code, but the APIs are close, so borrow the ideas and adapt them to Pi Durable.
- Solid 2: `packages/client/node_modules/solid-js/CHEATSHEET.md` and the skills under SolidJS 2 below. Full docs for agents: https://v2.solidjs.com/llms.txt
- Markdown: the skills in `packages/client/node_modules/@tanstack/markdown/skills/` (the React ones don't apply).
- Pierre: https://diffs.com/llms.txt and https://trees.software/llms.txt.
- Vite: https://vite.dev/guide/ and `packages/client/node_modules/@solidjs/vite-plugin/README.md` for start mode.

## Docs

`docs/` is a short user manual of what exists, one doc per feature, written as [docs/writing.md](docs/writing.md) describes. Read the doc for the area before changing it, and follow its links to related docs. This list is the index: add new docs here.

- [GLOSSARY.md](docs/GLOSSARY.md): one name per concept, and the words to avoid. Read before naming anything, in code, docs, or the UI.
- [architecture.md](docs/architecture.md): concepts, server modules, the folder layout, how a prompt travels, where data lives. Start here for anything that crosses areas, and read its Feature folders before moving code or adding a folder.
- [sessions.md](docs/sessions.md): the transcript, queue, composer, forks, status, archive. Read for transcript or composer work.
- [tools.md](docs/tools.md): the agent's tools, code mode, and `ask`. Read before adding or changing a tool.
- [orchestration.md](docs/orchestration.md): sessions working with other sessions: parents and child sessions, Detach, watching, notes, and the session tools. Read before changing how sessions start, message, or hear of each other.
- [system-prompt.md](docs/system-prompt.md): the system prompt's sections, project instructions, skills, and reply rules. Read before changing what the agent is told.
- [context-usage.md](docs/context-usage.md): the context chip, prompt cache, spend, compaction, pruning.
- [agents.md](docs/agents.md): the Coding, Bot, and Dream agents, what an agent holds, and what Bica does around it. Read before changing what a kind of session gets.
- [schedules.md](docs/schedules.md): reminders and routines, prompts that fire later, once or on a repeat, back into a session or as a new one; the Schedules page. Read before changing them.
- [bots.md](docs/bots.md): the long-lived agents you make, each with a home, a workspace, and one session that gets work done through others; their Watching strip, memory files, and housekeeping. Read before changing bots or long-lived sessions.
- [dreams.md](docs/dreams.md): the nightly dreams over recent sessions, the Dream agent, proposals and the Dreams page, bot memory edits committed in the home, your own dream, the digest, and dream logs. Read before changing dreams or what they read.
- [voice.md](docs/voice.md): voice calls, handoffs, and dictation.
- [projects.md](docs/projects.md): projects, worktrees, chats, pull requests, the sidebar.
- [layout.md](docs/layout.md): the sidebar, the centre, and the side panel on each screen size, and the side panel's tabs. Read before adding a side panel tab.
- [files.md](docs/files.md): the workspace page, file and diff views, file lists.
- [artifacts.md](docs/artifacts.md): the HTML report pages agents build, the kit with its themes and charts, the viewer, and export. Read before changing artifacts, the kit, or the artifacts skill.
- [git.md](docs/git.md): the Changes tab and commit messages.
- [command-palette.md](docs/command-palette.md): ⌘K and every keyboard shortcut. Read before adding a shortcut.
- [terminals.md](docs/terminals.md): shared shells run by Rex, how Bica maps workspaces to Rex sessions, and the agent's terminal tools. Read before changing terminals.
- [requests.md](docs/requests.md): requests, the cards a session waits on you with: forms and approvals, posted or waiting, secrets kept out of the transcript, and how an answer comes back. Read before adding a kind or changing how one is answered.
- [mcp.md](docs/mcp.md): native MCP servers, trust, configuration, and HTTP OAuth. Read before changing MCP settings or tools.
- [connectors.md](docs/connectors.md): connected apps through Composio, their tools in code mode, the apps line in the prompt, and approval cards. Read before changing them.
- [models.md](docs/models.md): providers and sign-ins, more than one plan account, Exa, the default and fast models, and the model picker.
- [telemetry.md](docs/telemetry.md): usage data, errors, and replays sent to PostHog, how they turn off, and what is never sent. Read before adding an event or anything that could send data.
- [realtime-communication.md](docs/realtime-communication.md): the WebSocket protocol, projection, and caching. Read before adding a topic or request.
- [running.md](docs/running.md): the ways to run Bica (the Mac app, the server alone, dev), the `bica` binary, ports, data folders, and Tailscale.
- [native.md](docs/native.md): the Mac and iPhone apps: the server picker, running a server on the Mac, what native code may do, and building them. Read before changing `packages/native/`.
- [releasing.md](docs/releasing.md): the release workflow, what a release holds, the Mac app's updater, the install script, and the secrets. Read before changing how Bica ships.
- [UI.md](docs/UI.md): design rules, tokens, components, test data. Read before any UI work.
- [website.md](docs/website.md): the home page, the user docs at bica.sh, how to write them, and the Cloudflare deploy. Read before changing the site, and update its pages when a feature changes.
- [dependencies.md](docs/dependencies.md): the catalog, when to pin a version, and how to update. Read before adding, removing, or updating a package.
- [testing.md](docs/testing.md): what gets a test, how to write one, and the test server. Read before adding or changing a test.
- [writing.md](docs/writing.md): how to write docs, comments, and commit messages.

`docs/explorations/` holds research and plans for what isn't built. Read the matching one before building in its area, and delete or trim it once the feature's doc takes over. Write one only when the user asks for it, and link it from its item in [TODO.md](TODO.md).

- [fast-loading.md](docs/explorations/fast-loading.md): opening, switching, and reconnecting faster on the phone.
- [artifacts.md](docs/explorations/artifacts.md): live data in artifacts, and clicks inside one that send a prompt.
- [rich-replies.md](docs/explorations/rich-replies.md): cards and forms in the middle of a reply.
- [agent-memory.md](docs/explorations/agent-memory.md): how bots remember: what other bots do, search over past sessions, and a capped core with a fill gauge. Read before changing bot memory.
- [bots.md](docs/explorations/bots.md): what other bot products do that Bica's bots don't yet: waking on events, notifications, and finer limits on connected apps.
- [session-progress.md](docs/explorations/session-progress.md): agent to-do lists, the removed Recap tab, and what could show a session's progress instead.
- [self-hosted-auth.md](docs/explorations/self-hosted-auth.md): a token for the socket, so the network isn't the only lock.
- [themes.md](docs/explorations/themes.md): editor color themes.
- [ui-hierarchy.md](docs/explorations/ui-hierarchy.md): what the side panel next to a session belongs to.
- [voice-and-bots.md](docs/explorations/voice-and-bots.md): what's left from OpenAI's GPT-Live and Codex voice for calls and bots.
- [agent-ui.md](docs/explorations/agent-ui.md): a bot viewer, a canvas of widgets the bot arranges over its voice call, its own work, and its sessions, and json-render for Solid 2.
- [work-lifecycle.md](docs/explorations/work-lifecycle.md): from a first question to a merged pull request.

`docs/inspiration/` holds screenshots of other agent UIs, as ideas, not specs.

## Rules

- Write docs, comments, and commit messages as [docs/writing.md](docs/writing.md) describes. Comments are rare and say why, never what.
- Commit only when the user asks, and only your own files: other sessions share the worktree. Messages follow Conventional Commits, such as `chore: add the improve skill`. Check `git log` and match it, and run `bun run checks` first.
- Before adding something the repo already has more of, such as a skill, a package, or a config file, look at how the existing ones were added and match them. A tool's defaults are not the repo's conventions: check the diff it leaves for files and changes the others don't have.
- Use the terms in [docs/GLOSSARY.md](docs/GLOSSARY.md) for names, comments, docs, and UI labels. Stored fields, socket names, and Durable extension names keep older words so stored data still reads; their comments say so. Add a term there when a new concept appears.
- Read [docs/UI.md](docs/UI.md) before any UI work.
- Update this file and `docs/` with the `documentation` skill when a change alters what a feature does, what the user sees, or how the parts fit, and add a doc when a new area appears. A speedup, a fix, or a refactor usually changes no doc: the code and, where it would mislead, a comment hold it. Facts already in a doc that go stale still get fixed.
- The repo is public. Keep one machine's setup out of code, docs, comments, prompts, and test data: no personal paths, machine or tailnet names, accounts, or tools only the author uses. Use placeholders such as `<machine>`, and made-up names in fixtures. Prompts call the user "they".
- Simplicity first. If a change adds complexity, look for a smaller one.
- Keep each feature's code in its own folder, not spread across the app. Give a pattern a shared shape once three features repeat it, not before.
- Answer questions in the reply. Don't write a plan or an exploration doc unless the user asks for one.

## Verifying UI

After UI changes, check them in a real browser with [`agent-browser`](https://github.com/vercel-labs/agent-browser), a browser CLI for agents. Its skill explains how to use it. These are the facts for this repo:

- The dev server (`bun run dev`: Vite on 3142, the server on 3143) is often not running; check with `lsof -iTCP:3142 -sTCP:LISTEN`. When it runs, it may host the Bica session you are running in: don't restart or stop it. It has no live updates (`server.ws: false`), so reload the page to see page edits, but server code (`packages/server/src`) runs as it started until Bica restarts: test server changes on your own dev server on another port, such as `BICA_PORT=3199 BICA_DATA_DIR=/tmp/bica-test bun run dev`, which puts its server on 3200. Always give it its own `BICA_DATA_DIR`: the server refuses to start on a data folder another one uses. Another dev server may run on a different port; inspect running terminals before starting one.
- Open `http://localhost:3142`, then check `errors` and `console` for Solid warnings and socket errors.
- For a change to a building block in `packages/client/src/ui/`, check the pages that use it, in light and dark.
- For the phone layout, run `set viewport 390 844` and check again.
- For worst-case data, open the page with `?data=worst`. See Test data in `docs/UI.md`.
- The data is real. Don't create, send to, or delete sessions, and don't commit, unless that is what you are testing.

## SolidJS 2

This project uses SolidJS 2. Solid is not React. Components run once and never re-render. Updates flow through signals to exactly the parts that read them, and effects and memos follow Solid's own rules. Don't bring React patterns over.

Read `packages/client/node_modules/solid-js/CHEATSHEET.md` before writing Solid code. It matches the installed version, and it ends with the corrections for habits from Solid 1 and React.

### Skills that ship with the installed packages

Read these when you need them. They match the installed versions.

- `packages/client/node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md` maps every dev-mode warning code, such as `REACTIVE_WRITE_IN_OWNED_SCOPE` or `STRICT_READ_UNTRACKED`, to its fix. Read it whenever one of those codes shows up in test output or the browser console.
- `packages/client/node_modules/@solidjs/diagnostics/skills/agent-loops/SKILL.md` explains how to record which parts re-ran and why, find wasted work, and set limits on it, in tests and on live pages.

### Debugging updates

When something doesn't update, updates too often, or is slow, record what happened instead of guessing, as Debugging Solid updates in [docs/UI.md](docs/UI.md) describes. Give signals, memos, and effects a name with the `{ name: "..." }` option, because the reports identify them by name.
