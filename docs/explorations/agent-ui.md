# Agent UI: the bot viewer

Research for a view on a bot's page that shows, at a glance, everything the bot is doing, so you rarely read its transcript. Nothing is built. Mockups were made and dropped; each concept is described below.

## The problem

You run a long-lived bot plus many sessions at once. Sessions start child sessions, run terminals and dev servers, ask questions, wait for approvals, and produce links and artifacts. You talk to the bot mostly by voice and rarely read transcripts. Today the only way to know where things stand is the bot's transcript, its Watching strip ([bots.md](../bots.md)), or opening each session.

## The goal

One viewer per bot that ties three layers together:

- The voice: what's being said in the call, as a caption.
- The bot's own session: the smart model working in the background, what it does now, and what's next.
- Everything it started: child sessions and their children, the sessions it watches, terminals, ports, what each waits on, links, and a line of summary each.

The bot arranges the screen as widgets on a canvas: a few default widgets most of the time, and when you ask for something bigger ("let's look at the login fix") it clears the canvas for one large view, then brings the others back. The transcript is one tap away, not the focus. Costs show nowhere in this view.

## What Bica already has

Most of the data is already sent to the browser:

- Sessions (`SessionSummary` in `packages/shared/src/protocol.ts`): status, live clock, parent, who started it, who watches it, workspace, agent, bot. `parent` and `watchedBy` give a bot's whole tree.
- Terminals (`TerminalInfo`): workspace, first command, busy or not, exit code, listening ports, and the session that leads it.
- Workspaces with branch and pull request, and changes per workspace from the `git.status` topic.
- Schedules, artifacts, and the bot's Watching strip (`packages/client/src/bots/WatchingStrip.tsx`), which shows one level of its tree, sorted by urgency.

What's missing, cheapest first:

- What a session waits on, at any depth. `readSession` in `packages/server/src/sessions/read.ts` finds open questions and approval cards, but only for agents; the list only knows "waiting". A question two levels down reaches the bot only as text in a child's reply ([orchestration.md](../orchestration.md#who-hears-what)).
- A line of summary. Replies open with the outcome ([system-prompt.md](../system-prompt.md)), so the first sentence of the last reply is free. While a session runs, the latest tool call's one-line summary, already in the projection, is a free "now" line. [session-progress.md](./session-progress.md) explains why model-written recaps failed here before.
- Links: URLs and `localhost` addresses in replies, and artifacts a session wrote.
- Threads: which sessions serve one goal. Only the bot's `MEMORY.md` open work list has this, as text.

So three new fields per session, worked out on the server when it changes, cover most of it: `waitsOn`, `replyHead`, and `now`.

## Concepts explored

In the order they came up; each fed the last.

1. A global Now page: needs you, a tree of what runs, dev servers, work ready for review, links, and schedules, all from free data. Dropped as global: the view belongs to a bot.
2. An inbox of what needs you: one queue of questions, approvals, replies to read, and failures, with J/K, number keys to answer, and snooze. Good on the phone, but it hides the running work. Kept as the needs-you widget.
3. A board the bot writes: a brief, decisions it wants from you, and threads with steps, as a small spec Bica fills with live data. It shows goals, which nothing else does, but each update costs a run, and step lists drift from what agents do.
4. A per-bot Overview: concept 1 scoped to the bot's tree, with Chat and Overview on its page.
5. A live panel beside the voice call, where cards pop up as you talk. Too transcript-centred.
6. The bot viewer: a canvas the bot arranges, described below. This is where the exploration landed.

## The viewer

### Layout model

The canvas is a list of named widgets on a 12-column grid that packs itself upward, as OpenClaw and react-grid-layout do. The bot speaks sizes and order, never coordinates:

- Sizes: `sm` (3 columns), `md` (4), `wide` (8), `lg` (8, taller), `xl` (12). The phone stacks them in one column in the same order.
- Order: `after: <name>`, or first. Omitted: last.
- Default widgets, which a fresh call opens on:
  - the bot: what it does now, its last few steps, what's next;
  - what it runs: the tree of sessions with status, time running, the now line, what blocks each, change counts;
  - needs you: questions and approvals anywhere in the tree, answerable in place;
  - live servers and ports;
  - links and artifacts.
- Focus: one widget goes `xl` and the rest shrink into a dock along the bottom, as live chips (a dot turns yellow when something starts waiting). Restore brings back the layout from before the focus. Focus is a stack, so focusing again and restoring still returns home.
- Needs you never disappears: shrunk, it's a chip that still counts.
- Your moves win. Drag, resize, close, or pin, and the bot reads the layout as it is, with a note when you change it.
- The voice caption sits above the canvas: your last line and the line being spoken.

