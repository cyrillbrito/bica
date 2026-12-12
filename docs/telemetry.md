# Telemetry

Telemetry is the usage data, Bica's own errors, and opt-in screen recordings that Bica sends to PostHog, so its author sees which features get used, what breaks, and where agents flail. The app, the server, and the website ([website.md](./website.md#analytics)) share one PostHog project. Off means nothing leaves the machine: no events, no errors, no replays, and no PostHog script. The user doc is the site's [Telemetry page](../packages/site/src/content/docs/docs/reference/telemetry.mdx); keep the two in step.

## On and off

Telemetry needs a PostHog project key. The key is public by design, but it stays out of the code, so forks and other people's builds never report to the author's project.

- `bun run dev` and `bun run start` read `BICA_POSTHOG_KEY` and `BICA_POSTHOG_HOST` from the environment or `packages/server/.env`, where Bun looks since both run in that package. Without the key they print one line saying telemetry is off.
- `bun run build:bica` builds both into the binary, which never reads them where it runs ([running.md](./running.md#the-bica-binary)). Releases set them from repo variables ([releasing.md](./releasing.md#telemetry)), so a fork's releases send nothing.
- The names keep the `BICA_` prefix because a plain `POSTHOG_KEY` in the server's environment could belong to the user's own app.
- The test server runs with it off, unless a test turns it on against a fake PostHog.

`DO_NOT_TRACK=1` ([the cross-tool convention](https://consoledonottrack.com)) or `BICA_TELEMETRY=0` on the server turns everything off, whatever Settings says, and Settings shows why. Settings → General → Telemetry has two switches: Usage data and errors starts on, and Screen recordings starts off and needs the first. While telemetry is on, the app shows a notice once per data folder, as a toast that opens Settings → General → Telemetry, and the server then marks it seen in `telemetry.json`. Until then, `bica` also prints it in its terminal on each start; the Mac app's server has no terminal, so the app's notice is the one that counts.

## Identity

Each data folder gets a random install id, kept in `telemetry.json`, and it is the PostHog person for both the server's events and the browser's. Session and run ids go hashed with the install id (`track` hashes a raw `session` itself), so they can be counted and grouped but not matched to anything on the machine. Every event carries the release: the commit the code came from, with `-dirty` for uncommitted changes.

## The relay

The browser never talks to PostHog. posthog-js sends to `/relay` on Bica's own origin, and the server forwards it to the ingest host with only the method, query, body, and content headers, with no cookies and no client address. Ad blockers leave it alone, and while telemetry is off the relay answers 404. It takes the same host check as the socket. The browser learns whether telemetry is on from the `telemetry` topic, which the device never caches, so an old copy can't start sending after it was turned off.

## The browser app

The app loads posthog-js only while telemetry is on, from the build that bundles its extensions, so no script from PostHog runs. The moment telemetry turns off, posthog-js stops and drops what it still holds, such as a queued batch or a replay's last chunk. It keeps its state in `localStorage` per install id, with no cookies.

It sends page views as route patterns such as `/s/:id`, clicks with every text and attribute masked, web vitals without naming the slow element, uncaught errors, and the UI events in [events.ts](../packages/client/src/telemetry/events.ts). Before anything leaves, every property at every depth is scrubbed: addresses become route patterns on `http://bica`, titles and element texts go, and other text goes through the error rules below.

### Replays

Replays record the page with rrweb, and the app's settings win over the PostHog project's:

- Every text shows as asterisks, and every input is masked.
- Attributes that can hold a name, a path, or a title show as `*`. Classes, styles, roles, and states stay, so the layout holds.
- Images, video, canvases, and frames show as empty boxes. Terminals draw on canvas, so they do too.
- No console logs or network requests are recorded, and the address and host are taken out.

A replay still shows each masked text's length, where the pointer goes, and what it clicks, so a title's shape can show through. That is why replays wait until the user turns them on.

## What is never sent

- Prompt, reply, thinking, or note text; tool arguments or output; terminal content.
- File paths or names; project, worktree, folder, or branch names; session, bot, schedule, or artifact titles; commit messages, PR titles, dream proposals.
- The Bica URL's host, page titles, and URLs with ids or paths in them.
- Account names, emails, keys, environment values, skill names, custom instructions, MCP server names and their tools' names.
- Raw error messages from tools, git, providers, Composio, MCP servers, or the shell.

What may be sent: names from Bica's own code (agent ids, Bica's tool names, page kinds, command ids, side panel tabs, setting names), the model provider, model id, and effort, Composio's public toolkit slugs such as `gmail`, counts, durations, tokens, costs, booleans, coarse buckets, and hashed ids. A name that could be the user's goes as a placeholder: an MCP tool as `mcp`, a tool Bica doesn't define as `other`, and a model outside pi-ai's list as `custom`.

## Errors

Only Bica's own bugs go to error tracking: uncaught exceptions and rejections, the harness's reports, and socket requests or topics that fail with a TypeError, ReferenceError, or RangeError. These are not bugs and stay home: a system error such as a missing file, an error Bica throws on purpose, the server's answer to a browser request, a denied permission, and a cancelled request. `tool_use` counts tool failures.

The server and the browser scrub errors with the same rules ([telemetry.ts](../packages/shared/src/telemetry.ts)): file paths, tailnet hosts, emails, and keys are replaced, and long text is cut. Every absolute or home path of two parts or more becomes `<path>`; only Bica's own frames stay, made relative as `bica/...` or in the binary's `/$bunfs/`. The source lines PostHog reads around each frame are dropped, since they could be any file's. A crash still ends the server with code 1, after a short wait to send it.

The binary embeds its source maps, so its stacks arrive resolved. The client's maps upload with [hog](https://posthog.com/docs/cli) when `bun run build` has a key and hog can sign in, and are deleted afterwards, since the server serves everything in `dist/client`. Locally hog takes `HOG_HOST`, `HOG_PROJECT_ID`, and `HOG_PERSONAL_API_KEY`; releases sign in with OIDC ([releasing.md](./releasing.md#telemetry)).

## Events

The server's [events.ts](../packages/server/src/telemetry/events.ts) and the browser's hold every event and its properties, named as PostHog's guide says. Each answers one question:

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

Runs also go to [AI observability](https://posthog.com/docs/ai-observability/basics), shaped as PostHog's own [Pi extension](https://posthog.com/docs/ai-observability/installation/pi) sends them: a trace per run, a generation per model call, and a span per tool call under the call that made it, with the same hashed ids as `run_end`. They always go as its privacy mode does, with no prompt, output, tool input or output, or error text, and tool names follow the same rules as `tool_use`.

## Sources

- PostHog's guides to [event naming](https://posthog.com/docs/product-analytics/best-practices), [the reverse proxy](https://posthog.com/docs/advanced/proxy), and [source maps with hog](https://posthog.com/docs/error-tracking/upload-source-maps/cli).
- PostHog's agent skills in `.agents/skills`, from [context-mill](https://github.com/PostHog/context-mill). Where their `audit-events` and `audit-session-replay` checks clash with what is never sent, the privacy rules win.
- [Console Do Not Track](https://consoledonottrack.com) for `DO_NOT_TRACK`.
