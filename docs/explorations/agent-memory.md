# Agent memory

Ideas for how [bots](../bots.md) remember. Today a bot keeps `MEMORY.md` as an index of open work with linked area notes, `USER.md` as Always, Never, and Prefer lines, and writes to them during its session and in a memory save before each compaction. A nightly [dream](../dreams.md) checks and tidies those files and undoes a night that overflows the index. Nothing shows the bot how full its files are while it writes, and it can't search its past sessions.

Memory has three layers: where it's stored, how the agent finds it, and what runs on top to keep it in shape. Bica has the first, plain markdown files, and dreams for the third, but little of the second.

## What other bots do

- A capped core. Hermes caps `MEMORY.md` at 2,200 characters and `USER.md` at 1,375, shows how full each is in the prompt, and rejects a write that overflows, so the model merges entries in the same turn. Grok Bot keeps one-line dated facts and loads only the newest few thousand characters, which users blame for rules falling out of view.
- Daily notes searched on demand. OpenClaw appends to `memory/YYYY-MM-DD.md`, loads none of it, and lets the bot search it with keywords (BM25) plus vectors. NanoClaw keeps one file per person, project, or decision behind an index.
- Search over past sessions. Hermes keeps every session in SQLite with full-text search, and tells the bot to search before asking the user to repeat themselves. Bica's transcripts already sit in SQLite.
- A save before compaction that writes only to today's note. OpenClaw's treats `MEMORY.md`, `SOUL.md`, and `AGENTS.md` as read-only and replies `NO_REPLY` when there's nothing to keep. Muse instead writes memory every turn, before it answers.
- A second model that checks proposed memory changes before they apply, as Grok Bot does, and a nightly summary of how to act for this user that every conversation loads, as Muse writes.

Some users keep the bot's home in their notes vault, in a folder only the agent writes to, with the vault under git. They report sync conflicts, memory that drifts without pruning, and the risk that anything in the vault reaches the model.

Anthropic's [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory) found that wikis built by dreaming helped on questions that combine several documents, and did nothing when one search found the answer. One wiki grew bigger than its sources.

## What Bica could do

- Search over past sessions as a tool, on the transcripts Pi Durable already stores in SQLite, for bots and for dreams.
- A fill gauge on `MEMORY.md` and `USER.md` in the prompt, with a write that overflows refused, so the model merges instead of appending during the day, not only at night.
- Daily notes for detail, written by the save before compaction, which then leaves the core files to the dream.
- A short memory prompt. The bot's prompt already says what memory is for. Keep it from growing into rules about what to write.

## Open questions

- How to search: SQLite full-text search alone, vectors, or both, as OpenClaw does.
- Whether a wiki is worth it for a notes vault, or search plus a small index is enough.
- Does a sync tool handle conflicts when a bot writes to its home while you edit on another device?

## Sources

- Anthropic, [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory): the wiki results above. Their numbers come from their own benchmarks.
- OpenClaw: [memory](https://docs.openclaw.ai/concepts/memory).
- Hermes Agent: [repo](https://github.com/NousResearch/hermes-agent) and [docs](https://hermes-agent.nousresearch.com/docs/).
- Grok Bot: [leaked prompt](https://github.com/asgeirtj/system_prompts_leaks/blob/main/xAI/grok-bot/grok-bot.md).
- Muse: [How Muse remembers](https://lianggou.github.io/2026/11/01/how-muse-remembers.html).
- Vault as memory: [OpenClaw workspace in the vault](https://notesbylex.com/openclaw-the-missing-piece-for-obsidians-second-brain), [Obsidian as agent memory](https://heyhermes.app/guides/obsidian-ai-agent-memory), [Obsidian Sync conflicts](https://obsidian.md/help/sync/troubleshoot).
- Composio, [How always-on bots work](https://www.youtube.com/watch?v=w2daaLZ5VzA): memory as storage, search, and what runs on top.
