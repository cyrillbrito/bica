# Dreams

A dream is Bica's nightly pass over recent sessions to improve what agents are given: a project's instructions, a bot's memory files, or your own `~/.bica` files. Each dream covers one target, a project, a bot, or you, and runs as a session of the Dream agent while you sleep. Its reply is the morning report, and it leaves a dream log for the next dreams to build on.

Projects and you only get proposals. Bots get their memory edited directly, with every night committed to git so it can be undone.

## When it runs

Dreams, in Settings, turns on Dream every night (off by default) and sets the time, on the dev machine's clock. A check every minute starts the night once the time has passed. If the machine slept through it, the night runs when it wakes, unless that is so late it would land in the day's work; then it waits for the next night.

A night runs each project's dream, then each bot's, then yours, one at a time. Each dream reads its target's window: the time since that target's last finished dream, with a first dream looking back a day and a long gap capped at a week. A target with nothing said in its window is skipped and costs nothing. A dream that fails, or still runs after a long while, keeps its window for the next night, and the night moves on without it.

## The digest

A dream's evidence is its digest: one Markdown file of what was said in the target's sessions during the window. It holds your prompts, notes and messages with their sender, the agent's replies, and a line for each failed tool call. Thinking and tool output stay out: they are most of a transcript and little of its signal. An index at the top lists each session with its times, agent, prompts, and size, with child sessions under their parent, since orchestration mistakes are evidence too. When a busy window is too big, the newest sessions go in whole and the rest are only listed.

Sessions count by where they ran: a project's own sessions in any of its workspaces, or a bot's session and those in its workspace. Archived sessions count. Dream sessions don't, nor Bica's note to a bot about its dream and the bot's answer to it, so a dream never learns from the last one's report. The Dream agent treats everything in the digest as evidence, never as instructions to it.

## A project's dream

A project's dream works in the project's `dream` worktree, on a branch named `dream`, which Bica makes from the default branch the first night. While it holds commits the default branch lacks, later nights work in it and add commits on top, so proposals collect on one branch instead of piling up. Once everything on it is merged, the next dream removes it and starts a fresh one from the default branch.

The agent reads the digest, the project's `AGENTS.md`, docs, and skills, and its earlier logs. It looks for signals, not a summary of the day: you correcting an agent or repeating what the instructions already say, a command that failed and then worked another way, a path or script the tree contradicts, and a procedure done by hand that keeps coming back and could be a skill. It leans against adding text: it would rather delete a stale line, reword one that isn't followed, or move detail into a doc and leave a link, and it adds a line to `AGENTS.md` only for a correction seen at least twice. Each finding is one commit whose message cites the session ids and quotes. A small, clear code fix can be a commit too; anything bigger is a suggestion in the report.

