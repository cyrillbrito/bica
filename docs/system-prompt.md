# System prompt and skills

The system prompt is built from named prompt sections that every [agent](./agents.md) shares, as in the Pi coding agent. Edits apply to running sessions.

The sections that change least come first, so a change keeps most of the prompt cache. For the same reason, a bot's memory index and project list, and the connected apps, are copies taken at a session's first prompt and after each compaction.

1. What Bica is and what this session does.
2. The tools the session has, one line each, with their rules, such as git staying read-only unless asked. A session without a tool gets neither.
3. The connected apps and how to reach them ([connectors.md](./connectors.md)), then the tools code mode scripts can call. Enabled [MCP servers](./mcp.md) appear as short namespace descriptions, never their schemas, configuration, or credentials.
4. Project instructions: your `~/.bica/AGENTS.md`, then the `AGENTS.md` or `CLAUDE.md` of each folder down to the workspace, then a bot's memory index and project list, the skills, where [artifacts](./artifacts.md) live, and the workspace's path. In place of folder instructions, a [bot](./bots.md) gets its own `AGENTS.md`, `SOUL.md`, and `USER.md`, read live from its home.
5. Rules shared by kind, such as a bot's rules for delegating and for keeping memory.
6. The agent's own role.
7. Shared reply rules and the agent's own reply guidance.

## Skills

Skills are Agent Skills folders, each with a `SKILL.md`. Only their names and descriptions go into the system prompt, and the agent reads a skill when it fits.

- Bica looks in the workspace's `.agents/skills`, `.claude/skills`, and `.bica/skills`, then the same folders in your home, then the skills Bica ships, such as `artifacts`.
- On a name clash the workspace wins, and Bica's own lose to any other.

This repo's own skills are added with the [skills](https://skills.sh) CLI, as `AGENTS.md` describes, and `bunx skills update -p` refreshes them.

## Sources

- The Pi coding agent's [system prompt](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/src/core/system-prompt.ts): named sections, and tool rules that come only with the tool.
- [i-have-adhd](https://github.com/ayghri/i-have-adhd): the shape of the reply rules, the limits, and the check before sending.
- [caveman](https://github.com/JuliusBrussee/caveman): answer first and cut ceremony.
- [unslop](https://github.com/theclaymethod/unslop) and Wikipedia's [Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing): say what something does, not how it feels.
- The [Codex system prompt](https://github.com/openai/codex/blob/main/codex-rs/core/prompt.md): short flat lists ordered by importance.
- Anthropic's [prompting best practices](https://docs.claude.com/en/docs/build-with-claude/prompt-engineering/claude-4-best-practices): say what to do rather than what not to do, and repeat a short reminder near the end.
