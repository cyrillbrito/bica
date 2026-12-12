# Agents

An agent is what goes into a session: its system prompt, its model and effort, its extensions with their tools, its skills, the copies its prompt keeps, such as a bot's memory index, and its voice brief, which tells a [voice call](./voice.md#what-the-voice-is-told) who the voice is and which names to hear. Every session runs as one agent. Pi Durable uses the same word for the bundle a conversation runs with, and so do Claude Code, opencode, and eve.

- Coding: one task in one workspace, with every tool. The default.
- Bot: a bot's session, which talks with you about all your work and gets it done through sessions, with memory in its home ([bots.md](./bots.md)). It has Coding's extensions, [connected apps](./connectors.md) included, and its prompt says what only a bot should do with them.
- Dream: a nightly [dream](./dreams.md), which goes over recent sessions and proposes changes to a project's instructions or your own files, or tidies a bot's memory. It has only files and bash, no `ask`, session, or terminal tools, and runs at high effort, since nobody watches it. What it may change comes in its first prompt, which differs by what it dreams about.

An agent holds nothing else. What Bica does around a session is a feature of its own that looks at which agent the session runs as:

- [Housekeeping](./bots.md#housekeeping) prunes and compacts bots' sessions while they sit idle.
- The bots feature starts a bot's session as Bot in its home, on the model its last session ran on, and passes the bot to the prompt sections, so one agent serves every bot with its own name, files, and workspace. A Bot session has no side panels, and sessions it starts get the default model, not its own.

Nobody picks an agent: Bica sets Bot and Dream itself, and every other session runs as Coding. A [scheduled](./schedules.md) run is a Coding session whose prompt says nobody watches it.

Each agent is one file, a plain object that names its extensions: Coding in `packages/server/src/agents/`, Bot and Dream in their features' folders, all listed in `packages/server/src/agents/registry.ts`. `packages/server/src/agents/extensions.ts` installs the extensions behind the names at startup, and a session picks its agent's from Pi Durable's registry by name. Its system prompt fills the shared prompt sections ([system-prompt.md](./system-prompt.md)). The browser's half, each agent's label and description, is `packages/shared/src/agents.ts`.

## Sources

- Pi Durable's per-conversation agent, which `configure()` changes in one commit.
- Agents as data in [Claude Code subagents](https://code.claude.com/docs/en/sub-agents) and [opencode agents](https://opencode.ai/docs/agents/).
