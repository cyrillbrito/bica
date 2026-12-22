# Bots

A bot is a long-lived agent you make, with a name, a color, a home folder, and a workspace. You talk to it in one session that never resets, often from the phone, about all your work. It answers from its memory or a quick look, and gets bigger work done through sessions it starts, briefs, and follows. You can have several, such as one for your code and one for your notes.

## Making one

New bot, the + beside the sidebar's Bots heading or in ⌘K, opens a dialog:

- Name and color. The color only fills the bot's mark, a small tile with its first letter, so status colors keep their meaning.
- Workspace, required: the folder that holds your projects, such as `~/Repos`. Sessions it starts outside a project run there. A folder that doesn't exist is refused, since it is more likely a typo.
- Home, optional: where its files and memory live, such as a folder in your notes vault. Empty means a folder in Bica's data folder.

Edit bot, in the bot's ⋯ menu, sidebar row, or ⌘K, opens the same dialog with its three files below: Instructions (`AGENTS.md`), Soul (`SOUL.md`), and About you (`USER.md`). Only files you changed are saved. A file the bot changed since the dialog opened is refused, so your save never erases its edits.

Bots live in `bots.json` in the data folder, read every time, so a hand edit applies at once.

## Its session

Each bot has a row at the top of the sidebar with its mark, name, and status, and the open sessions and terminals in its workspace below it. Past five bots, the rest wait under "N more" ([layout.md](./layout.md)). The row opens the bot's session, starting it in its home the first time. The row's + starts a session in its workspace.

The bot's session is a normal session page ([sessions.md](./sessions.md)) with a [voice call](./voice.md) button, and the top bar shows the bot's mark and name. It differs in three ways:

- No side panel, since it works in its home, not a workspace.
- No Rename, Fork, or Archive. Its ⋯ menu has Edit bot, Start a new session, and Delete bot. Start a new session archives the current one and starts fresh; its memory stays in its home.
- A Watching strip above the transcript.

The Watching strip lists the open sessions the bot hears from: its child sessions and the ones it watches, what needs you first. Each row shows status, workspace, last change, and cost, and opens that session. Folded, it is one line of counts: what needs you, what runs, and what they spent.

## Its model

A bot's model is its session's, picked with the model picker. A new bot starts on the Bot agent's default, a model that talks and routes well at low effort. Start a new session keeps the last model. Sessions it starts run on your default model.

## Its files and memory

The home holds the files its system prompt loads, read live like project instructions:

- `AGENTS.md`: its instructions, what it is for and how to work.
- `SOUL.md`: how it talks, its opinions and boundaries. It may edit it, and tells you when it does.
- `USER.md`: what it knows about you, as short lines starting with Always, Never, or Prefer. A changed preference replaces its line.

Your own `~/.bica/AGENTS.md` loads too, but not the instructions of folders above the home.

`MEMORY.md` is its memory index. It starts with a list of open work, one line per open session: what it is for, where it stands, and whose move it is. Below that, it links one memory file per area. The bot saves only what you said or it verified, and writes facts, not orders, since an order gets read later as a new instruction.

The memory index goes into the bot's system prompt. Bica copies it when the session starts and refreshes it only after a compaction, so the prompt cache holds. A long index is cut, and the agent is told so. Other sessions get no memory index.

