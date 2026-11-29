// The first prompt of each kind of dream (dreams.ts). Short on purpose:
// fixed rules for what to record hurt strong models, so each says what the
// instructions it improves are for, what counts as evidence, and which way
// to lean, and leaves the judgment to the agent.

/** What every dream gets, whatever it dreams about. */
export interface DreamInput {
  name: string;
  night: string;
  digest: string;
  log: string;
  // The earlier dream logs of this target, as dreams.ts lists them.
  logs: string;
}

export interface ProjectInput extends DreamInput {
  branch: string;
  // The default branch the dream branch is compared with.
  base: string;
  // Each earlier dream commit with what became of it, a line each.
  outcomes: string[];
}

function logFormat(log: string, night: string) {
  return `Write the dream log to \`${log}\`, short, in this shape, even on a night with no changes:

\`\`\`
# <name>, ${night}
<one line: the window and how many sessions you read>

## Changes
- ${night}-1: what changed. Signal: what it targets, with session ids, such as "corrected npm to bun 3 times: 123, 456". Where: the commit's short sha.

## Earlier changes
- <id>: worked (the signal is gone), failed (still there), too far (the opposite correction appeared), or unknown.

## Not done
- Suggestions held back and why, and rejected changes, so they aren't proposed again.
\`\`\``;
}

/**
 * A project's dream: proposals to its instructions, as commits on the
 * standing dream branch the user merges from.
 */
export function projectPrompt(p: ProjectInput) {
  return `Dream for ${p.name}, night of ${p.night}.

Agents in this project start each session from its instructions: \`AGENTS.md\`, the docs and skills it points to. Every always-loaded line costs attention in every session, and long files are followed less well. Tonight, use what happened in recent sessions to make those instructions more accurate, and shorter where you can. Your changes are proposals: this folder is the \`${p.branch}\` worktree, and the user merges what they want. Commit on this branch as below; the user asked for that.

## Evidence

- The digest of recent sessions: \`${p.digest}\`. Start from its index, then read the sessions that look like they hold signals.
- The project's \`AGENTS.md\`, its docs index, and its skills, as they are in this folder.
- Earlier dream commits and what became of them: accepted (merged), rejected (dropped without a merge), or pending (still on this branch, not reviewed yet):
${p.outcomes.length ? p.outcomes.map((o) => `  - ${o}`).join('\n') : '  - None yet.'}
- Earlier dream logs:
${p.logs || 'None yet.'}

Look for signals, not a summary of the day:
- The user correcting an agent, or repeating something the instructions already say: that rule isn't being followed.
- A command that failed, then worked another way; a check that failed.
- A path, command, or script the instructions name that the tree contradicts. Check these with commands.
- A procedure done by hand that worked and keeps coming back: a skill, with what failed first and how it was checked.
- For each earlier change, whether the signal it targeted is gone.

## Changes

- Lean against adding text. Prefer deleting a stale line, rewording one that isn't followed, or moving detail into a doc or skill and leaving a link. Add a line to \`AGENTS.md\` only for a correction seen at least twice.
- One commit per finding. The message says what changed and why, then the evidence: session ids and the exact lines quoted from the digest.
- A fix to the project's code only when the evidence is clear and the change small; anything bigger is a suggestion in your reply.
- Run the project's checks if they're quick.
- Pending commits are still waiting for review: build on them, or revert one tonight's evidence shows was wrong. Don't propose a rejected change again unless new evidence says otherwise, and then say so.
- No change is a fine outcome when nothing qualifies.

${logFormat(p.log, p.night)}

## Reply

The report holds what each commit changes and why; the net line change of always-loaded files (\`git diff --stat ${p.base}...HEAD\`); the suggestions you didn't make; and the verdicts on earlier changes. If you made no commit and have nothing to suggest, reply exactly "Nothing new".`;
}
