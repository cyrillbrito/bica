import { mkdir, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import { AGENTS } from '@bica/shared/agents';
import type { SessionSummary } from '@bica/shared/protocol';
import { transcriptSince, type Said } from '../sessions/read';

// A dream's evidence: what was said in the sessions of its window, as one
// Markdown file the agent reads with its file tools. Only what people and
// agents said, and which tool calls failed: thinking and tool output are
// most of a transcript and little of its signal.

// About 50k tokens: a heavy day fits, and the agent still has room to work.
const MAX_CHARS = 200_000;

type Read = { s: SessionSummary; said: Said[]; size: number };

/**
 * What Bica's note about a bot's dream starts with. The note and the bot's answer
 * to it are left out of the next digest, so a dream doesn't learn from the
 * last one's report.
 */
export const DREAM_NOTE = "Tonight's dream";

/**
 * Writes the digest of `sessions` since `since` to `path`. Sessions with
 * nothing said in the window are left out; returns how many are in, so a
 * target with none gets no dream.
 */
export async function writeDigest(
  path: string,
  name: string,
  sessions: SessionSummary[],
  since: number,
  now: number,
) {
  const read: Read[] = [];
  for (const s of sessions) {
    const said = withoutDreamNotes(await transcriptSince(s.id, since, now));
    if (!said.some((x) => x.from !== 'failed')) continue;
    read.push({ s, said, size: said.reduce((n, x) => n + x.text.length, 0) });
  }
  if (!read.length) return 0;

  // Newest sessions first get whole; the rest are named in the index only.
  const whole = new Set<string>();
  let total = 0;
  for (const r of read.toSorted((a, b) => b.s.updatedAt - a.s.updatedAt)) {
    if (whole.size && total + r.size > MAX_CHARS) continue;
    whole.add(r.s.id);
    total += r.size;
  }

  const ordered = grouped(read);
  const left = read.length - whole.size;
  const lines = [
    `# Sessions of ${name}, ${stamp(since)} to ${stamp(now)}`,
    '',
    `${read.length} session${read.length > 1 ? 's' : ''}. Each shows what the user and other senders said, the agent's replies, and its failed tool calls (✗), without thinking or tool output.${left ? ` ${left} older one${left > 1 ? 's are' : ' is'} too long to include and only listed below.` : ''}`,
    '',
    '## Index',
    '',
    ...ordered.map(({ r, depth }) => indexLine(r, depth, whole.has(r.s.id))),
  ];
  for (const { r } of ordered) {
    if (!whole.has(r.s.id)) continue;
    lines.push('', `## ${r.s.title || 'Untitled'} (session ${r.s.id})`);
    for (const x of r.said) {
      if (x.from === 'failed') {
        lines.push('', `✗ ${x.text}`);
        continue;
      }
      const who = x.from === 'reply' ? 'Agent' : (x.label ?? 'User');
      lines.push('', `### ${time(x.at)} ${who}`, '', x.text);
    }
  }
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${lines.join('\n')}\n`);
  return read.length;
}

/** `said` without dream notes, each with what followed it up to the next prompt. */
function withoutDreamNotes(said: Said[]) {
  let skip = false;
  return said.filter((x) => {
    // A note has a label, and notes that pile up merge into one.
    if (x.from === 'prompt') skip = !!x.label && x.text.includes(DREAM_NOTE);
    return !skip;
  });
}

/** Each session after its parent, a child indented under it. */
function grouped(read: Read[]) {
  const byId = new Map(read.map((r) => [r.s.id, r]));
  const out: { r: Read; depth: number }[] = [];
  const visit = (r: Read, depth: number) => {
    out.push({ r, depth });
    for (const c of read)
      if (c.s.parent === r.s.id && c !== r) visit(c, depth + 1);
  };
  const byStart = read.toSorted((a, b) => a.said[0]!.at - b.said[0]!.at);
  for (const r of byStart)
    if (!r.s.parent || !byId.has(r.s.parent)) visit(r, 0);
  return out;
}

function indexLine({ s, said, size }: Read, depth: number, whole: boolean) {
  const prompts = said.filter((x) => x.from === 'prompt').length;
  const failed = said.filter((x) => x.from === 'failed').length;
  const parts = [
    `${stamp(said[0]!.at)} to ${time(said.at(-1)!.at)}`,
    AGENTS[s.agent].label,
    `${prompts} prompt${prompts === 1 ? '' : 's'}`,
    ...(failed ? [`${failed} failed tool call${failed > 1 ? 's' : ''}`] : []),
    size < 1000 ? `${size} chars` : `${Math.round(size / 1000)}k chars`,
    ...(s.parent ? [`child of session ${s.parent}`] : []),
    ...(s.archivedAt ? ['archived'] : []),
    ...(whole ? [] : ['not included']),
  ];
  return `${'  '.repeat(depth)}- Session ${s.id}, "${s.title || 'Untitled'}": ${parts.join(', ')}`;
}

function pad(n: number) {
  return String(n).padStart(2, '0');
}

/** Local `HH:MM`. */
function time(at: number) {
  const d = new Date(at);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Local `YYYY-MM-DD HH:MM`. */
function stamp(at: number) {
  return `${localDate(at)} ${time(at)}`;
}

/** Local `YYYY-MM-DD`: a dream's night, and its files' names. */
export function localDate(at: number) {
  const d = new Date(at);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
