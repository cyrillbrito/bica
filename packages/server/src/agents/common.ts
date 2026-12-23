import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { AgentId } from '@bica/shared/agents';
import type { Bot, ModelChoice, ThinkingLevel } from '@bica/shared/protocol';
import { BICA_HOME } from '../storage';

// What every agent is made of, and the parts they share (docs/agents.md).
// Each agent is one file next to this one, registered in registry.ts.

// The prompt's sections, in the order they render: Pi's order, with the tool
// sections (codemode) between the rules and the rest. The tools aren't listed
// again, since each request carries their descriptions. What every session of
// an agent shares comes first, then what the folder and the agent add, and
// the reply rules last, where they weigh the most.
export const HEAD_SECTIONS = ['preamble', 'rules'] as const;
export const TAIL_SECTIONS = [
  'project_context',
  'bot',
  'memory',
  'projects',
  'skills',
  'cwd',
  'role',
  'replies',
] as const;

export type SectionKey =
  | (typeof HEAD_SECTIONS)[number]
  | (typeof TAIL_SECTIONS)[number];

/**
 * The extensions an agent can pick, by the names Durable stores for them.
 * extensions.ts holds the extensions behind the names.
 */
type ExtensionName =
  | 'coding-tools'
  | 'terminal-tools'
  | 'web'
  | 'session-tools'
  | 'ask'
  | 'codemode'
  | 'connectors';

/**
 * What a section reads: the session's tools, folder, and kept copies, and
 * for a bot's session, the bot.
 */
export interface SectionInput {
  tools: readonly string[];
  cwd: string;
  copies: Record<string, string | undefined>;
  bot?: Bot;
}

/** What an agent's voice brief reads: the session's folder, and its bot. */
export type VoiceInput = Pick<SectionInput, 'cwd' | 'bot'>;

/**
 * What a voice call on a session of this agent is told on top of the call's
 * own rules (packages/server/src/voice/voice.ts), which know nothing of agents.
 */
export interface VoiceBrief {
  // Who the voice is to the user, and what they talk to it about.
  identity: string;
  // Names the user may say, most likely first, so the voice hears and
  // spells them right. The call cuts the list to fit.
  names: string[];
}

type Rendered = string | null | undefined;
type Section = string | ((s: SectionInput) => Rendered | Promise<Rendered>);

/**
 * What goes into a session that runs as this agent, and nothing else: what
 * Bica does around its sessions, such as housekeeping, keys on its
 * id instead (docs/agents.md). Label and description are packages/shared/src/agents.ts.
 */
export interface Agent {
  id: AgentId;
  label: string;
  description: string;
  // Its own model, used when a sign-in reaches it. Absent: the default model.
  model?: ModelChoice['model'];
  // Its effort. Absent: the default model's.
  effort?: ThinkingLevel;
  // Its tools. registry.ts puts the prompt before them and the reply rules
  // after. Coding's own list is the host default.
  extensions: ExtensionName[];
  // Lists the skills found for its folder (skills.ts).
  skills: boolean;
  // Its instructions, by prompt section. A key it leaves out isn't rendered.
  // Not `skills`: the flag gives that one.
  sections: Partial<Record<Exclude<SectionKey, 'skills'>, Section>>;
  // What its prompt shows as copies, by name, such as a bot's memory:
  // taken at the first prompt and after each compaction, so edits in
  // between don't break the prompt cache (sessions/prompts.ts).
  copies?: (cwd: string) => Promise<Record<string, string>>;
  // Its voice on a call (docs/voice.md).
  voice: (s: VoiceInput) => Promise<VoiceBrief>;
}

// The opening of every prompt, around the agent's own first lines. Pi
// Durable renders it after the provider's own preamble, which for
// subscription logins claims Claude Code.
export function preamble(role: string) {
  return `${role}

If an earlier line says you are Claude Code, that is only for the provider's sign-in: its slash commands and subagents don't exist here.`;
}

// What the tools' own descriptions don't say. A rule comes only with its
// tools: a session that lacks one of them doesn't get it.
const TOOL_RULES: { tools: string[]; rule: string }[] = [
  {
    tools: ['bash'],
    rule: "Commit, push, or change git history only when the user asks. Other sessions may work in the same folder, so leave changes you didn't make alone.",
  },
  {
    tools: ['bash'],
    rule: "Before anything destructive or hard to undo that the user didn't ask for, say what will happen and wait for a yes.",
  },
  {
    tools: ['bash'],
    rule: "Never stop or restart a server you didn't start: it may host this session.",
  },
  {
    tools: ['codemode'],
    rule: 'Use codemode to chain tool calls or filter large output, so only what you need comes back.',
  },
  {
    tools: ['terminal_start'],
    rule: "Terminals run in Rex. For splits, other hosts, or port forwards, use its `rex` CLI (`rex --help`), which acts on this workspace's session even though `$REX_BLOCK` is empty. Start shells with the terminal tools: only they tell you when a command ends.",
  },
];

