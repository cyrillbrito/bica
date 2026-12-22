import type { JsonValue } from '@earendil-works/chord/json';
import {
  InboxDoc,
  LiveDoc,
  type ConversationId,
} from '@earendil-works/pi-durable';

import {
  AnswerEntry,
  DISMISSED,
  SKIPPED,
  answerText,
  requestOf,
  type Answer,
  type Form,
  type Question,
  type RequestDetails,
} from '@bica/shared/requests';
import { openRequests } from '@bica/shared/transcript';
import { context, getHarness } from '../harness';
import { saveSecret } from '../secrets/secrets';
import { send } from './prompts';
import { FormsDoc } from './session-doc';
import { getConversation, sessionMeta } from './store';

/*
 * Answers to requests given on their cards (docs/requests.md). An answer is
 * a prompt: the feature that made the request turns the choice into what
 * the model reads, such as an approved call's result, and the transcript
 * folds it into the card. A form's secret fields are saved here and never
 * reach the prompt.
 */

type Answered = { text: string; label: string };
type Handler = (answer: {
  request: RequestDetails;
  // The whole tool result's details, with what the feature kept for later.
  details: JsonValue;
  value: string;
}) => Promise<Answered>;

const handlers = new Map<RequestDetails['kind'], Handler>();

/** Who turns an answer to requests of `kind` into the prompt. */
export function onAnswer(kind: RequestDetails['kind'], handler: Handler) {
  handlers.set(kind, handler);
}

// A second click or tab would run an approved call twice.
const answering = new Set<string>();

async function once<T>(session: string, call: string, task: () => Promise<T>) {
  const key = `${session}:${call}`;
  if (answering.has(key)) throw new Error('That is being answered already');
  answering.add(key);
  try {
    return await task();
  } finally {
    answering.delete(key);
  }
}

export function answerRequest(
  session: string,
  call: string,
  value: string,
  secrets: Record<string, string> = {},
) {
  return once(session, call, async () => {
    const { id, form, result } = await openRequest(session, call);
    if (form) {
      await answerForm(session, call, form, value, secrets);
      await closeForm(id, call);
      return;
    }
    const request = result && requestOf(result);
    if (!request) throw new Error('That is no longer open');
    const handler = handlers.get(request.kind);
    if (!handler) throw new Error(`Nothing answers ${request.kind} requests`);
    const { text, label } = await handler({
      request,
      details: (result.details ?? null) as JsonValue,
      value,
    });
    await send(session, { from: 'user', text, answer: { call, value, label } });
  });
}

/** Closes a form unanswered, and tells the agent so. */
export function dismissRequest(session: string, call: string) {
  return once(session, call, async () => {
    const { id, form } = await openRequest(session, call);
    if (!form) throw new Error('That is no longer open');
    await send(session, {
      from: 'user',
      text: `I dismissed your form ${formName(form)} without answering it.`,
      answer: { call, value: DISMISSED, label: 'Dismissed' },
    });
    await closeForm(id, call);
  });
}

/**
 * Sends a form's answers as a prompt: `value` is a JSON array of strings,
 * one per question. Secret fields come apart, by variable name, and are
 * saved instead; the prompt says only where.
 */
async function answerForm(
  session: string,
  call: string,
  form: Form,
  value: string,
  secrets: Record<string, string>,
) {
  const given = parseAnswers(value);
  const saved: string[] = [];
  const answers: string[] = [];
  for (const [i, q] of form.questions.entries()) {
    if (q.type === 'secret') {
      const secret = q.name ? secrets[q.name] : undefined;
      if (q.name && secret) {
        await saveSecret(q.name, secret);
        saved.push(q.name);
        answers.push(`Saved as $${q.name}`);
      } else answers.push(SKIPPED);
      continue;
    }
    answers.push(given[i]?.slice(0, MAX_ANSWER) ?? '');
  }
  const label = answerText(form.questions, answers);
  const note = saved.length
    ? `\n\n${saved.map((n) => `$${n}`).join(', ')} ${saved.length === 1 ? 'is' : 'are'} set in your bash commands. You never see the value.`
    : '';
  await send(session, {
    from: 'user',
    text: `My answers to your form ${formName(form)}:\n${label}${note}`,
    answer: { call, value: '', label },
  });
}

const MAX_ANSWER = 20_000;

function parseAnswers(value: string): string[] {
  try {
    const list: unknown = JSON.parse(value);
    if (Array.isArray(list))
      return list.map((a) => (typeof a === 'string' ? a : ''));
  } catch {}
  throw new Error('A form takes its answers as a list');
}

function formName(form: { questions: Question[] }) {
  return `"${form.questions[0]?.question || 'untitled'}"`;
}

async function closeForm(id: ConversationId, call: string) {
  await (
    await getHarness()
  ).commit(async (tx) => {
    const form = (await tx.doc(FormsDoc, id)).forms[call];
    if (form) form.open = false;
  }, context);
}

/** A request the session still waits on: its form, or its call's result. */
async function openRequest(session: string, call: string) {
  const conversation = await getConversation(session);
  const { id } = conversation;
  const harness = await getHarness();
  const [inbox, live, doc, meta, page] = await Promise.all([
    harness.snapshot(InboxDoc, id, context),
    harness.snapshot(LiveDoc, id, context),
    harness.snapshot(FormsDoc, id, context),
    sessionMeta(id),
    // Newest first; an open request is among the last entries.
    conversation.entries({}, 50, undefined, context),
  ]);
  // An answer held back by Stop: another would run an approved call twice.
  const queued = inbox?.items.some(
    ({ entry }) =>
      entry?.kind === AnswerEntry.kind && (entry.data as Answer).call === call,
  );
  if (queued)
    throw new Error(
      'You answered that. The agent reads it with your next prompt',
    );
  const entries = page.items.toReversed();
  if (!openRequests(live, entries, doc?.forms, meta?.forkedAt).has(call))
    throw new Error('That is no longer open');
  const result = entries
    .flatMap((entry) => entry.model ?? [])
    .filter((m) => m.role === 'toolResult')
    .find((m) => m.toolCallId === call);
  return { id, form: doc?.forms[call], result };
}
