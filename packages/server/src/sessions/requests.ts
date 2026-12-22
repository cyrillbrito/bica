import type { JsonValue } from '@earendil-works/chord/json';
import {
  InboxDoc,
  LiveDoc,
  type ConversationId,
} from '@earendil-works/pi-durable';
import type { ToolResultMessage } from '@earendil-works/pi-ai';

import {
  AnswerEntry,
  DISMISSED,
  SKIPPED,
  answerText,
  questionsOf,
  requestOf,
  type Answer,
  type Question,
  type RequestDetails,
} from '@bica/shared/requests';
import { openRequests } from '@bica/shared/transcript';
import { context, getHarness } from '../harness';
import { saveSecret } from '../secrets/secrets';
import { send } from './prompts';
import { FormsDoc } from './session-doc';
import { getConversation } from './store';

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
    const conversation = await getConversation(session);
    const posted = await postedForm(conversation.id, call);
    if (posted) {
      const questions = questionsOf(posted.questions);
      await answerForm(session, call, { ...posted, questions }, value, secrets);
      await closeForm(conversation.id, call);
      return;
    }
    const open = await openCall(session, call);
    const request = requestOf(open.result);
    if (request === 'question') {
      const questions = questionsOf(open.args.questions);
      await answerForm(session, call, { questions }, value, secrets);
      return;
    }
    if (!request) throw new Error('That is no longer open');
    const handler = handlers.get(request.kind);
    if (!handler) throw new Error(`Nothing answers ${request.kind} requests`);
    const { text, label } = await handler({
      request,
      details: (open.result.details ?? null) as JsonValue,
      value,
    });
    await send(session, { from: 'user', text, answer: { call, value, label } });
  });
}

/** Closes a posted form unanswered, and tells the agent so. */
export function dismissRequest(session: string, call: string) {
  return once(session, call, async () => {
    const conversation = await getConversation(session);
    const form = await postedForm(conversation.id, call);
    if (!form) throw new Error('That is no longer open');
    await send(session, {
      from: 'user',
      text: `I dismissed your form ${formName(form)} without answering it.`,
      answer: { call, value: DISMISSED, label: 'Dismissed' },
    });
    await closeForm(conversation.id, call);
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
  form: { questions: Question[]; at?: number },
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
  const intro = form.at ? `My answers to your form ${formName(form)}:\n` : '';
  const note = saved.length
    ? `\n\n${saved.map((n) => `$${n}`).join(', ')} ${saved.length === 1 ? 'is' : 'are'} set in your bash commands. You never see the value.`
    : '';
  await send(session, {
    from: 'user',
    text: `${intro}${label}${note}`,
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

async function postedForm(id: ConversationId, call: string) {
  const doc = await (await getHarness()).snapshot(FormsDoc, id, context);
  const form = doc?.forms[call];
  if (form && !form.open) throw new Error('That is no longer open');
  return form;
}

async function closeForm(id: ConversationId, call: string) {
  await (
    await getHarness()
  ).commit(async (tx) => {
    const form = (await tx.doc(FormsDoc, id)).forms[call];
    if (form) form.open = false;
  }, context);
}

/** The call and result of a request the session still waits on. */
async function openCall(session: string, call: string) {
  const conversation = await getConversation(session);
  const harness = await getHarness();
  // An answer held back by Stop: another would run an approved call twice.
  const inbox = await harness.snapshot(InboxDoc, conversation.id, context);
  const queued = inbox?.items.some(
    ({ entry }) =>
      entry?.kind === AnswerEntry.kind && (entry.data as Answer).call === call,
  );
  if (queued)
    throw new Error(
      'You answered that. The agent reads it with your next prompt',
    );
  const [live, page] = await Promise.all([
    harness.snapshot(LiveDoc, conversation.id, context),
    // Newest first; an open request is among the last entries.
    conversation.entries({}, 50, undefined, context),
  ]);
  const entries = page.items.toReversed();
  if (!openRequests(live, entries).has(call))
    throw new Error('That is no longer open');
  let result: ToolResultMessage | undefined;
  let args: Record<string, unknown> = {};
  for (const entry of entries)
    for (const m of entry.model ?? []) {
      if (m.role === 'toolResult' && m.toolCallId === call) result = m;
      if (m.role === 'assistant')
        for (const b of m.content)
          if (b.type === 'toolCall' && b.id === call) args = b.arguments;
    }
  if (!result) throw new Error('That is no longer open');
  return { result, args };
}
