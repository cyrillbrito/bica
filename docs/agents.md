# Agents

An agent is what a session runs as, a word Pi Durable, Claude Code, and opencode share. It holds the system prompt ([system-prompt.md](./system-prompt.md)), the model and effort, the extensions with their tools, the skills, and the copies its prompt keeps, such as a bot's memory index. It also holds a voice brief, which tells a [voice call](./voice.md#what-the-voice-is-told) who the voice is and which names to hear.

Bica has three agents. Nobody picks one: Bica sets Bot and Dream itself, and every other session runs as Coding.

- Coding: one task in one workspace, with every tool. A [scheduled](./schedules.md) run is a Coding session whose prompt says nobody watches it.
- Bot: a bot's session, which talks with you about all your work and gets it done through other sessions, with memory in its home ([bots.md](./bots.md)). It has Coding's extensions, [connected apps](./connectors.md) included, and its prompt says what only a bot should do with them.
- Dream: a nightly [dream](./dreams.md) that goes over recent sessions and proposes changes to instructions, or tidies a bot's memory. It has only files and bash, and runs at high effort, since nobody watches it. Its first prompt says what it may change.

An agent holds nothing else. Features around a session look at which agent it runs as:

- [Housekeeping](./bots.md#housekeeping) prunes and compacts bots' sessions while they sit idle.
- The bots feature starts a bot's session in its home, on the model its last session ran on, and passes the bot to the prompt sections, so one agent serves every bot. A Bot session has no side panels, and sessions it starts get the default model.

Each agent is one file, a plain object that names its extensions. Coding is in `packages/server/src/agents/`, Bot and Dream in their features' folders, and all are listed in `packages/server/src/agents/registry.ts`. The browser's labels and descriptions are in `packages/shared/src/agents.ts`.

## Sources

- Pi Durable's per-conversation agent, which `configure()` changes in one commit.
- Agents as data in [Claude Code subagents](https://code.claude.com/docs/en/sub-agents) and [opencode agents](https://opencode.ai/docs/agents/).
