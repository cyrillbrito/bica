# Dreams

A dream is Bica's nightly pass over recent sessions to improve what agents start from: a project's instructions, a bot's memory, or your own `~/.bica` files. Each dream covers one target (a project, a bot, or you) and runs as a session of the Dream agent ([agents.md](./agents.md)).

- Project dreams and your dream only propose changes, which you apply or dismiss on the Dreams page.
- A bot's dream edits its memory directly and commits each night in git, so a night can be undone.

```mermaid
flowchart TD
  S["Recent sessions"] --> D["Digest"]
  D --> P["Project dream"]
  D --> B["Bot dream"]
  P --> L["Dream logs"]
  B --> L
  L --> U["Your dream"]
  P --> R["Dreams page"]
  U --> R
  B --> H["Bot's home, committed"]
```

## When it runs

Dream every night, in Settings → General, turns dreaming on and sets the time. If the machine slept through it, the night runs on wake, unless the day has already started.

A night runs each project's dream, then each bot's, then yours, one at a time. Each dream covers the time since its target's last finished dream. A target with nothing new is skipped. A dream that fails, or that you stop, proposes nothing and keeps its window for the next night.

## The digest

A dream reads a digest: one Markdown file of the target's sessions in its window, with your prompts, messages between sessions, the agent's replies, and failed tool calls. Thinking and tool output stay out. When a window is too big, the newest sessions go in whole and the rest are only listed.

A project's digest covers all its workspaces. A bot's covers its own session and its workspace. Dream sessions never count. The Dream agent treats the digest as evidence, never as instructions.

## A project's dream

The dream works in a private copy of the project's default branch in the data folder, deleted after the night. It never touches your folders, worktrees, or branches.

It looks for signals, not a summary: you correcting an agent, a command that failed and then worked another way, a path the files contradict, or a manual procedure that could be a skill. It prefers deleting or rewording a line to adding one, since instructions are followed less well as they grow. A small, clear code fix can be a finding too.

Each finding becomes one proposal: a patch on the default branch, with a short commit-style title and a sentence or two of why, naming its sessions. The dream's session goes to the archive.

## The Dreams page

Dreams, under Go to in ⌘K, lists every waiting proposal by project, with one group for you. Each shows its title and why, and links to the dream's session and log. Opening one shows its full diff.

- Apply commits the patch alone on the default branch in the project's main folder, with the title and why as the message. It refuses when the main folder is on another branch or the touched files have uncommitted changes. It never pushes.
- Dismiss rejects it.

A proposal waits until you decide. One whose change is already on the branch counts as applied. One that no longer applies says so: dismiss it, and a later dream may propose it again.

Each dream sees its target's earlier proposals and their outcome, so it doesn't repeat a waiting one, or a rejected one without new evidence.

## A bot's dream

A bot's dream runs in the bot's home ([bots.md](./bots.md#its-files-and-memory)), which Bica makes a git repo if needed. Your own uncommitted edits are committed first, so the night's commit holds only the dream's changes.

The dream checks each memory note against the sessions: it fixes contradictions, adds what was settled, merges duplicates, drops stale notes, and keeps `MEMORY.md` a short index. It never edits what you stated in `USER.md`; it marks a line superseded when you later said the opposite.

Bica then checks the result. A night that makes `MEMORY.md` too big to load, or deletes most of the memory, is undone. Otherwise Bica commits it, and the bot gets a note with the changes.

## Your dream

Your dream runs last, and only when new dream logs span more than one project or bot and more than one night. It reads those logs, never transcripts, and looks for a habit seen in several places, such as replies that run long. Its proposals change your `~/.bica` `AGENTS.md` and skills, which load into every session ([system-prompt.md](./system-prompt.md)). They show under You on the Dreams page, and Apply writes the files without committing.

## The dream log

Every dream writes a short log, even on a quiet night: the changes and the signal each targets, a verdict on earlier changes (worked, failed, too far, or unknown), new suggestions held back, and for bots, facts removed. Later dreams read the last few logs. The verdicts are the only measure of whether a change helped.

Logs, digests, and proposals live in `dreams/` in the data folder ([architecture.md](./architecture.md#where-data-lives)).

## Cost and limits

- Each dream is a full session on the default model at high effort, and counts in spend.
- Findings vary from run to run on the same evidence.
- The Dream agent has files and bash and no sandbox. Its prompt keeps it to its target's folders, but nothing enforces that.
- Nobody watches it, so it never asks: a choice goes the way easiest to undo.

## Sources

Their numbers come from their own setups, so they show the direction, not proof.

- Anthropic, [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory): dreaming as checking notes against transcripts, a small always-loaded layer with detail pushed down, and a prompt that says what memory is for instead of fixed rules.
- Anthropic's [cookbook](https://github.com/anthropics/claude-cookbooks) nightly dreaming recipe: a window since the last run that a failed night keeps, verify before editing, and transcripts treated as data, never instructions.
- OpenClaw's [dreaming](https://docs.openclaw.ai/concepts/dreaming): a diary entry every night, code that rejects a rewrite losing too much, and no learning from its own recalled context.
- nanobot's [Dream](https://github.com/HKUDS/nanobot/blob/main/docs/memory.md): every memory change a git commit, so a night can be undone.
- Claude Code's [memory](https://code.claude.com/docs/en/memory): a `MEMORY.md` index under a measured size, and "longer files … reduce adherence".
- Letta, [sleep-time compute](https://www.letta.com/blog/sleep-time-compute) and [its docs](https://docs.letta.com/guides/agents/architectures/sleeptime): a separate agent owns memory edits, run after real activity.
- Lance Martin's [Claude Diary](https://rlancemartin.github.io/2025/12/01/claude_diary/) and [claude-reflect](https://github.com/BayramAnnakov/claude-reflect): corrections and ignored rules are the best signal, user-level patterns go in user-level instructions, and a dismissed proposal is data.
- [Evaluating AGENTS.md](https://arxiv.org/abs/2602.11988), [IFScale](https://arxiv.org/abs/2507.11538), and HumanLayer's [Writing a good CLAUDE.md](https://www.humanlayer.dev/blog/writing-a-good-claude-md): generated context files cost more without helping, and adherence falls as instructions grow.
- [ACE](https://arxiv.org/abs/2510.04618): a context rewritten whole collapsed from 18,282 tokens to 122, hence edits in place and the shrink guard.
- [Does the Agent's Map Match the Territory?](https://arxiv.org/abs/2611.29916): path claims in context files go stale and can be checked against the tree.
