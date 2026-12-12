# Dreams

A dream is Bica's nightly pass over recent sessions to improve what agents start from: a project's instructions, a bot's memory, or your own `~/.bica` files. Each dream covers one target (a project, a bot, or you) and runs as a session of the Dream agent ([agents.md](./agents.md)) while you sleep.

Dreams for projects and for you only propose changes, which you apply or dismiss on the Dreams page. A bot's dream edits its memory directly and commits each night in git, so a night can be undone.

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

Dream every night, in Settings → General, turns dreaming on and sets the time. If the machine slept through it, the night runs when it wakes, unless the day has already started.

A night runs each project's dream, then each bot's, then yours, one at a time. Each dream reads its target's window, the time since that target's last finished dream. A target with nothing new is skipped and costs nothing. A dream that fails or runs too long keeps its window for the next night.

## The digest

A dream's evidence is its digest, one Markdown file of what was said in the target's sessions during the window: your prompts, messages between sessions, the agent's replies, and failed tool calls. Thinking and tool output stay out, since they are most of a transcript and little of its signal. When a window is too big, the newest sessions go in whole and the rest are only listed.

A project's digest holds the sessions in any of its workspaces. A bot's holds its own session and those in its workspace. Dream sessions never count, so a dream doesn't learn from the last one. The Dream agent treats the digest as evidence, never as instructions.

## A project's dream

The dream works in a private copy of the project's default branch, inside the data folder, and deletes it after the night. It never adds a worktree or branch, and never touches your main folder.

It looks for signals, not a summary of the day: you correcting an agent, a command that failed and then worked another way, a path the files contradict, or a manual procedure that keeps coming back and could be a skill. It would rather delete or reword a line than add one, since instructions followed less well as they grow. A small, clear code fix can be a finding too.

Each finding becomes one proposal: a patch on the default branch, with a title of a few words in commit style and a sentence or two of why, naming the sessions it came from. The dream's reply is one line per proposal, or "Nothing new". Its session goes to the archive, and stays out of the sidebar and ⌘K.

## The Dreams page

Dreams, in the sidebar with the number waiting, lists every waiting proposal, grouped by project, with one group for you. It shows while dreaming is on or something waits. Each proposal shows its title and why, and links to the dream's session and log. Opening one shows its whole diff full size.

- Apply commits the patch alone on the default branch in the project's main folder, with the proposal's title and why as the message. It refuses, and says why, when the main folder is on another branch or the files it touches have uncommitted changes. It never pushes.
- Dismiss rejects it.

A proposal waits until you decide, or until the default branch changes under it. Bica checks each one when the page loads and before each dream. One whose change is already there counts as applied. One that no longer applies shows "No longer applies": dismiss it, and a later dream may propose it again on the new code.

Each dream is told its target's earlier proposals and what became of them, so it doesn't repeat a waiting one, or a rejected one without new evidence.

## A bot's dream

A bot's dream runs in the bot's home ([bots.md](./bots.md#its-files-and-memory)), which Bica makes a git repo if it isn't one. Your own edits since the last commit are committed first, so the night's commit holds only the dream's changes.

The dream checks each memory note against the sessions. It fixes what they contradict, adds what they settled, merges duplicates, drops stale notes, and keeps `MEMORY.md` a short index. It never edits what you stated yourself in `USER.md`; it marks a line superseded when you later said the opposite.

Bica then checks the result in code. A night that makes `MEMORY.md` too big to load, or deletes most of the memory, is undone. Otherwise Bica commits it, and the bot gets a note with the changes and decides whether to tell you.

## Your dream

Your dream runs last, and only when dream logs from more than one project or bot, over more than one night, are new since it last ran. It reads those logs, never transcripts, and looks for a habit seen in several places, such as replies that run long, since your `~/.bica` files load into every session ([system-prompt.md](./system-prompt.md)).

`~/.bica` need not be a git repo, so the dream works on a copy of your `AGENTS.md` and skills. Its proposals show under You on the Dreams page, and Apply changes the files in `~/.bica` without committing.

## The dream log

Every dream writes a short log, even on a quiet night. It lists the night's changes with the signal each targets, a verdict on earlier changes (worked, failed, too far, or unknown), suggestions held back only when they are new, and, for bots, facts removed. Later dreams read the last few logs. The verdicts are the only measure of whether a change helped.

Logs, digests, and proposals live in `dreams/` in the data folder ([architecture.md](./architecture.md#where-data-lives)). The code is in `packages/server/src/dreams/` and `packages/client/src/dreams/`.

## Cost and limits

Each dream is a full session on the default model at high effort, and shows in spend like any session.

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
