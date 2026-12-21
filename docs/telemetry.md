# Telemetry

Telemetry is the usage data, Bica's own errors, and opt-in screen recordings that Bica sends to PostHog, so its author sees which features get used, what breaks, and where agents flail. The app, the server, and the website ([website.md](./website.md#analytics)) share one PostHog project. Off means nothing leaves the machine: no events, errors, replays, or PostHog script. The user doc is the site's [Telemetry page](../packages/site/src/content/docs/docs/reference/telemetry.mdx); keep the two in step.

## On and off

Telemetry needs a PostHog project key. The key is public by design but stays out of the code, so forks and other people's builds never report to the author's project.

- `bun run dev` and `bun run start` read `BICA_POSTHOG_KEY` and `BICA_POSTHOG_HOST` from the environment or `packages/server/.env`. Without the key they print one line saying telemetry is off.
- `bun run build:bica` builds both into the binary ([running.md](./running.md#the-bica-binary)). Releases set them from repo variables ([releasing.md](./releasing.md#telemetry)), so a fork's releases send nothing.
- The `BICA_` prefix keeps a `POSTHOG_KEY` meant for the user's own app from being picked up.
- The test server runs with telemetry off, unless a test turns it on against a fake PostHog.

`DO_NOT_TRACK=1` ([the cross-tool convention](https://consoledonottrack.com)) or `BICA_TELEMETRY=0` on the server turns everything off, whatever Settings says, and Settings shows why.

Settings → General → Telemetry has two switches. Usage data and errors starts on. Screen recordings starts off and needs the first. While telemetry is on, the app shows a notice once per data folder, as a toast that opens those settings. Until it's seen, `bica` also prints it on each start.

## Identity

Each data folder gets a random install id in `telemetry.json`, the PostHog person for both server and browser events. Session and run ids are hashed with the install id, so they can be counted and grouped but not matched to anything on the machine. Every event carries the release: the commit the code came from, with `-dirty` for uncommitted changes.

## The relay

The browser never talks to PostHog directly. It sends to `/relay` on Bica's own origin, and the server forwards only the method, query, body, and content headers, with no cookies and no client address. Ad blockers leave it alone. While telemetry is off the relay answers 404, and the browser learns the current state from a topic it never caches, so an old copy can't start sending.

## The browser app

The app loads posthog-js, bundled, only while telemetry is on. The moment telemetry turns off, it stops and drops what it still holds. It keeps its state in `localStorage`, with no cookies.

It sends page views as route patterns such as `/s/:id`, clicks with all text and attributes masked, web vitals, uncaught errors, and the UI events in [events.ts](../packages/client/src/telemetry/events.ts). Every property is scrubbed before it leaves: addresses become route patterns, titles and element texts go, and other text goes through the error rules below.

### Replays

Replays record the page with rrweb, with these settings, which win over the PostHog project's:

- Every text shows as asterisks, and every input is masked.
- Attributes that can hold a name, a path, or a title show as `*`. Classes, styles, and roles stay, so the layout holds.
- Images, video, canvases, and frames show as empty boxes, terminals included.
- No console logs or network requests are recorded, and the address and host are removed.

A replay still shows each masked text's length and where the pointer goes, so a title's shape can show through. That is why replays are opt-in.

## What is never sent

- Prompt, reply, thinking, or note text; tool arguments or output; terminal content.
- File paths or names; project, worktree, folder, or branch names; session, bot, schedule, or artifact titles; commit messages, PR titles, dream proposals.
- The Bica URL's host, page titles, and URLs with ids or paths in them.
- Account names, emails, keys, environment values, skill names, custom instructions, MCP server names and their tools' names.
- Raw error messages from tools, git, providers, Composio, MCP servers, or the shell.

What may be sent: names from Bica's own code (agent ids, Bica's tool names, page kinds, command ids, side panel tabs, setting names), the model provider, model id, and effort, Composio's public toolkit slugs such as `gmail`, counts, durations, tokens, costs, booleans, coarse buckets, and hashed ids. A name that could be the user's goes as a placeholder: an MCP tool as `mcp`, an unknown tool as `other`, and a model outside pi-ai's list as `custom`.

## Errors

Only Bica's own bugs go to error tracking: uncaught exceptions and rejections, the harness's reports, and socket requests or topics that fail with a TypeError, ReferenceError, or RangeError. Expected failures stay home: system errors such as a missing file, errors Bica throws on purpose, denied permissions, and cancelled requests. `tool_use` counts tool failures.

The server and browser scrub errors with the same rules ([telemetry.ts](../packages/shared/src/telemetry.ts)):

- File paths, tailnet hosts, emails, and keys are replaced, and long text is cut.
- Only Bica's own stack frames keep a path, made relative. The source lines around each frame are dropped.

A crash still ends the server with code 1, after a short wait to send it.

The binary embeds its source maps, so its stacks arrive resolved. The client's maps upload with [hog](https://posthog.com/docs/cli) when `bun run build` has a key and hog can sign in, and are then deleted, since the server serves everything in `dist/client`. Locally hog takes `HOG_HOST`, `HOG_PROJECT_ID`, and `HOG_PERSONAL_API_KEY`; releases sign in with OIDC ([releasing.md](./releasing.md#telemetry)).

## Events

The server's [events.ts](../packages/server/src/telemetry/events.ts) and the browser's hold every event and its properties. Each answers one question:

| Event | The question it answers |
| --- | --- |
| `server_start` | How many installs start, and how many are new? |
| `server_heartbeat` | Which installs are still in use? |
| `session_create`, `session_archive` | How many sessions start, from where, and get archived? |
| `prompt_send` | Who sends prompts, and do they steer or queue? |
| `run_end` | How do runs go, and what do they cost? |
| `tool_use` | Which tools make agents flail? |
| `$ai_trace`, `$ai_generation`, `$ai_span` | What does each run look like, call by call, in PostHog's AI observability? |
| `worktree_*`, `commit_create`, `terminal_start` | How often do people use worktrees, the Changes tab, and terminals? |
| `voice_call_*`, `bot_*`, `mcp_server_*` | How many people use voice, bots, and MCP servers? |
| `provider_connect`, `connected_app_use` | Which providers and connected apps get used? |
| `palette_open`, `command_run`, `shortcut_use`, `side_panel_tab_open`, `file_open`, `diff_open`, `setting_change`, `dictation_start` | How do people get around the app, from the browser? |
| `schedule_*`, `dream_*` | Do schedules fire on time, and do dreams' proposals get applied? |
| `$exception` | Which of Bica's own bugs do people hit? |

Runs also go to [AI observability](https://posthog.com/docs/ai-observability/basics), shaped as PostHog's [Pi extension](https://posthog.com/docs/ai-observability/installation/pi) sends them: a trace per run, a generation per model call, and a span per tool call. They always go in its privacy mode, with no prompt, output, tool input or output, or error text.

## Sources

- PostHog's guides to [event naming](https://posthog.com/docs/product-analytics/best-practices), [the reverse proxy](https://posthog.com/docs/advanced/proxy), and [source maps with hog](https://posthog.com/docs/error-tracking/upload-source-maps/cli).
- PostHog's agent skills in `.agents/skills`, from [context-mill](https://github.com/PostHog/context-mill). Where their `audit-events` and `audit-session-replay` checks clash with what is never sent, the privacy rules win.
- [Console Do Not Track](https://consoledonottrack.com) for `DO_NOT_TRACK`.
