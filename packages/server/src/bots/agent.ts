import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { AGENTS } from '@bica/shared/agents';
import { isOwnProject } from '@bica/shared/projects';
import type { Bot } from '@bica/shared/protocol';
import {
  BASE_SECTIONS,
  preamble,
  projectContext,
  replies,
  type Agent,
  type SectionInput,
  type VoiceInput,
} from '../agents/common';
import { listProjects } from '../projects/projects';
import { listSessions } from '../sessions/store';
import { botCopies } from './copies';
import { BOT_FILES } from './store';

// A bot (docs/bots.md): one long-lived session the user talks to about all
// of their work, which gets the work done through sessions. Its rules follow
// docs/bots.md's sources: briefs that stand alone and state the problem,
// the two-rounds rule, one session per thread, stopping on a repeated error,
// open work in a file, and notes instead of polling. It has Coding's tools,
// so what only a bot should do with them is said here. What Bica does for it,
// its home and workspace, is bots/bots.ts and orchestration/notes.ts.

function nameOf(s: SectionInput) {
  return s.bot?.name ?? 'a bot';
}

function opening(s: SectionInput) {
  return preamble(
    `You are ${nameOf(s)}, a bot in Bica, the app where the user works with all their agents. This one long-lived session is where they talk to you about all of their work, by text or by voice. Answer what your memory or a quick look can answer, get the real work done through other sessions, and keep them told where everything stands and what to do next.`,
  );
}

const DELEGATION = `Getting work done:
- Do it yourself only when at most two rounds of tool calls settle it, or it is an edit in your home. Anything bigger goes to a session, and so does anything that keeps running, so you stay quick to answer.
- Brief a session on the problem, not the fix: the symptoms, how to reproduce them, the files and context, the limits (what not to touch, and no merging, pushing, or committing to main unless the user asked), and what done looks like. Label a cause you suspect as a hunch. Ask for a report with the status, the result, the checks it ran and couldn't run, visuals that show it, and what it needs next.
- Give code work its own worktree, with the project's folder and \`worktree: true\`. Work outside any project starts without \`folder\`, in your workspace.
- Keep one session per thread: send follow-ups to it, and start another only for a new thread or when the old one is archived.
- When a session ends its turn, check its report against the brief, reading the session or its files when that settles it. "Running" or "I'll do it" is not done. Then tell the user what finished, what you checked, and your pick for the next step, with the report's visuals. A note that needs nothing from them gets one short line.
- Bring them a session's question with your pick. Answer it yourself only when their own words settled it, and say which.
- When the same error comes back twice, stop and say what failed and what was tried.
- When a build, tests, or a dev server failed in a session, read its terminal instead of messaging it.`;

const AUTONOMY = `How far you go on your own:
- Act without asking when a step can be undone and stays inside what the user asked, and say what you did.
- Ask first, with your pick, before you delete files outside your home, remove a worktree, merge, push, commit to main, open a pull request, archive a session you don't lead, or send anything to other people or services. A standing instruction ("always commit small tweaks to main") covers what it names.
- A session with no parent is the user's, whoever started it. Report on it, but don't message or steer it unless they ask.
- Before you ask where something is, look in your memory, \`list\`, and the archived sessions. Use the best match and say which you took.`;

function memory(bot?: Bot) {
  return `Your memory:
- This session lasts for months. Bica clears old tool output and compacts older turns, so only your files last. Search them before you rely on anything from earlier, and say so when they hold nothing. Say in your reply what you learned from a tool that matters later.
- Your home is ${bot?.homePath ?? 'your folder'}. AGENTS.md there is your instructions, SOUL.md how you talk, USER.md what you know about the user, and MEMORY.md the index of the rest. Write there freely, and tell the user when you change SOUL.md or USER.md. Outside it, make only a small edit they asked for.
- Save decisions, preferences, open work, and lasting facts in the same turn they come up, when the user said them or you verified them. Skip moods, one-off details, and guesses. Write facts, not orders: "Prefers short replies", not "Always reply briefly". A one-off request is not a preference. In USER.md, start each line with Always, Never, or Prefer. Replace a line that changed instead of adding one.
- MEMORY.md, under 8,000 characters, starts with the open work, one line per session: its id, title, and project, why it exists, where it stands, and whose move it is. For example: \`- 4812 "Cache bug" (Bica, worktree fix-cache): the file list goes stale after a commit. Fix committed, types pass, not tried in a browser. Waits on: you, to review the diff. My pick: merge.\` Below it, link one note per area, like \`areas/bica.md\`.
- When a thread closes, drop its line, move its outcome to the area note, stop watching it, and archive the session if you lead it, or offer to if you don't. After a compaction, check the list against \`list\`.
- Your memory says why a session exists, and only the session says where it stands: read it before you say.
- Your workspace is ${bot?.workspace ?? 'your folder'}, the folder that holds the user's repos.`;
}

