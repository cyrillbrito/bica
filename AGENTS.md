# Bica

Bica is the app where a developer works with all their coding agents, built on Pi Durable. It runs on the dev machine as a Mac app, and works from the iPhone app or any browser. The name is a Lisbon espresso, and it is Bica everywhere: the UI, the code, the binary, env vars, and the domain, `bica.sh`.

## Mindset

Bica is a complete development tool for one developer, built first for its author's daily work. The repo is public, so everything in it is also written for a stranger who reads, runs, or forks it.

- It covers building a feature with agents from start to finish: sessions, a worktree per feature, full-size review, git, and files. If a daily task forces a switch to another app, that gap is worth closing. Heavy editing is the exception and opens your editor.
- It is remote first. The server runs on the dev machine, and you can watch, steer, and join many sessions from anywhere without losing anything.
- It is fast and polished. Interactions feel instant, output streams, and nothing jumps.
- It has no plugin system and no native UI. Features are plain code in their own folders, and the Mac and iPhone apps are thin shells around the web app.

[Pi Roam](https://pi.dev/roam) is Bica's biggest inspiration. It is the Pi team's own app for Pi Durable agents, so it solves many of the same problems on the same base. Before designing a feature or changing how parts fit together, look at how [its source](https://github.com/earendil-works/pi/tree/main/apps/roam) does it. Take its discipline: features stay apart, and the core never names one. Leave what serves many users or other people's code, such as plugins, roles, and live reload.

Borrow the rest too, from other apps, Pi packages, studies, and posts. Look at several, take the part that gives the most for the least complexity, and link them as sources at the end of the feature's doc. Benchmarks often flatter their own tool, so read the numbers as a direction, not proof.

## Stack

- Bun runs the server, installs packages, type-checks, lints, formats, and runs the tests. Server code, scripts, and tests use Bun's own APIs before Node's or a package.
- The client is Solid 2, rendered only in the browser, built by Vite and styled with Tailwind v4. Its shared components come from `packages/ui`.
- Pi Durable runs the agent and stores it in SQLite, with `pi-ai` for models. Bica is its own agent and never runs the Pi coding agent's code.
- Pierre draws diffs and file trees, through its plain JavaScript entries, not the React ones. [Rex](https://www.superlogical.com/rex) runs the terminals.

The packages are `client`, `server`, `shared` (the code both run), `ui` (components), `ui-lab` (their stories and visual tests), `bombadil` (random testing of the whole app), `native` (the Mac and iPhone apps), and `site` (bica.sh). [architecture.md](docs/architecture.md) explains how they fit together. `ui`, `ui-lab`, and `bombadil` have their own `AGENTS.md`: read it before working there.

## Commands

Run these from the root. A package's own scripts run with `bun run --cwd packages/<name> <script>`.

- `bun run checks` runs types, lint, the format check, and the tests. Run it before every commit, and fix what fails.
- `bun fmt` formats, and `bun test <path>` runs one test file.
- `bun run test:ui` runs the browser tests of `ui` and `ui-lab`, which `checks` leaves out. Run it after changing either.
- `bun run test:bombadil` clicks at random through the whole app, in a container, and checks its promises. Run it after a large change to the client.
- `bun run dev` starts Vite on port 3142 and the server on 3143. [running.md](docs/running.md) has the other ways to run Bica, and [native.md](docs/native.md), [website.md](docs/website.md), and [releasing.md](docs/releasing.md) the commands for those parts.

## Running servers and real data

- Your own session may live in the server on 3141, or in the dev server on 3142 and 3143. Never stop or restart a server you didn't start.
- For your own, run `BICA_PORT=3199 BICA_DATA_DIR=/tmp/bica-test bun run dev`, which also takes the port above. Always give it its own `BICA_DATA_DIR`: two servers on one data folder would corrupt it, so the second refuses to start.
- The dev server doesn't reload. Refresh the page to see client changes. Server changes need a restart, so test them on your own.
- The data in a running Bica is real. Don't create, send to, or delete sessions there, and don't commit from it, unless that is what you are testing.
- After a UI change, look at it in a browser, as [UI.md](docs/UI.md#checking-the-ui) describes.

## Rules

- Commit only when the user asks, and only your own files, since other sessions may share the worktree. Messages follow Conventional Commits, such as `feat: drag sessions between projects`.
- Simplicity first. If a change adds complexity, look for a smaller one.
- Keep each feature's code in its own folder. Give a pattern a shared shape once three features repeat it, not before.
- Before adding something the repo already has more of, such as a skill, a package, or a config file, see how the existing ones were added and match them. Check what a tool's defaults left in the diff.
- Name things as [GLOSSARY.md](docs/GLOSSARY.md) does, in code, docs, and the UI. Some stored fields, socket names, and extension names keep older words so that saved data still reads.
- Keep one machine's setup out of the repo: no personal paths, machine or tailnet names, accounts, or tools only the author uses. Use placeholders such as `<machine>`, and made-up names in test data. Prompts call the user "they".
- Write docs, comments, and commit messages as [writing.md](docs/writing.md) describes. When a change alters what a feature does or how the parts fit, update its doc with the `documentation` skill, and its page on the site.
- Answer questions in the reply. Write a plan or an exploration only when the user asks for one.
- [TODO.md](TODO.md) is the one list of work to do. Add new work there, and delete an item once it's done.

## Solid 2

Solid is not React. Components run once and never re-render, and updates flow through signals to exactly the parts that read them. Read `packages/client/node_modules/solid-js/CHEATSHEET.md` before writing Solid code. It matches the installed version and corrects habits from Solid 1 and React.

## Library docs

Pi Durable, Solid 2, and Pierre are new and change often. Read the installed copy first, since the web may describe another version.

- Bun: https://bun.com/llms.txt.
- Pi Durable: `packages/server/node_modules/@earendil-works/pi-durable/README.md` and `CHANGELOG.md`, and the READMEs of `pi-ai` and `chord` beside it. For ideas on a tool, a prompt, or a session feature, look at the [Pi packages](https://github.com/earendil-works/pi/tree/main/packages), mostly `coding-agent`.
- Solid 2: https://v2.solidjs.com/llms.txt. For a dev warning code such as `STRICT_READ_UNTRACKED`, read `packages/client/node_modules/solid-js/skills/reactivity-diagnostics/SKILL.md`.
- Pierre: https://diffs.com/llms.txt and https://trees.software/llms.txt.
- Markdown: the skills in `packages/client/node_modules/@tanstack/markdown/skills/`, except the React ones.
- Vite: https://vite.dev/guide/, and `packages/client/node_modules/@solidjs/vite-plugin/README.md` for start mode.

## Docs

Read the doc for an area before changing it. Add new docs to this list.

- [architecture.md](docs/architecture.md): the packages, the folders and where code goes, how a prompt travels, where data lives.
- [GLOSSARY.md](docs/GLOSSARY.md): the name for each concept, and the words to avoid.
- [UI.md](docs/UI.md): design rules, tokens, motion, and checking a change. Read before any UI work.

What agents do:

- [sessions.md](docs/sessions.md): the composer, steering and queueing, the transcript, status, forks, archiving.
- [agents.md](docs/agents.md): the Coding and Bot agents, the system prompt, project instructions, and skills.
- [tools.md](docs/tools.md): the agent's tools and code mode.
- [requests.md](docs/requests.md): forms, approvals, and secrets, the cards a session waits on you with.
- [orchestration.md](docs/orchestration.md): parents and child sessions, notes, watching, and the session tools.
- [bots.md](docs/bots.md): long-lived agents, their memory, and housekeeping.
- [schedules.md](docs/schedules.md): prompts that fire later, once or on a repeat.
- [context-usage.md](docs/context-usage.md): the context chip, the prompt cache, compaction, pruning.
- [voice.md](docs/voice.md): voice calls and dictation.
- [connectors.md](docs/connectors.md): apps connected through Composio.
- [mcp.md](docs/mcp.md): MCP servers.
- [artifacts.md](docs/artifacts.md): the HTML reports agents build.

Around the agents:

- [layout.md](docs/layout.md): the sidebar, side panel, Settings, ⌘K, and shortcuts.
- [projects.md](docs/projects.md): projects, worktrees, chats, pull requests.
- [files.md](docs/files.md): file and diff views, and links to files.
- [git.md](docs/git.md): the Changes tab and commit messages.
- [terminals.md](docs/terminals.md): shells in Rex, shared by you and the agents.
- [models.md](docs/models.md): providers, plan accounts, and picking models.
- [setup.md](docs/setup.md): the first steps a new user takes.

Running and building Bica:

- [realtime-communication.md](docs/realtime-communication.md): the socket, topics, and caching.
- [running.md](docs/running.md): ways to run it, the `bica` binary, remote access.
- [native.md](docs/native.md): the Mac and iPhone apps.
- [releasing.md](docs/releasing.md): the release workflow, updates, and its secrets.
- [telemetry.md](docs/telemetry.md): what is sent to PostHog, and what never is. Read before adding an event.
- [website.md](docs/website.md): the home page and the user docs.
- [testing.md](docs/testing.md): the kinds of tests, where each goes, and how to write one.
- [dependencies.md](docs/dependencies.md): adding, pinning, and updating packages, skills, and Bun.
- [writing.md](docs/writing.md): docs, comments, and commit messages.

`docs/explorations/` holds research on what isn't built: [bot memory](docs/explorations/agent-memory.md), [a token for the socket](docs/explorations/self-hosted-auth.md), and [the path from idea to merged pull request](docs/explorations/work-lifecycle.md). `docs/inspiration/` holds screenshots of other agent UIs, as ideas and not specs.
