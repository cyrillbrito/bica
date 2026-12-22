import type { Message } from '@earendil-works/pi-ai';

import { entryKind } from './pi-types';

/*
 * Requests: what a session waits on you for, shown as a card in the
 * transcript (docs/requests.md). Nothing holds one in memory, so it
 * survives a refresh and a restart. A form's card reads the `ask` call's
 * arguments, the others read `request` in the tool result's details. The
 * answer comes back as a prompt.
 */

/** What a field of a form takes. Absent: `choice`. */
export type FieldType = 'choice' | 'text' | 'secret';

/** One question of a form (the `ask` tool, packages/server/src/tools/ask.ts). */
export type Question = {
  question: string;
  type?: FieldType;
  // A choice's options; the other types have none.
  options: { label: string; description?: string }[];
  multiSelect?: boolean;
  // A secret: the environment variable it is saved as, such as STRIPE_API_KEY.
  name?: string;
  // A short label the tool once took; kept to read old forms' answers back.
  header?: string;
};

/**
 * The questions of an `ask` call's arguments or a stored form, any field
 * possibly missing while they stream. Forms from before the tool shrank
 * read as today's: yes or no as a choice, a number as text.
 */
export function questionsOf(value: unknown): Question[] {
  const list = Array.isArray(value) ? value : [];
  return list.map((raw) => {
    const q = (raw ?? {}) as Record<string, unknown>;
    const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
    const type = str(q.type);
    const options = (Array.isArray(q.options) ? q.options : []).filter(
      (o) => typeof o?.label === 'string',
    ) as Question['options'];
    return Object.fromEntries(
      Object.entries({
        question: str(q.question) ?? '',
        type:
          type === 'yesno'
            ? 'choice'
            : type === 'number'
              ? 'text'
              : type === 'text' || type === 'secret' || type === 'choice'
                ? type
                : undefined,
        options:
          type === 'yesno' ? [{ label: 'Yes' }, { label: 'No' }] : options,
        multiSelect: q.multiSelect === true || undefined,
        name: str(q.name),
        header: str(q.header) || undefined,
      }).filter(([, v]) => v !== undefined),
    ) as Question;
  });
}

/**
 * A form `ask` posted without waiting: it stays open, through runs, notes,
 * and prompts, until you answer it on its card or dismiss it. Forms asked
 * with `wait`, and the ones from before posting, aren't here.
 */
export type PostedForm = {
  at: number;
  open: boolean;
  questions: Question[];
};

/** The `bica.forms` document: a session's posted forms, by `ask` call. */
export type PostedForms = { forms: Record<string, PostedForm> };
export const FORMS_DOC = 'bica.forms';

export const SKIPPED = '(skipped)';

/**
 * The text a form's answers become, one per question: alone for a single
 * question, else a line each, after its question.
 */
export function answerText(questions: Question[], answers: string[]) {
  const answer = (i: number) => answers[i]?.trim() || SKIPPED;
  if (questions.length === 1) return answer(0);
  return questions.map((q, i) => `${labelOf(q)}${answer(i)}`).join('\n');
}

// "Which branch? main", or an old form's "Branch: main".
function labelOf(q: Question) {
  const label = q.header || q.question;
  return /[?:]$/.test(label) ? `${label} ` : `${label}: `;
}

/**
 * Each question's answer, read back from answerText's lines. Undefined for
 * a prompt typed in the composer that doesn't follow them, shown whole.
 */
export function answersOf(questions: Question[], text: string | undefined) {
  if (text === undefined) return undefined;
  if (questions.length === 1) return [text];
  const labels = questions.map(labelOf);
  const answers: string[] = [];
  for (const line of text.split('\n')) {
    const next = labels[answers.length];
    if (next && line.startsWith(next)) answers.push(line.slice(next.length));
    else if (answers.length) answers[answers.length - 1] += `\n${line}`;
    else return undefined;
  }
  return answers.length === questions.length ? answers : undefined;
}

/** One call to a connected app on an approval card. */
export interface ApprovalItem {
  // Composio's tool slug: GMAIL_SEND_EMAIL; null when its text couldn't be read.
  tool: string | null;
  app: string | null;
  logo: string | null;
  // The account it runs on, such as a Gmail address, when the app has
  // several; cards from before multi-account mode don't have it.
  account?: string | null;
  args: Record<string, unknown> | null;
  // What the call does in the agent's plain words, which the card leads
  // with; cards from before descriptions don't have it.
  description?: string;
  // Composio's own description of the call, shown when `tool` is null.
  message: string;
  danger: boolean;
}

/**
 * Calls to connected apps waiting for your yes: Composio asked before tools
 * that create, update, or delete (docs/connectors.md).
 */
export interface ApprovalRequest {
  kind: 'approval';
  // An item deletes something: the card is red and has no Always approve.
  danger: boolean;
  items: ApprovalItem[];
  // The answers Composio offers, in its order: approve, always_approve, deny.
  choices: { value: string; label: string }[];
}

/** What a tool keeps in its result's details to wait on you. */
export type RequestDetails = ApprovalRequest;

/**
 * An answer given on a card rather than typed. The model reads the prompt's
 * text; the transcript folds this into the card it answers. A form's
 * `value` is `dismissed` when you closed it without answering, else empty.
 */
export type Answer = { call: string; value: string; label: string };
export const DISMISSED = 'dismissed';
export const AnswerEntry = entryKind<Answer>('bica.answer');

// Kept in step with packages/server/src/tools/ask.ts, which the browser can't import.
export const ASK = 'ask';

/** What a tool result waits on you for: questions, another request, or nothing. */
export function requestOf(m: Message): 'question' | RequestDetails | undefined {
  if (m.role !== 'toolResult' || m.isError) return undefined;
  if (m.toolName === ASK) return 'question';
  const request = (m.details as { request?: RequestDetails } | undefined)
    ?.request;
  return request && typeof request === 'object' && 'kind' in request
    ? request
    : undefined;
}
