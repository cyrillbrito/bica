import {
  CompactionEntry,
  LiveDoc,
  type ConversationId,
  type Cursor,
} from '@earendil-works/pi-durable';

import { requestOf } from '@bica/shared/requests';
import {
  SentEntry,
  openRequests,
  type Question,
} from '@bica/shared/transcript';
import { ASK, FormsDoc } from '../tools/ask';
import { context, getHarness } from '../harness';
import { getConversation, listSessions, sessionMeta, summarize } from './store';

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
  // A posted form waits while the session runs too.
  const [reply, waits] = await Promise.all([
    lastReply(conversationId),
    waitingOn(conversationId, s.status === 'waiting'),
  ]);
  return { ...s, reply, waits };
}

/**
 * Each request the session waits on, in a line: its forms' questions with
 * their options, and its approval cards (docs/requests.md). Posted forms
 * always; the rest only while it waits, since a run closes them.
 */
async function waitingOn(id: ConversationId, waiting: boolean) {
  const harness = await getHarness();
  const conversation = await harness.conversation(id, context);
  const [live, page, doc] = await Promise.all([
    harness.snapshot(LiveDoc, id, context),
    // Newest first; an open request is among the last entries.
    waiting ? conversation?.entries({}, 20, undefined, context) : undefined,
    harness.snapshot(FormsDoc, id, context),
  ]);
  const lines: string[] = [];
  for (const form of Object.values(doc?.forms ?? {}))
    if (form.open) {
      if (form.title) lines.push(`Form: ${form.title}`);
      lines.push(...form.questions.map(questionLine));
    }
  const entries = (page?.items ?? []).toReversed();
  const open = openRequests(live, entries, doc?.forms);
  for (const m of entries.flatMap((e) => e.model ?? [])) {
    if (m.role === 'assistant')
      for (const b of m.content)
        if (
          b.type === 'toolCall' &&
          b.name === ASK &&
          open.has(b.id) &&
          !doc?.forms[b.id]
        )
          for (const q of (b.arguments as { questions?: Question[] })
            .questions ?? [])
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

/**
 * A session's last `count` messages, prompts and replies, oldest first,
 * without tool calls.
 */
export async function recentMessages(id: string, count: number) {
  const conversation = await (
    await getHarness()
  ).conversation(Number(id) as ConversationId, context);
  const messages: { from: 'prompt' | 'reply'; text: string }[] = [];
  let cursor: Cursor | undefined;
  // ponytail: looks back at most 1,000 entries.
  for (let pages = 0; pages < 10 && messages.length < count; pages++) {
    const page = await conversation?.entries({}, 100, cursor, context);
    for (const entry of page?.items ?? [])
      for (const m of (entry.model ?? []).toReversed()) {
        if (m.role !== 'assistant' && m.role !== 'user') continue;
        const text = textOf(m.content);
        if (text && messages.length < count)
          messages.push({
            from: m.role === 'user' ? 'prompt' : 'reply',
            text,
          });
      }
    cursor = page?.next;
    if (!cursor) break;
  }
  return messages.toReversed();
}

/**
 * One thing said in a session: a prompt, with its sender's label when it
 * wasn't the user, a reply, or a tool call that failed (its first line).
 */
export type Said = {
  at: number;
  from: 'prompt' | 'reply' | 'failed';
  label?: string;
  text: string;
};

/**
 * What was said in a session from `since` to `until`, oldest first:
 * prompts, notes, and messages, reply text, and failed tool calls, without
 * thinking or tool output. Reads the whole history, compactions included.
 */
export async function transcriptSince(
  id: string,
  since: number,
  until = Infinity,
) {
  const conversation = await (
    await getHarness()
  ).conversation(Number(id) as ConversationId, context);
  const said: Said[] = [];
  let cursor: Cursor | undefined;
  pages: for (;;) {
    // Newest first.
    const page = await conversation?.entries({}, 100, cursor, context);
    for (const entry of page?.items ?? []) {
      const model = entry.model ?? [];
      if (model[0] && model[0].timestamp < since) break pages;
      // Past the window's end, the next window reads it.
      if (model[0] && model[0].timestamp > until) continue;
      // Its summary was written by the model, not said.
      if (CompactionEntry.is(entry)) continue;
      if (SentEntry.is(entry)) {
        said.push({
          at: model[0]?.timestamp ?? 0,
          from: 'prompt',
          label: entry.data.label,
          text: entry.data.text,
        });
        continue;
      }
      for (const m of model.toReversed()) {
        if (m.role === 'toolResult') {
          if (m.isError)
            said.push({
              at: m.timestamp,
              from: 'failed',
              text: `${m.toolName}: ${textOf(m.content).split('\n')[0]}`,
            });
          continue;
        }
        const text = textOf(m.content);
        if (text)
          said.push({
            at: m.timestamp,
            from: m.role === 'user' ? 'prompt' : 'reply',
            text,
          });
      }
    }
    cursor = page?.next;
    if (!cursor) break;
  }
  return said.toReversed();
}

/** Who sent a session's newest prompt: "user", "bica", or a session id. */
export async function lastSender(id: string) {
  return (await sessionMeta(Number(id) as ConversationId))?.lastFrom;
}

async function lastReply(id: ConversationId) {
  const conversation = await (await getHarness()).conversation(id, context);
  // Newest first.
  const page = await conversation?.entries({}, 50, undefined, context);
  for (const entry of page?.items ?? [])
    for (const m of (entry.model ?? []).toReversed())
      if (m.role === 'assistant') {
        const text = textOf(m.content);
        if (text) return text;
      }
  return '';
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