With dreaming on, a nightly [dream](./dreams.md#a-bots-dream) checks these files against the day's sessions, tidies them, and commits the result in the home.

## Housekeeping

A bot's session lasts months. The conversation is short-term memory, trimmed regularly; the files in its home are long-term memory. Housekeeping runs only while the session is idle, so it never interrupts you.

- Once the prompt cache has expired, Bica prunes old tool output. Your prompts and its replies stay.
- If the session is still big, a memory save asks the bot to write what's worth keeping to its files, then Bica compacts the older context, just before the cache expires.
- If the session gets very big during heavy use, the same happens at the first idle minute.

Each change to old context breaks the prompt cache once, so Bica changes it rarely, in large steps, when the cache is cold or about to be ([context-usage.md](./context-usage.md)). Pruning tool output keeps nearly all the value of a summary for free, so it comes first. Saving to files before compacting means a summary never has to carry what matters most.

It needs a model with a known cache lifetime, which means Anthropic's.

## What it can do

A bot runs as the Bot [agent](./agents.md), with the same tools as a Coding session ([tools.md](./tools.md)), including the session tools across every project ([orchestration.md](./orchestration.md#the-session-tools)), `schedule` ([schedules.md](./schedules.md)), and [connected apps](./connectors.md). Its prompt adds:

- It writes freely in its home. Outside it, it makes only small edits you asked for.
- It reads terminals to see why a child session's tests failed, but starts no terminals or long commands.
- It does a thing itself only when it takes at most two rounds of tool calls. Anything bigger goes to a session, so it stays quick to answer.
- A brief stands alone and states the problem, not the fix: symptoms, context, constraints, what done looks like, and the report to end with.
- Code work in a project gets its own worktree. Work outside any project runs in its workspace.
- One session per thread. A report is checked against the brief, and "running" is not done.
- After the same error twice, it stops and tells you.

It acts on its own when a step can be undone and stays inside what you asked: starting, messaging, and watching sessions, stopping a child session that went off track, and writing in its home. It asks first before anything destructive or that leaves the machine: removing worktrees, deleting files outside its home, merging, pushing, committing to main, opening pull requests, archiving sessions it doesn't lead.

A session with no parent is yours, whoever started it ([orchestration.md](./orchestration.md)). The bot only reports on it.

## What it hears

A bot hears what any parent hears: each run its child sessions end, and what they pass up from further down. To follow a session it doesn't lead, it watches it until that thread closes ([orchestration.md](./orchestration.md#watching)).

On a [voice call](./voice.md), what it says after a note is spoken too, so you hear results and questions without asking. The voice speaks as the bot, with its name and tone.

## Its workspace

Bica lists each bot's workspace as a project, so sessions there get terminals, the side panel, and voice. In the sidebar they sit under the bot's row, never with your projects. The project picker calls it "Ada's workspace", after the bot's name. A bot's workspace has no worktrees: code work goes to a real project's worktree, and those sessions show in that project.

## Deleting one

Delete bot asks first. It archives the bot's session and every open session in its workspace, closes their terminals, deletes their schedules, and ends its watches. Sessions it started in projects stay open and become yours. The home stays on disk.

## Sources

Their numbers come from their own setups, so they show the direction, not proof.

- Anthropic, [How we built our multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system): the lead keeps its plan in memory, gives each subagent an objective, output format, and boundaries, and has subagents write to files.
- Anthropic, [Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents): a progress file lets each fresh context find its bearings.
- Manus, [Context engineering lessons](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus): rewriting a to-do file keeps the goals in recent attention.
- Claude Code, [subagents](https://code.claude.com/docs/en/sub-agents): background results arrive as notes instead of polling.
- OpenClaw, [session tools](https://docs.openclaw.ai/session-tool): reports from spawned sessions with status, result, and notes. Its [workspace templates](https://docs.openclaw.ai/reference/templates/SOUL): `SOUL.md`, and `USER.md` as Always, Never, and Prefer lines.
- Devin, [managed Devins](https://docs.devin.ai/work-with-devin/advanced-capabilities): the coordinator wakes when a child finishes or needs input.
- Grok Bot, [engineering guide](https://x.ai/bot/guides/grok-bot-for-engineering): briefs that state the problem and not the fix, the two-rounds rule, and [stopping after the same error twice](https://teslanorth.com/2026/11/20/grok-bot-usage-two-error-rule/).
- [Hermes Agent](https://github.com/NousResearch/hermes-agent): save only what was said, and write facts, not orders.
- [agent-board](https://github.com/questpie/agent-board): "long-running agent work fails when the plan lives only in chat."
- openai/codex [#36404](https://github.com/openai/codex/issues/36404): the backend behind ChatGPT's voice gets thread tools much like a bot's, including `read_thread_terminal`.
- [The Complexity Trap](https://arxiv.org/abs/2508.21433), a JetBrains study: hiding old tool output solved as many coding tasks as LLM summaries, at about half the cost.
- Anthropic's [context management](https://www.anthropic.com/news/context-management) and [context editing docs](https://platform.claude.com/docs/en/build-with-claude/context-editing): clearing old tool results in batches, because each clear breaks the cache.
- [The Compaction Cliff](https://arxiv.org/abs/2608.22752): instructions survive one compaction about half the time, and five in a row about a tenth of the time.
- OpenClaw's [memory flush](https://docs.openclaw.ai/reference/session-management-compaction/housekeeping): a silent turn that saves to memory files before compacting.
- Memory in markdown files: [Claude Code's memory](https://code.claude.com/docs/en/memory), [OpenClaw's memory](https://docs.openclaw.ai/concepts/memory), Letta's [context repositories](https://www.letta.com/blog/context-repositories/), [pi-memory-md](https://pi.dev/packages/pi-memory-md), and [pi-markdown-memory](https://pi.dev/packages/@abarisain/pi-markdown-memory).
- [obsidian-mind](https://github.com/breferrari/obsidian-mind): load the memory up front instead of asking the agent to read it, say when it was cut, and replace corrected facts.
- Taelin's [OptChat](https://gist.github.com/VictorTaelin/91837951a5ce5b38f341ec1ba1df6449): the compaction rules and batching changes to keep the cache.
