import {
  CompactionEntry,
  LiveDoc,
  type ConversationId,
  type Cursor,
  type EntryId,
  type EntryRecord,
} from '@earendil-works/pi-durable';

import {
  ASK,
  questionsOf,
  requestOf,
  type PostedForms,
} from '@bica/shared/requests';
import {
  SentEntry,
  openRequests,
  senderOf,
  statusOf,
  withoutCallWords,
  type Question,
  type Run,
  type Sender,
} from '@bica/shared/transcript';
import { context, getHarness } from '../harness';
import { FormsDoc } from './session-doc';
import { getConversation, listSessions, summarize } from './store';

/**
 * How agents and notes name a session: the title first, which the user
 * knows, then the id, which the tools take.
 */
export function named(s: { id: string; title: string }) {
  return `"${s.title || 'Untitled'}" (session ${s.id})`;
}

/**
 * A session's title, status, last reply, and what it waits on the user for,
 * as an agent, a note, or a call reads it.
 */
export async function readSession(id: string) {
  const { id: conversationId } = await getConversation(id);
  const s = await summarize(conversationId);
  if (!s) throw new Error(`No session ${id}`);
  const live = await (
    await getHarness()
  ).snapshot(LiveDoc, conversationId, context);
  return { ...(await readState(conversationId, live)), ...s };
}

/**
 * The last reply and what waits on the user, with `live` as the run's state;
 * `last`: as the session stood at that entry.
 */
export async function readState(
  id: ConversationId,
  live: Run | undefined,
  last?: EntryId,
) {
  const [page, doc] = await Promise.all([
    (await getConversation(String(id))).entries(
      { maxEntryId: last },
      50,
      undefined,
      context,
    ),
    (await getHarness()).snapshot(FormsDoc, id, context),
  ]);
  const entries = page.items.toReversed();
  const reply = entries
    .flatMap((e) => e.model ?? [])
    .findLast((m) => m.role === 'assistant' && textOf(m.content));
  return {
    status: statusOf(live, entries, doc?.forms),
    reply: reply ? textOf(reply.content) : '',
    waits: waitsIn(live, entries, doc?.forms),
  };
}

/**
 * Each request the session waits on, in a line: its forms' questions with
 * their options, and its approval cards (docs/requests.md).
 */
function waitsIn(
  live: Run | undefined,
  entries: EntryRecord[],
  forms: PostedForms['forms'] = {},
) {
  const lines: string[] = [];
  for (const form of Object.values(forms))
    if (form.open) lines.push(...questionsOf(form.questions).map(questionLine));
  const open = openRequests(live, entries, forms);
  for (const m of entries.flatMap((e) => e.model ?? [])) {
    if (m.role === 'assistant')
      for (const b of m.content)
        if (
          b.type === 'toolCall' &&
          b.name === ASK &&
          open.has(b.id) &&
          !forms[b.id]
        )
          for (const q of questionsOf(b.arguments.questions))
            lines.push(questionLine(q));
    const request =
      m.role === 'toolResult' && open.has(m.toolCallId) && requestOf(m);
    if (request && request !== 'question')
      lines.push(
        `Approval card: ${request.items.map((i) => i.tool ?? i.message).join(', ')}. It hasn't run, and only the user can approve it.`,
      );
  }
  return lines;
}

function questionLine(q: Question) {
  const options = (q.options ?? []).map((o) =>
    o.description ? `${o.label}: ${o.description}` : o.label,
  );
  return `Question: ${q.question}${options.length ? ` (${options.join(' / ')})` : q.type && q.type !== 'choice' ? ` (${q.type})` : ''}`;
}

/** A session's entries, newest first, read a page at a time. */
async function* entriesOf(
  id: string,
  range: { minEntryId?: EntryId; maxEntryId?: EntryId } = {},
) {
  const conversation = await (
    await getHarness()
  ).conversation(Number(id) as ConversationId, context);
  let cursor: Cursor | undefined;
  do {
    const page = await conversation?.entries(range, 100, cursor, context);
    yield* page?.items ?? [];
    cursor = page?.next;
  } while (cursor);
}

