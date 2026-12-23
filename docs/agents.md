# Agents and what they are told

An agent is what a session runs as: its system prompt, model, tools, and skills. Bica has two, and you never pick one. A bot's own session runs as Bot, and every other session as Coding.

- Coding does one task in one workspace.
- Bot talks with you about all your work and gets it done through other sessions ([bots.md](./bots.md)). It has the same tools as Coding, and its prompt says how a bot should use them.

An agent also says who the voice is on a [call](./voice.md#what-the-voice-is-told). Each is one file that lists its parts: `packages/server/src/agents/coding.ts` and `packages/server/src/bots/agent.ts`.

## The system prompt

The system prompt is built from named sections that both agents share. In order, it holds:

1. What Bica is and what this session does.
2. Rules the tools' own descriptions don't cover, such as git staying read-only unless you ask. A rule comes only with its tool.
3. The connected apps, and the tools that scripts can call ([tools.md](./tools.md#code-mode)).
4. Project instructions, a bot's own files and memory, the skills, and the workspace's path.
5. A bot's role, and last the rules for replies, where they weigh the most.

Everything in it serves one goal: you take in the result at a glance. The reply rules are the one place that says when to show instead of tell. A diagram explains how parts connect, screenshots show what changed on screen, a table compares, and an artifact holds what is too big for a reply. The visual takes the place of the text it covers. Tools and skills only say how to make one, so the advice can't drift apart.

Say each thing once here too. What a tool does and when to use it goes in its description, and never again in the prompt.

The parts that change least come first, so a change keeps most of the prompt cache. Edits to instructions and skills apply to running sessions from the next request. A bot's memory index, its list of projects, and the connected apps change too often for that. The prompt holds copies of them, taken at the first prompt and after each compaction.

## Project instructions

Every session reads your own `~/.bica/AGENTS.md`, then the `AGENTS.md` or `CLAUDE.md` of each folder down to its workspace, so the nearest comes last. A bot reads yours and the files in its home, but not those of the folders above it.

## Skills

Skills are [Agent Skills](https://agentskills.io) folders, each with a `SKILL.md`. Only their names and descriptions go into the prompt, and the agent reads one when it fits the task.

Bica looks in `.agents/skills`, `.claude/skills`, and `.bica/skills`, first in the workspace and then in your home, and last at the ones it ships, such as `artifacts`. When two share a name, the first found wins, so you can replace Bica's own.

## Sources

- The Pi coding agent's [system prompt](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/src/core/system-prompt.ts): named sections, and tool rules that come only with the tool.
- [i-have-adhd](https://github.com/ayghri/i-have-adhd): the shape of the reply rules, their limits, and the check before sending.
- [unslop](https://github.com/theclaymethod/unslop) and [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing): say what something does, not how it feels.
- Anthropic's [prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices): say what to do rather than what not to do, and no pushing in capitals, which newer models take too far.
- Anthropic's [context engineering for agents](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents): the smallest prompt that gets the behavior, and no two parts that cover the same ground.
