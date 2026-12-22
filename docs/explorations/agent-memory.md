# Agent memory

Ideas for how [bots](../bots.md) remember. Today a bot keeps `MEMORY.md` as an index of open work with linked area notes, and `USER.md` for what it knows about you. It writes to them as it works, and saves and tidies them before each compaction. Nothing shows it how full its files are, and it can't search its past sessions.

## What other bots do

- A capped core. Hermes caps `MEMORY.md` at 2,200 characters, shows how full it is in the prompt, and refuses a write that overflows, so the model merges entries in the same turn. Grok Bot loads only the newest few thousand characters, which users blame for forgotten rules.
- Search over past sessions. Hermes keeps every session in SQLite with full-text search, and tells the bot to search before asking you to repeat yourself.
- Daily notes. OpenClaw appends detail to one file a day, loads none of it, and lets the bot search it.
- No nightly pass. OpenClaw removed its own, and so did Bica: it found little, and nobody read the proposals. Learning in the session that made the mistake works better.

Some users keep the bot's home in their notes vault. They report sync conflicts, memory that drifts without pruning, and the risk that anything in the vault reaches the model.

## What Bica could do

- Search over past sessions as a tool, on the transcripts already in SQLite.
- A fill gauge on `MEMORY.md` and `USER.md` in the prompt, with a write that overflows refused.

Keep the memory prompt short. It already says what memory is for, and shouldn't grow into rules about what to write.

## Open questions

- Is SQLite's full-text search enough, or does it need vectors too, as OpenClaw uses?
- What happens when a bot writes to its home while you edit it on another device?

## Sources

- OpenClaw: [memory](https://docs.openclaw.ai/concepts/memory), and the [request to remove dreaming](https://github.com/openclaw/openclaw/issues/213463).
- Hermes Agent: [repo](https://github.com/NousResearch/hermes-agent) and [docs](https://hermes-agent.nousresearch.com/docs/).
- Grok Bot: [leaked prompt](https://github.com/asgeirtj/system_prompts_leaks/blob/main/xAI/grok-bot/grok-bot.md).
- GitHub, [agentic memory for Copilot](https://github.blog/ai-and-ml/github-copilot/building-an-agentic-memory-system-for-github-copilot/): facts saved while working, chosen over an offline pass.
- Notes vaults as memory: [OpenClaw workspace in the vault](https://notesbylex.com/openclaw-the-missing-piece-for-obsidians-second-brain), [Obsidian Sync conflicts](https://obsidian.md/help/sync/troubleshoot).