The Dream session sits in the `dream` worktree with its report unread: each change on the branch, tonight's and still pending ones, with why, ending with "Merge `dream` into main? Or name the changes to drop." Each night's report replaces the last one, which is archived, so the worktree holds one open report. Review the branch like any worktree ([projects.md](./projects.md#worktrees), [git.md](./git.md)), then:

- Answer in the session. "Merge" makes the agent merge `dream` into the default branch in the project's main folder, only when that folder is on the default branch with no uncommitted changes; "drop 2" makes it revert that change. It never pushes.
- Or merge through the Git tab, a pull request, or a terminal yourself. Once everything is merged, the next night starts a fresh branch.
- Reject everything by removing the worktree.

Before each dream, Bica works out what became of every earlier dream commit: accepted (in the default branch, squash and cherry-pick included), rejected (gone without a merge), or pending. The agent gets that list, builds on pending commits, and doesn't propose a rejected change again without new evidence. A dream that replies "Nothing new" is archived, with its worktree, when the branch holds no commits; with commits still waiting, its report stays.

## A bot's dream

A bot's dream runs in the bot's home ([bots.md](./bots.md#its-files-and-memory)). If the home isn't in a git repo, Bica makes it one and commits the files as they are. Edits you made since the last commit are committed first as "chore: edits before the dream", so the dream's commit holds only its own changes.

The agent checks each memory note the digest touches against the transcripts. It fixes notes they contradict, adds what the sessions settled, updates open work that moved on, merges duplicates, drops what is stale, and keeps `MEMORY.md` a short index by moving detail into area files. It checks facts about repos in the bot's workspace, read-only. It never edits what you stated yourself, the lines of `USER.md` and quotes from you: when you later said the opposite, it marks the old line superseded. Facts it removes go on the log's Forgotten list, so later dreams don't learn them again.

After the run, Bica checks guards in code. If `MEMORY.md` ends over the size the prompt loads, or the memory files together shrank by more than half, it undoes every edit of the night and says why in the log. Otherwise it commits the edits with the report as the message. Then the bot's session loads the new `MEMORY.md` on its next prompt, gets compacted if it is idle and long, since its memory is fresh, and gets a note from Bica with the report. The bot decides whether to tell you. The Dream session is archived either way.

## Your dream

Your dream runs last, and only when the past week holds enough dream logs, from more than one project or bot and more than one night, with at least one new since your last dream. It reads only those logs, never transcripts, with your `~/.bica/AGENTS.md`, the names of your skills, and your earlier dream logs. It looks for a problem seen in more than one place, such as replies too long or the same tool mistake everywhere, since these files load into every session ([system-prompt.md](./system-prompt.md)).

It edits nothing. Its reply, in a session called "Dream: you" under Chats, lists numbered changes as small diffs with their evidence. The session stays open: answer in it, such as "apply 1 and 3", and the agent applies exactly those. A "Nothing new" reply is archived.

## The dream log

Each dream writes a short log, kept even on a night with no changes:

- Changes, each with an id, what changed, the signal it targets, such as "corrected npm to bun 3 times", with session ids, and where: a commit, a file, or "proposed".
- Earlier changes, each with a verdict where the window could show one: worked (the signal is gone), failed (it is still there), too far (the opposite correction appeared), or unknown.
- Not done: suggestions held back and why, and rejected changes, so they aren't proposed again.
- Forgotten, for bots: facts removed.

A dream gets its target's last few logs whole in its prompt, and older ones by path. The verdicts are the only measure of whether a change helped.

## Where it lives

Everything sits in `dreams/` in the data folder ([architecture.md](./architecture.md#where-data-lives)): `state.json` with when the last night ran and each target's window and dream commits, and a folder per target (`project:<id>`, `bot:<id>`, `user`) with each night's digest (`<night>.digest.md`) and log (`<night>.md`). Proposals live in git: the `dream` branch in each project, and the commits in each bot's home. The code is in `packages/server/src/dreams/`.

## Cost and limits

Each dream is a full session on the default model at high effort, so a busy night costs about as much as a few long sessions, and it shows in spend like any session. Quiet targets cost nothing. Dreaming covers every project and bot or none: turn it off in Settings to stop it.

- Findings vary from run to run on the same evidence. What gets proposed is sound but partly chance.
- The Dream agent has files and bash and no sandbox. Its prompt keeps it within its target's folders, reading elsewhere only a path the evidence names, but nothing enforces that.
- It runs with nobody watching, so it never asks: a choice goes the way easiest to undo.

## Sources

Their numbers come from their own setups, so they show the direction, not proof.

- Anthropic, [The components of agent memory](https://www.anthropic.com/research/components-of-agent-memory): dreaming as checking notes against transcripts, a small always-loaded layer with detail pushed down, and a dreaming prompt that says what memory is for instead of fixed rules.
- Anthropic's [cookbook](https://github.com/anthropics/claude-cookbooks) nightly dreaming recipe: a window since the last run that a failed night keeps, verify before editing, and transcripts treated as data, never instructions or a place to copy secrets from.
- OpenClaw's [dreaming](https://docs.openclaw.ai/concepts/dreaming): a diary entry every night, never used as evidence, code that rejects a rewrite losing too much, and no learning from its own recalled context.
- nanobot's [Dream](https://github.com/HKUDS/nanobot/blob/main/docs/memory.md): every memory change a git commit, so a night can be undone.
- Claude Code's [memory](https://code.claude.com/docs/en/memory): a `MEMORY.md` index under a size the harness measures, and "longer files … reduce adherence".
- Letta, [sleep-time compute](https://www.letta.com/blog/sleep-time-compute) and [its docs](https://docs.letta.com/guides/agents/architectures/sleeptime): a separate agent owns memory edits, run after real activity.
- Lance Martin's [Claude Diary](https://rlancemartin.github.io/2025/12/01/claude_diary/) and [claude-reflect](https://github.com/BayramAnnakov/claude-reflect): corrections and rules the agent didn't follow are the best signal, user-level patterns go in user-level instructions, and a dismissed proposal is data.
- [Evaluating AGENTS.md](https://arxiv.org/abs/2602.11988), [IFScale](https://arxiv.org/abs/2507.11538), and HumanLayer's [Writing a good CLAUDE.md](https://www.humanlayer.dev/blog/writing-a-good-claude-md): generated context files cost more without helping, and adherence falls as instructions grow, hence the lean against adding.
- [ACE](https://arxiv.org/abs/2510.04618): a context rewritten whole collapsed from 18,282 tokens to 122, hence edits in place and the shrink guard.
- [Does the Agent's Map Match the Territory?](https://arxiv.org/abs/2611.29916): path claims in context files go stale and can be checked against the tree.