/**
 * One thing said in a session: a prompt, with its sender when it wasn't the
 * user, a reply, or a tool call that failed (its first line).
 */
export type Said = {
  at: number;
  from: 'prompt' | 'reply' | 'failed';
  sender?: Sender;
  text: string;
};

/**
 * What was said in a session, newest first, without thinking or tool output.
 * Reads the whole history, compactions included.
 */
async function* saidIn(
  id: string,
  range?: { minEntryId?: EntryId; maxEntryId?: EntryId },
): AsyncGenerator<Said> {
  for await (const entry of entriesOf(id, range)) {
    // Its summary was written by the model, not said.
    if (CompactionEntry.is(entry)) continue;
    for (const m of (entry.model ?? []).toReversed()) {
      const at = m.timestamp;
      const text = textOf(m.content);
      if (m.role === 'user')
        yield {
          at,
          from: 'prompt',
          ...(SentEntry.is(entry)
            ? { sender: entry.data, text: entry.data.text }
            : senderOf(text)),
        };
      else if (m.role === 'assistant' && text)
        yield { at, from: 'reply', text };
      else if (m.role === 'toolResult' && m.isError)
        yield {
          at,
          from: 'failed',
          text: `${m.toolName}: ${text.split('\n')[0]}`,
        };
    }
  }
}

/** A session's last `count` prompts and replies, oldest first. */
export async function recentMessages(id: string, count: number) {
  const messages: Said[] = [];
  for await (const said of saidIn(id)) {
    if (said.from !== 'failed') messages.push(said);
    if (messages.length === count) break;
  }
  return messages.toReversed();
}

/** A session's newest prompt. */
export async function lastPrompt(id: string) {
  for await (const said of saidIn(id)) if (said.from === 'prompt') return said;
}

/** What the user said in a run (runs.ts), oldest first. */
export async function userWords(run: {
  id: string;
  first?: EntryId;
  last?: EntryId;
}) {
  if (!run.first) return '';
  const range = { minEntryId: run.first, maxEntryId: run.last };
  const words: string[] = [];
  for await (const { from, sender, text } of saidIn(run.id, range))
    if (from === 'prompt' && !sender) words.unshift(withoutCallWords(text));
  return words.join('\n\n');
}

/** What was said in a session from `since` to `until`, oldest first. */
export async function transcriptSince(
  id: string,
  since: number,
  until: number,
) {
  const all: Said[] = [];
  for await (const said of saidIn(id)) {
    if (said.at < since) break;
    // Past the window's end, the next window reads it.
    if (said.at <= until) all.push(said);
  }
  return all.toReversed();
}

/** The text of a message's content, without images or tool calls. */
export function textOf(
  content: string | readonly { type: string; text?: string }[],
) {
  return (
    typeof content === 'string'
      ? content
      : content.flatMap((b) => (b.type === 'text' ? b.text : [])).join('\n')
  ).trim();
}

// Per session, and in total: intent, not the whole conversation.
const MAX_PROMPTS = 4;
const MAX_PROMPT_CHARS = 600;
const MAX_SESSIONS = 6;

/** What the user asked agents in this workspace since `since`, for commit messages. */
export async function recentPrompts(cwd: string, since: number) {
  const harness = await getHarness();
  const found = await Promise.all(
    (await listSessions())
      .filter((s) => s.cwd === cwd && !s.archivedAt)
      .slice(0, MAX_SESSIONS * 2)
      .map(async (s) => {
        const conversation = await harness.conversation(
          Number(s.id) as ConversationId,
          context,
        );
        // Newest first.
        const page = await conversation?.entries({}, 60, undefined, context);
        const prompts: string[] = [];
        for (const entry of page?.items ?? []) {
          for (const m of entry.model ?? []) {
            if (m.role !== 'user' || m.timestamp < since) continue;
            const text = textOf(m.content);
            if (text) prompts.push(text.slice(0, MAX_PROMPT_CHARS));
          }
          if (prompts.length >= MAX_PROMPTS) break;
        }
        return { title: s.title, prompts: prompts.reverse() };
      }),
  );
  return found.filter((s) => s.prompts.length).slice(0, MAX_SESSIONS);
}