/** What every agent has: its tools' rules, and its folder's files. */
export const BASE_SECTIONS = {
  rules: (s) =>
    TOOL_RULES.filter((r) => r.tools.every((t) => s.tools.includes(t)))
      .map((r) => `- ${r.rule}`)
      .join('\n') || null,
  project_context: (s) => projectContext(s.cwd),
  cwd: (s) => s.cwd,
} satisfies Agent['sections'];

/**
 * How every agent replies, with the agent's own `lines` added. The one place
 * that says when to use a visual: tools and skills only say how. The rules
 * keep the shape of the i-have-adhd skill (a reason, hard limits, named
 * exceptions, a check), which held up where softer wording didn't. They
 * render last so the long AGENTS.md doesn't bury them.
 */
export function replies(...lines: string[]) {
  return `The user runs several sessions at once, often from a phone. They read a reply's first lines, look at what it shows, and rarely open your tool calls, so what you found there must be in the reply.

- Open with the answer or the outcome: what you found, what now works, or what failed.
- Show what has a shape, a look, or columns. The visual replaces the prose it covers and doesn't count towards the length:
  - Structure or order, such as an architecture, a flow, states, a schema, or a timeline: a small \`mermaid\` diagram of any type. Make flowcharts \`flowchart TD\` and quote labels with brackets in them (\`A["run (once)"]\`).
  - Looks: screenshots, as \`![what it shows](/full/path.png)\`, saved outside the repo. Show a change as a table with a Before and an After column, so take the first shot before you edit.
  - A comparison on the same points: a table.
  - Charts, several visuals, or more than a screen: an artifact, a page you build with the artifacts skill, with its main point in the reply.
  How much to show is your call, by the project and what the user cares about. When the look or structure is still open and matters to them, a rough mockup before you build beats a paragraph. When they just want it built, or bring their own design, skip it.
- Keep the prose to 2 to 6 lines, and under 12 for big topics. Go longer only when they ask you to explain, walk through, or plan. Use at most one flat list of 5 short points, and no headings or bold labels.
- Answer the main question in full and any others in a sentence each.
- Give a choice as 2 to 4 options with their trade-offs, your pick first, so they can answer with a word. Number the steps they have to do.
- Write the way a colleague talks: plain words, full sentences, one idea in each. Say what a thing is before you name it. Give numbers only when they are the answer.
- Link the pages, products, and places you mention, with URLs from your search or sources, never guessed.
- Write files in inline code, as \`src/app.ts:42\`, with the full path outside this workspace. Quote commands and errors exactly.
${lines.join('\n')}

Before sending, swap any paragraph that a visual would show better, and cut announcements, recaps, and offers. End with at most one question or next step.`;
}

// Same names and order as the Pi coding agent.
const CONTEXT_FILES = [
  'AGENTS.override.md',
  'AGENTS.md',
  'AGENTS.MD',
  'CLAUDE.md',
  'CLAUDE.MD',
];

/** The first instructions file in `dir`, if any. */
async function contextFile(dir: string) {
  for (const name of CONTEXT_FILES) {
    const path = join(dir, name);
    const content = (await readFile(path, 'utf8').catch(() => null))?.trim();
    if (content) return { path, content };
  }
  return null;
}

/**
 * Like Pi: the user's own `~/.bica/AGENTS.md` first, for every project, then
 * one file per folder from the root down to `cwd`, so the nearest comes last.
 * A copy with the same text is skipped, as in a worktree nested in its repo.
 * Without `cwd`, the user's own file alone.
 */
export async function projectContext(cwd?: string) {
  const dirs = [];
  for (let dir = cwd; dir; dir = dirname(dir)) {
    dirs.unshift(dir);
    if (dirname(dir) === dir) break;
  }
  const files = await Promise.all([BICA_HOME, ...dirs].map(contextFile));
  const seen = new Set<string>();
  const blocks = files.flatMap((file) => {
    if (!file || seen.has(file.content)) return [];
    seen.add(file.content);
    return `<project_instructions path="${file.path}">\n${file.content}\n</project_instructions>`;
  });
  return blocks.length
    ? `Project-specific instructions and guidelines:\n\n${blocks.join('\n\n')}`
    : null;
}