### Two kinds of widget

1. Catalog widgets, written in Solid with Bica's components: `bot`, `fleet`, `needs`, `servers`, `links`, `session` (one session with its summary, files, diff, and open question), `diff`, `file`, `terminal`, and `artifact` (the existing sandboxed viewer). The bot passes ids; the widget reads live data, so it never goes stale.
2. Composed widgets: a json-render spec the bot writes for what no catalog widget covers, such as a comparison table with a live status row and choice buttons. It uses a few primitives (stack, text, table, metric, badge, choice, and catalog widgets as elements) and binds live values with json-render's `$state` paths, such as `/sessions/8812/status`.

Both are entries in the same layout, so focus, resize, and the dock treat them alike.

### One canvas tool

A `canvas` tool in a new extension the Bot agent gets. It takes a batch of operations, so one call can clear the canvas and focus a widget, and it doesn't end the run, so the bot arranges and speaks in the same turn.

```ts
canvas({
  ops: [
    { op: 'put', name: 'login', widget: { kind: 'session', id: '8790', show: ['diff', 'question'] }, size: 'xl' },
    { op: 'focus', name: 'login' },
    { op: 'restore' },
    { op: 'move', name: 'billing', after: 'bot' },
    { op: 'resize', name: 'fleet', size: 'wide' },
    { op: 'remove', name: 'links' },
    { op: 'put', name: 'billing', spec: { root: 't', elements: {} }, size: 'lg' },
    { op: 'patch', name: 'billing', patch: [{ op: 'replace', path: '/elements/t/props/title', value: '…' }] },
    { op: 'home' },
  ],
})
```

- The server checks each op: kinds and props against the catalog, ids against real sessions, terminals, and artifacts, and specs with json-render's validator. A bad op returns an error naming it, and the good ones still apply.
- The result is one line with the new layout as names and sizes, never the widgets' content, so the bot knows the board without paying for it. The layout also goes in its prompt at the start of each run, like the memory index.
- `put` with an existing name replaces in place; `patch` edits a composed widget with JSON Patch.
- `ask` stays as is: an open question shows in needs you and in its session's widget.

### Data flow

```mermaid
sequenceDiagram
  participant U as You
  participant V as The voice
  participant B as Bot session
  participant S as Bica server
  participant C as Canvas
  U->>V: "let's look at the login fix"
  V->>B: handoff
  B->>S: canvas({ ops: [put login xl, focus login] })
  S->>S: validate, keep the call in the transcript
  S-->>C: topic "canvas": layout changes
  C->>C: widgets read live topics
  B-->>V: spoken reply, same turn
  U->>C: drags a widget, or answers a question
  C->>S: canvas.move or request.answer
  S-->>B: note: the user moved "fleet"
```

- The layout is the fold of the bot's `canvas` calls in its transcript plus your changes, kept as `bica.canvas` entries like answers. It survives reloads and restarts, shows the same on the phone, and needs no new store. After a compaction the server keeps the current layout.
- A new socket topic, `canvas` with `{ session }`, sends the layout. Live data flows through the topics Bica already has: `sessions`, `terminals`, `git.status`, `artifacts`, `conversation`.
- Composed specs read from a json-render `StateStore` in controlled mode, backed by a Solid store that Bica fills from those topics.
- Answers go through `request.answer`, and choices on the bot's own widgets send it a prompt, so the transcript stays the record.
- The voice does no work and uses client delegation, not function tools ([voice.md](../voice.md)), so it can't arrange the canvas itself. Changes come in the bot's turn, a few seconds in. A text match on what you said (a session title, a URL) could put up a widget at once, with no model call.

## The tech

### Options