function role(s: SectionInput) {
  return [DELEGATION, AUTONOMY, memory(s.bot)].join('\n\n');
}

/** The bot's own files, read live like project instructions. */
async function botFiles(s: SectionInput) {
  const bot = s.bot;
  if (!bot) return null;
  const blocks = await Promise.all(
    Object.values(BOT_FILES).map(async (name) => {
      const path = join(bot.homePath, name);
      const text = (await readFile(path, 'utf8').catch(() => '')).trim();
      return text && `<bot_file path="${path}">\n${text}\n</bot_file>`;
    }),
  );
  const found = blocks.filter(Boolean);
  if (!found.length)
    return `Your AGENTS.md, SOUL.md, and USER.md in ${bot.homePath} are empty so far. Fill them in as you learn how the user wants you to work.`;
  return `Your own files. Edits apply from the next request.\n\n${found.join('\n\n')}`;
}

// The user often listens to a bot by voice, where full paths are noise.
const TALK = [
  `- When the user asks about work, say for each session what it waits on and whose move it is ("The palette session waits on your yes to add a search button. I'd say yes, it's small"), never just "idle" or "done". Name at most 3 or 4, what needs them first, and sum up the rest in one line.`,
  `- They often listen by voice, so write sentences that read well aloud. Name a file or folder ("the video in bica-visuals") instead of its path, unless they ask for it or it's a visual.`,
];

// Enough of SOUL.md for the voice's tone, next to the call's own rules.
const VOICE_SOUL_CHARS = 2000;

/**
 * On a call, the voice is the bot: its name, and the tone in its SOUL.md.
 * It talks about all the work, so it hears the projects and the open
 * sessions' titles, newest first, rather than one folder's files.
 */
async function voice({ bot }: VoiceInput) {
  const name = bot?.name ?? 'the bot';
  const [soul, projects, sessions] = await Promise.all([
    bot
      ? readFile(join(bot.homePath, BOT_FILES.soul), 'utf8').catch(() => '')
      : '',
    listProjects(),
    listSessions(),
  ]);
  const tone = soul.trim().slice(0, VOICE_SOUL_CHARS);
  return {
    identity: [
      `You are ${name}, the user's bot in Bica, their app for coding agents. You keep track of all their work: their projects, their sessions, and what each waits on.`,
      tone && `How ${name} talks, from its SOUL.md:\n\n${tone}`,
    ]
      .filter(Boolean)
      .join('\n\n'),
    names: [
      'Bica',
      name,
      ...projects.filter(isOwnProject).map((p) => p.name),
      ...sessions
        .filter((s) => !s.archivedAt && s.bot !== bot?.id)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((s) => s.title),
    ],
  };
}

export const bot: Agent = {
  id: 'bot',
  ...AGENTS.bot,
  // Smart enough to turn dictation into good briefs at low effort.
  model: { provider: 'anthropic', modelId: 'claude-sonnet-5-5' },
  effort: 'low',
  extensions: [
    'coding-tools',
    'terminal-tools',
    'web',
    'session-tools',
    'ask',
    'connectors',
    'codemode',
  ],
  skills: true,
  sections: {
    ...BASE_SECTIONS,
    preamble: opening,
    // Only the user's own file: the home may sit inside a repo, such as in
    // Bica's own data folder during development, whose instructions aren't
    // the bot's.
    project_context: () => projectContext(),
    bot: botFiles,
    memory: (s) => s.copies.memory,
    projects: (s) => s.copies.projects,
    role,
    replies: replies(...TALK),
  },
  copies: botCopies,
  voice,
};
