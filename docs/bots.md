# Bots

A bot is a long-lived agent you make. You talk to it about all your work, often from the phone, in one session that never resets. It answers from its memory or a quick look, and gets bigger work done through sessions that it starts, briefs, and follows. You can have several, such as one for your code and one for your notes.

## Making one

New bot, in the sidebar or ⌘K, asks for three things:

- A name and a color.
- A workspace: the folder that holds your projects, such as `~/Repos`. Sessions it starts outside a project run there.
- A home, if you want to pick one: the folder with its instructions and memory, such as one in your notes vault. Otherwise it gets one in Bica's data folder.

Edit bot changes these later, along with what the bot is told about its job, its tone, and you. If the bot changed one of those files while you had it open, your save is refused, so neither of you erases the other's edits.

## Its session

Each bot has a row at the top of the sidebar that opens its session, with the sessions in its workspace below it. The page is a normal session page, with a few differences:

- There is no side panel, since the bot works in its home and not in a project.
- You can't rename, fork, or archive it. Start a new session, in its menu, replaces it with a fresh one, and its memory stays.
- A Watching strip above the transcript lists the open sessions it hears from, what needs you first, with what they cost.

A bot runs on its own default model, one that talks and routes well at low effort. You can change it like in any session, and a new session keeps your pick. Sessions the bot starts run on your default model instead, since they do the real work.

## How it works for you

A bot has the same tools as any session ([tools.md](./tools.md)). Its prompt changes how it uses them:

- It does something itself only when it takes at most two rounds of tool calls. Anything bigger goes to a session, so it stays quick to answer.
- Its brief to a session states the problem and what done looks like, not the fix.
- Code work gets its own worktree. Each thread of work keeps its one session.
- It checks a report against the brief before telling you it's done. After the same error twice, it stops and tells you.

It acts on its own when a step can be undone and stays inside what you asked, such as starting or messaging sessions. It asks first before anything destructive, or anything that leaves the machine: deleting files outside its home, removing worktrees, merging, pushing, or opening pull requests. A session with no parent is yours, so the bot only reports on it.

It hears of its sessions like any parent does ([orchestration.md](./orchestration.md#who-hears-what)). On a [voice call](./voice.md), it speaks as itself and tells you results as they come in.

## Memory

The conversation is short-term memory, trimmed regularly. The files in the bot's home are its long-term memory:

- `AGENTS.md` says what it is for and how to work.
- `SOUL.md` says how it talks. The bot may edit it, and tells you when it does.
- `USER.md` holds what it knows about you, as short lines that start with Always, Never, or Prefer.
- `MEMORY.md` is the index of its memory. It starts with the open work: one line per session, with where it stands and whose move it is. Below that, it links a file per area.

It saves only what you said or what it verified, and writes facts rather than orders, since an order gets read later as a new instruction. All four files go into its system prompt. The index is a copy that refreshes only after a compaction, because each change to the prompt would break the prompt cache ([agents.md](./agents.md#the-system-prompt)).

## Housekeeping

A bot's session lasts for months, so Bica keeps it small while it sits idle, without interrupting you:

- Once the prompt cache has expired, Bica prunes old tool output. This calls no model, and keeps your words and the bot's replies.
- If the session is still big, the bot first saves what matters to its files, and then Bica compacts the older conversation. This happens just before the cache expires, while rereading the session is still cheap, or at the first idle minute if the session grew very big.

Saving before compacting means a summary never has to carry what matters most. Housekeeping needs a known cache lifetime, so it only runs on Anthropic's models. [context-usage.md](./context-usage.md) explains pruning, compaction, and the cache.

## Its workspace

Bica treats a bot's workspace like a project, so sessions there get terminals, files, and voice, but lists it under the bot. It has no worktrees. Code work goes to a real project, and those sessions show there.

## Deleting one

Delete bot archives its session and the open ones in its workspace, closes their terminals, and deletes their schedules. Sessions it started in projects stay open and become yours. Its home stays on disk.

## Sources

- Anthropic's [multi-agent research system](https://www.anthropic.com/engineering/multi-agent-research-system): a lead that keeps its plan in memory and gives each session an objective and boundaries.
- Grok Bot's [engineering guide](https://x.ai/bot/guides/grok-bot-for-engineering): briefs that state the problem, the two-rounds rule, and [stopping after the same error twice](https://teslanorth.com/2026/11/20/grok-bot-usage-two-error-rule/).
- OpenClaw: [`SOUL.md` and `USER.md`](https://docs.openclaw.ai/reference/templates/SOUL), and [saving memory before compacting](https://docs.openclaw.ai/reference/session-management-compaction/housekeeping).
- [Hermes Agent](https://github.com/NousResearch/hermes-agent): save only what was said, and write facts, not orders.
- [Claude Code's memory](https://code.claude.com/docs/en/memory) and [obsidian-mind](https://github.com/breferrari/obsidian-mind): Markdown files, with the index loaded up front.
- [The Complexity Trap](https://arxiv.org/abs/2508.21433): hiding old tool output solved as many coding tasks as summaries, at about half the cost.
- [The Compaction Cliff](https://arxiv.org/abs/2608.22752): instructions survive one compaction about half the time.
- Taelin's [OptChat](https://gist.github.com/VictorTaelin/91837951a5ce5b38f341ec1ba1df6449): the rules for the summary, and batching changes to keep the cache.