| Option | How the agent emits it | Solid | License, maturity | Fit |
| --- | --- | --- | --- | --- |
| [json-render](https://json-render.dev/docs) | JSON spec against a component catalog, streamed as JSON Patch | [`@json-render/solid`](https://www.npmjs.com/package/@json-render/solid), built for Solid 1.9 | Apache 2.0, Vercel Labs, 0.x | Best shape; needs work for Solid 2, below |
| [A2UI 1.0](https://a2ui.org/specification/v1.0-a2ui/) | JSON messages: create surface, update components, update data model | No renderer (React, Angular, Lit, Flutter, SwiftUI exist) | Apache 2.0, Google, 1.0 | Same ideas, more spec than ten widgets need |
| [AG-UI](https://docs.ag-ui.com/concepts/events) | Event stream: runs, tool calls, state snapshot and JSON Patch delta | Protocol only | MIT, 1.0 | A transport; Bica's socket already does snapshot and delta |
| [MCP Apps](https://modelcontextprotocol.io/extensions/apps/overview) | A tool linked to an HTML page | Any, it's HTML in an iframe | Open spec, stable | How artifacts work; too slow and off-theme for live widgets |
| [AI SDK generative UI](https://ai-sdk.dev/docs/ai-sdk-ui/generative-user-interfaces) | Tool calls the client maps to components | `@ai-sdk/solid` was removed in AI SDK 5 | Apache 2.0 | The pattern Bica's `ask` card already follows |
| [OpenUI](https://github.com/thesysdev/openui) / [Thesys C1](https://docs.thesys.dev/legacy/guides/how-c1-works) | OpenUI Lang text, one component per line; C1 a hosted API | No Solid runtime | OpenUI MIT; C1 proprietary, legacy | Made for free page layouts, which this doesn't need |
| [OpenAI Apps SDK](https://developers.openai.com/plugins/build/chatgpt-ui) | MCP Apps plus `window.openai` | Any | Proprietary host | Only matters inside ChatGPT |

CopilotKit's [guide](https://docs.copilotkit.ai/agent-spec/concepts/generative-ui-overview) sorts these from controlled (the agent picks your component), through declarative (a spec from your catalog), to open (sandboxed HTML). The viewer is mostly controlled, with declarative composed widgets.

### json-render in a Solid 2 app

`@json-render/solid` (v0.24) doesn't run in Bica. It's compiled against Solid 1.9 (`solid-js/web`, `Context.Provider`, one-argument `createEffect`, `ErrorBoundary`, Solid 1's `For` callbacks); Bica runs Solid 2 (`@solidjs/web`, the context as its own provider, split effects, `Errored`).

| Path | Work | Trade-offs |
| --- | --- | --- |
| Port the Solid package to Solid 2 | About 3,300 lines (renderer 890, hooks 890, actions 430, validation 260, state 210), mostly mechanical: 18 providers, 14 effects, 15 `For`, the error boundaries | Every feature, forms included. A fork of a 0.x library to keep in step; worth offering upstream |
| Own Solid 2 renderer on `@json-render/core` | A few hundred lines: walk the flat element map, `<Dynamic>` per element, `<For>` over child ids, props resolved in memos | Core is framework-free (only Zod 4) and brings the spec types, catalog and `catalog.prompt()`, the validator, JSON Patch and streaming (`applySpecPatch`, `compileSpecStream`), edit modes, `createStateStore`, dynamic values, visibility, and actions. Forms wait until needed |
| Own format, no dependency | All of the above, written again | No outside churn, but no prompt generation, validator, or patch streaming |

Pick the own renderer on `@json-render/core`, pinned to an exact version. It adds Zod 4 for the catalog, whose `z.toJSONSchema` gives the tool's schema, next to the `pi-schema` the tools use. json-render's AI SDK helpers (`useUIStream`, `pipeJsonRender`) don't apply, since the spec arrives in a Pi Durable tool call, and nothing here conflicts with adopting the AI SDK elsewhere. Port the whole package only if composed widgets need forms.

## Prior art

Agent-arranged boards and canvases:

- OpenClaw's [session dashboards](https://docs.openclaw.ai/web/dashboards) and their [architecture](https://docs.openclaw.ai/web/dashboard-architecture): a board per session, a `dashboard` tool to put, move, resize, and remove widgets, `split` and `expanded` presentation, sizes `sm` to `full` with an `after` anchor on a 12-column grid, and notes to the agent when you click. Steal the size and anchor vocabulary, parity between agent and user, and expanded as a presentation.
- tldraw's [agent starter kit](https://tldraw.dev/starter-kits/agent): typed canvas actions such as place next to, align, and set viewport, each sanitized before it applies, and applied as each finishes streaming. Steal placement by relation, and fixing stale ids instead of failing.
- Grafana's [Assistant Workspace](https://grafana.com/docs/grafana-cloud/platform/grafana-assistant/platform/workspace/): a dashboard built live beside the chat, with undo of the agent's last change. Steal undo.
- json-render's [dashboard example](https://github.com/vercel-labs/json-render/tree/main/examples/dashboard), [playground](https://json-render.dev/playground), and [Jev](https://json-render.dev/docs/jev): widgets edited by patching their spec, keeping ids. Steal edit by patch.
- KKTerm's [dashboard](https://github.com/ryantsai/KKTerm/blob/HEAD/docs/DASHBOARD.md) and [mcp-dashboard](https://github.com/MarcoValdiviesoB/mcp-dashboard): small grid tools whose results return metadata, not content. Steal results that don't refill the context.

Overviews of many sessions:

- Claude Code's [agent view](https://code.claude.com/docs/en/agent-view): sessions grouped as Needs input, Working, Ready for review, and Completed, a line of summary each (from recent output while working, a small model at turn end), and a peek to reply without leaving.
- Devin's [All Bots page](https://docs.devin.ai/work-with-devin/bots/all-bots) with a Canvas view (you on top, each bot below with its sessions), status groups Working, Ready, Blocked ([release note](https://releases.fru.dev/releases/devin-2026-09-25-sidebar-status-groups-working-ready-blocked-inactive)), and named approvals with hover previews ([release note](https://releases.fru.dev/releases/devin-2026-09-30-sidebar-and-command-palette)).
- GitHub's [mission control](https://blog.github.com/changelog/2025-10-28-a-mission-control-to-assign-steer-and-track-copilot-coding-agent-tasks/) and its [guide to drift signals](https://blog.github.com/ai-and-ml/github-copilot/how-to-orchestrate-agents-using-mission-control/): failing tests, unexpected files, scope creep, retries in circles.
- [Conductor](https://www.conductor.build/docs/concepts/parallel-agents), [Sculptor](https://imbue.com/product/sculptor), and [Cursor's agents](https://cursor.com/cloud): a row per workspace with branch, diff size, and state.
- [Agent Inbox](https://github.com/shariqh/agent-inbox) and [Linear's Inbox](https://linear.app/docs/inbox): one queue answered in place, with snooze. VS Code's [Agents window](https://code.visualstudio.com/docs/agents/run/agents-window) adds an inbox mode for triage.

Voice with UI the agent drives:

- Pipecat's [UIWorker](https://docs.pipecat.ai/pipecat/learn/ui-worker): the voice model only talks, a worker owns the screen and sends it commands and progress cards. The same split as Bica's voice and bot.
- LiveKit's [tool calls forwarded to the frontend](https://docs.livekit.io/agents/logic/tools/forwarding/), as in their [intake assistant](https://livekit.com/blog/build-healthcare-intake-assistant-anam-avatar): the screen changes in the same turn as the spoken line.
- OpenAI's [realtime agents demo](https://github.com/openai/openai-realtime-agents): a realtime voice with a smarter text supervisor, but a transcript-and-log UI, which is what to avoid.
- Rabbit's [rabbitOS 2](https://www.rabbit.tech/newsroom/rabbitos-2-launch): the card that answers a voice request sits on top of a stack. Its [magic interface](https://www.rabbit.tech/support/article/gen-ui-rabbit-r1) generates whole screens in over 30 seconds.

Generated screens, which set the ceiling and show why prebuilt widgets matter:

- Google's [generative UI](https://research.google/blog/generative-ui-a-rich-custom-visual-interactive-user-experience-for-any-prompt/): raters preferred a generated page to Markdown 83% of the time, but a page takes a minute or two ([paper](https://arxiv.org/abs/2604.09577)).
- [Imagine with Claude](https://www.youtube.com/watch?v=dGiqrsv530Y): software generated on each click, kept nowhere.
- ChatGPT [Pulse](https://openai.com/index/introducing-chatgpt-pulse/): a small, finished set of cards a day beats an endless feed.

## Open questions

- Is the viewer the bot's page itself, with the transcript as a drawer, or a mode a voice call opens?
- Should the bot rearrange the canvas on its own when something starts waiting, or only the needs-you widget react?
- Should a question two levels down show at once, or only once its child passes it up, as notes do today?
- Which composed widgets come up often enough to become catalog widgets?
- Is snooze worth new state, or is Mark as read enough?

## First step

Add `waitsOn`, `replyHead`, and `now` to `SessionSummary`, and grow the bot's Watching strip into the default widgets on a fixed layout: the bot, what it runs at every depth, needs you with answers in place, and servers. That's useful on its own, costs no model calls, and is what every later step reads. Then add the `canvas` tool with catalog widgets and focus, and json-render composed widgets last.
