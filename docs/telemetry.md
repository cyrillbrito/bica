# Telemetry

Bica sends usage data and its own errors to PostHog, so its author sees which features get used, what breaks, and which tools fail. What you and the agents write never leaves the machine, and neither do names from your work. Screen recordings are sent only if you turn them on.

The app, the server, and the website ([website.md](./website.md#analytics)) share one PostHog project. The user doc is the site's [Telemetry page](../packages/site/src/content/docs/docs/reference/telemetry.mdx); keep the two in step.

## On and off

Settings → General → Telemetry has two switches. Usage data and errors starts on. Screen recordings starts off and needs the first. The app shows a notice once per data folder, and until then `bica` also prints it on each start.

`DO_NOT_TRACK=1` ([the cross-tool convention](https://consoledonottrack.com)) or `BICA_TELEMETRY=0` on the server turns everything off, whatever Settings says, and Settings shows why.

Off means nothing leaves the machine: no events, errors, or recordings, not even those still waiting to go. A run that began while telemetry was off is never reported, also when it ends after you turn it on.

Without a PostHog project key there is nothing to turn off. `bun run dev` and `bun run start` read `BICA_POSTHOG_KEY` and `BICA_POSTHOG_HOST` from the environment or `packages/server/.env`, and `bun run build:bica` builds them into the binary. The key is public by design but stays out of the code, so forks and other people's builds never report to the author's project. The `BICA_` prefix keeps a `POSTHOG_KEY` meant for your own app from being picked up. Releases set both, see [releasing.md](./releasing.md#telemetry).

## What is sent

Each event answers one question the author would act on. The server's [events.ts](../packages/server/src/telemetry/events.ts) and the browser's [events.ts](../packages/client/src/telemetry/events.ts) list them all with their properties, so a new event starts there.

| Event | The question it answers |
| --- | --- |
| `server_start` | How many installs are there, and on which release and system? |
| `session_create` | Who starts sessions: people, agents, schedules, or forks? Do they use worktrees and bots? |
| `prompt_send` | How much do people prompt, and do they steer or add images? |
| `run_end` | How do runs end, how long do they take, and what do they cost on each model? |
| `tool_use` | Which tools fail or are slow? |
| `provider_connect` | Which providers matter? |
| `commit_create`, `terminal_start`, `schedule_create`, `voice_call_end`, `dictation_start` | Is this feature used? |
| `$pageview`, `side_panel_tab_open`, `file_open`, `diff_open`, `command_run`, `shortcut_use` | How do people get around the app? |
| `setting_change` | Which defaults are wrong? |
| `$web_vitals` | Is the app fast on other people's machines? |
| `$exception` | Which of Bica's own bugs do people hit? |

An event may hold counts, durations, tokens, costs, and names from Bica's own code or pi-ai's list of models. A name that could be yours goes as a placeholder: an MCP tool as `mcp`, an unknown tool as `other`, a model outside the list as `custom`, and a page as its pattern, such as `/s/:id`.

Each data folder has a random id in `telemetry.json`, which stands for the install in PostHog. Nothing else ties events to a person, and no session or run id is sent.

## What is never sent

- Prompts, replies, thinking, notes, tool arguments and output, and terminal content.
- Names of files, folders, projects, branches, sessions, bots, schedules, and artifacts, commit messages, and pull request titles.
- Bica's address, accounts, emails, keys, environment values, skills, MCP servers, connected apps, and your instructions.
- Error messages from tools, git, providers, Composio, MCP servers, or the shell.

## Errors

Only Bica's own bugs are sent. A missing file, a failed tool, or a denied permission is not one.

An error's text could quote anything, so both the server and the browser clean it first, with [the same rules](../packages/shared/src/telemetry.ts): file paths, machine names, emails, and keys are replaced, long text is cut, and the source lines around each stack frame are dropped. The same cleaning runs over every event, as a second guard.

Stack traces from the app are readable because `bun run build` uploads its source maps with [hog](https://posthog.com/docs/cli), when it has a key and hog can sign in ([releasing.md](./releasing.md#telemetry)). The binary carries its own.

## Screen recordings

A recording shows the layout, the pointer, and what opens. All text shows as asterisks, inputs are masked, and images, frames, and terminals are empty boxes. It holds no console logs or network requests. Each hidden text still shows how long it is, which is why recordings are opt-in.

## The relay

The browser never talks to PostHog. It sends to `/relay` on Bica's own address, and the server passes that on without cookies or the browser's address. Ad blockers leave it alone, and while telemetry is off it answers 404.

## Sources

- PostHog's guides to [event naming](https://posthog.com/docs/product-analytics/best-practices), [the reverse proxy](https://posthog.com/docs/advanced/proxy), and [source maps with hog](https://posthog.com/docs/error-tracking/upload-source-maps/cli).
- PostHog's agent skills in `.agents/skills`, from [context-mill](https://github.com/PostHog/context-mill). Where their audits clash with what is never sent, the privacy rules win.
- [Console Do Not Track](https://consoledonottrack.com) for `DO_NOT_TRACK`.
