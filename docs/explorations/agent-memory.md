# Agent memory

Ideas for how [bots](../bots.md) remember. Today a bot keeps `MEMORY.md` as an index of open work with linked area notes, `USER.md` as Always, Never, and Prefer lines, and writes to them during its session and in a memory save before each compaction. Nothing goes back over those files later to check or tidy them, nothing caps their size, and the bot can't search its past sessions.

Memory has three layers: where it's stored, how the agent finds it, and what runs on top to keep it in shape. Bica has the first, plain markdown files, and little of the other two.

## What other bots do

- A capped core. Hermes caps `MEMORY.md` at 2,200 characters and `USER.md` at 1,375, shows how full each is in the prompt, and rejects a write that overflows, so the model merges entries in the same turn. Grok Bot keeps one-line dated facts and loads only the newest few thousand characters, which users blame for rules falling out of view.
- Daily notes searched on demand. OpenClaw appends to `memory/YYYY-MM-DD.md`, loads none of it, and lets the bot search it with keywords (BM25) plus vectors. NanoClaw keeps one file per person, project, or decision behind an index.
- Search over past sessions. Hermes keeps every session in SQLite with full-text search, and tells the bot to search before asking the user to repeat themselves. Bica's transcripts already sit in SQLite.
- A save before compaction that writes only to today's note. OpenClaw's treats `MEMORY.md`, `SOUL.md`, and `AGENTS.md` as read-only and replies `NO_REPLY` when there's nothing to keep. Muse instead writes memory every turn, before it answers.
- A nightly pass that folds notes into the core. OpenClaw's "dreaming" links each promoted fact to its source and saves the old file first. Grok Bot has one model propose changes with evidence and a second check them, never edits what the user stated, and keeps tombstones so forgotten facts don't come back. nanobot commits every change to git. Muse writes a nightly summary of how to act for this user, which every conversation loads.

Some users keep the bot's home in their notes vault, in a folder only the agent writes to, with the vault under git. They report sync conflicts, memory that drifts without pruning, and the risk that anything in the vault reaches the model.

## Dreaming

Anthropic's [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory) argues for the missing pass and calls it dreaming. What it found:

- Memory is a prediction: writing a note bets that a future session will need it. Strong models judge this well on their own. Fixed rules such as "record only failures" made them worse, while older models gained from being told to read memory first.
- Good memory is small. In Pokémon, the model that kept a `global.md` dashboard and nine files got much further than one that wrote 413 files of things it could read off the screen anyway. Notes should hold what only the agent worked out: plans, rules it tested, traps.
- Notes written in the moment can be wrong, and a later session trusts them. Dreaming runs while the agent is idle, checks notes against the original transcripts, and rewrites the wrong ones. One corrected note decided whether a run got past a level.
- Dreaming can promote notes to the top layer that loads into every session, and push detail down with a link left behind. The top layer has to stay small, since long instruction files lower adherence.
- Looking across many sessions finds what one session can't: repeated mistakes, patterns, broken links between notes.
- Wikis built by dreaming helped on questions that combine several documents, and did nothing when one search found the answer. One wiki grew bigger than its sources.
- A dreaming pass told what the memory is for kept all the facts that counted, up from 72%.

## What Bica could do

- A dreaming pass for each bot. It reads the transcripts since the last pass and the memory folder, fixes notes the transcripts contradict, merges duplicates, deletes what went stale, and keeps `MEMORY.md` a short index. It never edits what the user stated. It could run in [housekeeping](../bots.md#housekeeping) or as a nightly [schedule](../schedules.md).
- Reviewable changes. The pass commits to git when the home is a repo, and its report says what it changed and why.
- Corrections that stick. Reading every session's transcript, the pass can spot what the user keeps correcting and propose a line for `AGENTS.md` or a memory file.
- Search over past sessions as a tool, on the transcripts Pi Durable already stores in SQLite.
- A capped core with a fill gauge, so `MEMORY.md` and `USER.md` stay small and the model merges instead of appending.
- Daily notes for detail, written by the save before compaction, which then leaves the core files to the dreaming pass.
- A short memory prompt. The bot's prompt already says what memory is for. Keep it from growing into rules about what to write.

## Open questions

- Cadence and cost. Dreaming spends tokens, so it should probably run only after real activity, and look first at notes that change often.
- Whether dreaming needs its own agent with its own tools, or is a prompt for the existing one.
- How to search: SQLite full-text search alone, vectors, or both, as OpenClaw does.
- Whether a wiki is worth it for a notes vault, or search plus a small index is enough.
- Does a sync tool handle conflicts when a bot writes to its home while you edit on another device?

## Sources

- Anthropic, [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory): dreaming, salience, the memory hierarchy, and the wiki results above. Their numbers come from their own benchmarks.
- Letta and UC Berkeley, [sleep-time compute](https://arxiv.org/abs/2504.13171): using idle time between interactions to reorganize context.
- OpenClaw: [memory](https://docs.openclaw.ai/concepts/memory) and [dreaming](https://docs.openclaw.ai/concepts/dreaming).
- Hermes Agent: [repo](https://github.com/NousResearch/hermes-agent) and [docs](https://hermes-agent.nousresearch.com/docs/).
- Grok Bot: [leaked prompt](https://github.com/asgeirtj/system_prompts_leaks/blob/main/xAI/grok-bot/grok-bot.md).
- Muse: [How Muse remembers](https://lianggou.github.io/2026/11/01/how-muse-remembers.html).
- nanobot: [memory and Dream](https://github.com/HKUDS/nanobot/blob/main/docs/memory.md).
- Vault as memory: [OpenClaw workspace in the vault](https://notesbylex.com/openclaw-the-missing-piece-for-obsidians-second-brain), [Obsidian as agent memory](https://heyhermes.app/guides/obsidian-ai-agent-memory), [Obsidian Sync conflicts](https://obsidian.md/help/sync/troubleshoot).
- Composio, [How always-on bots work](https://www.youtube.com/watch?v=w2daaLZ5VzA): memory as storage, search, and what runs on top.
