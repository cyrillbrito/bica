import type {
  AssistantMessage,
  Message as PiMessage,
  ToolCall as PiToolCall,
  ToolResultMessage,
} from '@earendil-works/pi-ai';
import {
  calculateContextTokens,
  estimateTextTokens,
} from '@earendil-works/pi-ai/utils/estimate';
import type {
  EntryRecord,
  LiveState,
  RunFailure,
} from '@earendil-works/pi-durable';

import { promptOf } from './images';
import type { ProjectedView } from './projection';
import { CompactionEntry, entryKind } from './pi-types';
import { PruneEntry } from './prune';
import type { PromptImage, SessionStatus } from './protocol';
import {
  ASK,
  AnswerEntry,
  requestOf,
  type Answer,
  type ApprovalRequest,
  type PostedForms,
  type Question,
} from './requests';

export type { Question } from './requests';

// `key` stays the same while a row updates, so its DOM (and open state) survives.
export type Message = { key: string } & (
  | {
      kind: 'user';
      text: string;
      images: PromptImage[];
      timestamp: number;
      // Not typed by you: a note from Bica or a message from another session.
      from?: Sender;
    }
  // The end of a reply: a fork from here continues after it. `text` is its last reply, for copying.
  | { kind: 'end'; at: number; text?: string }
  // Where a forked session's own messages start.
  | { kind: 'forked' }
  // Who is in charge of a child session changed here.
  | { kind: 'in-charge'; to: 'you' | 'parent' }
  // Everything above was swapped for this summary.
  // `before`: the last measured request size; `after`: the summary's estimate.
  // `at`: the entry, so a fork from here starts with the summary.
  | {
      kind: 'compaction';
      at: number;
      summary: string;
      auto: boolean;
      before?: number;
      after: number;
    }
  // A summary is being written; `retry` after a failed attempt.
  | { kind: 'compacting'; auto: boolean; retry?: string }
  // Old tool output was cleared from here back; `freed` is missing on older ones.
  | { kind: 'prune'; at: number; freed?: number }
  // Pruning asked for in this tab, until it lands.
  | { kind: 'pruning'; running: boolean }
  | { kind: 'text'; text: string }
  // `tries`: the attempts that failed, when the run retried. `canRetry`: the
  // run ended on it, and a retry would answer where it stopped.
  | { kind: 'error'; text: string; tries?: number; canRetry?: boolean }
  // Something the session waits on you for (packages/shared/src/requests.ts); `open`
  // while it waits. `answer`: the prompt that answered, shown in the card
  // instead of a row, with `value` when it was a choice made on the card.
  | {
      kind: 'request';
      request: UserRequest;
      open: boolean;
      answer?: { text: string; value?: string; timestamp: number };
    }
  // What was said in a voice call, back to back. `live`: what the voice is
  // saying right now, in the tab on the call, until its line is saved.
  | { kind: 'call'; lines: VoiceLine[]; live?: string }
  | Activity
);

/** Who sent a prompt you didn't type; `session` links to the sender. */
export type Sender = { label: string; session?: string };

/**
 * A prompt from Bica or another session (packages/server/src/sessions/prompts.ts).
 * The model reads it as a user message with a label in front, saying who
 * wrote it; the transcript reads the sender and the words from `data`.
 */
export type Sent = { label: string; session: string | null; text: string };
export const SentEntry = entryKind<Sent>('bica.sent');

// Sessions from before SentEntry stored these prompts as plain user
// messages, so their label is read back from the text.
const NOTE = '[Note from Bica, not from the user] ';
const SENT =
  /^\[Message from (?:"(.*?)" \(session (\d+)\)[^\]]*|session (\d+) "(.*?)")\] /;

function senderOf(text: string): { from?: Sender; text: string } {
  if (text.startsWith(NOTE))
    return { from: { label: 'Bica' }, text: text.slice(NOTE.length) };
  const sent = SENT.exec(text);
  if (sent) {
    const session = (sent[2] ?? sent[3])!;
    return {
      from: { label: (sent[1] ?? sent[4]) || `Session ${session}`, session },
      text: text.slice(sent[0].length),
    };
  }
  return { text };
}

/**
 * One thing said in a voice call (packages/server/src/voice/voice.ts). Stored as an entry
 * without model messages, so the agent never reads it.
 */
export type VoiceLine = { who: 'you' | 'voice'; text: string; at: number };
export const VoiceEntry = entryKind<VoiceLine>('bica.voice');
/**
 * A call's lines that no handoff took, written into the agent's context when
 * the call ends, without a run. The call shows them already, so the
 * transcript doesn't.
 */
export const LastWordsEntry = entryKind('bica.voice-last-words');

// A handoff from a call carries what was said since the last one, as
// Codex's voice sends a transcript delta, so the agent reads the user's own
// words and not only the voice's version. The transcript shows those lines
// already, so the prompt row leaves them out. Every handoff carries the
// block, even with no lines, since it also tells the agent its reply gets
// spoken: the system prompt can't, as a call comes and goes mid-session.
const CALL_WORDS = /\n\n<voice_call>\n[\s\S]*<\/voice_call>$/;

const SPOKEN = `From a voice call: your reply is spoken to the user. Lead with the answer in a sentence or two of plain speech, and keep the rest short, without headings, bold, or tables.`;

const HEARD = `Said in the call since the last request, transcribed from speech, so expect misheard words and corrections: go by the latest, and ask when a detail is unclear. Voice lines are the voice answering alone: correct any that are wrong.`;

/**
 * A handoff from a call, with the call's lines since the last one, and a
 * note on what an attached image is, such as a frame of the shared screen.
 */
export function withCallWords(request: string, lines: string[], note?: string) {
  const heard = lines.length ? `\n\n${HEARD}\n\n${lines.join('\n')}` : '';
  const seen = note ? `\n\n${note}` : '';
  return `${request}\n\n<voice_call>\n${SPOKEN}${heard}${seen}\n</voice_call>`;
}

export function withoutCallWords(text: string) {
  return text.replace(CALL_WORDS, '');
}

/** From the agent or a prompt: voice lines and pruning don't set the status. */
export function isTurn(entry: EntryRecord) {
  return !VoiceEntry.is(entry) && !PruneEntry.is(entry);
}

/**
 * What a request card shows: the agent's form, or calls to approve. A
 * posted form stays open until answered on its card or dismissed.
 */
export type UserRequest =
  | {
      kind: 'question';
      questions: Question[];
      title?: string;
      posted?: boolean;
    }
  | ApprovalRequest;

/** Thinking and tool calls with no prose between them: one compact list. */
export interface Activity {
  kind: 'activity';
  steps: Step[];
  /** Still growing: the newest group while the agent runs. */
  active: boolean;
}

export type Step = { key: string } & (
  | { kind: 'thinking'; text: string; durationMs?: number }
  | { kind: 'tools'; calls: ToolCall[] }
);

export type ToolStatus = 'pending' | 'running' | 'done' | 'error';

export interface ToolCall {
  id: string;
  name: string;
  /** Short strings only until the row opens and loads the rest (packages/client/src/sessions/step-detail.ts). */
  args: Record<string, unknown>;
  status: ToolStatus;
  output?: string;
  details?: unknown;
  /** Lines a write or edit added and removed. */
  stats?: { added: number; removed: number };
  /** The model is still writing its arguments. */
  streaming?: boolean;
  /** While it runs, stamped by the server (packages/server/src/tools/tool-time.ts). */
  startedAt?: number;
  durationMs?: number;
}

// The browser holds the projected view and derives what it shows.
export function toMessages(
  view: ProjectedView,
  // A fork's last inherited entry; the divider goes after it.
  forkedAt?: number,
  { thinking = true }: { thinking?: boolean } = {},
): Message[] {
  const live = liveOf(view);
  const results = new Map<string, ToolResultMessage>();
  for (const entry of view.entries)
    for (const m of entry.model ?? [])
      if (m.role === 'toolResult') results.set(m.toolCallId, m);
  const slots = new Map(live?.tools?.map((s) => [s.callId, s]));
  const forms = formsOf(view);
  const waitingOn = openRequests(live, view.entries, forms);

  const toolCall = (block: PiToolCall): ToolCall => {
    const result = results.get(block.id);
    const slot = slots.get(block.id);
    const details = result?.details ?? slot?.details;
    const time = (details ?? {}) as {
      startedAt?: unknown;
      durationMs?: unknown;
      stats?: ToolCall['stats'];
    };
    return {
      id: block.id,
      name: block.name,
      args: block.arguments,
      status: result
        ? result.isError
          ? 'error'
          : 'done'
        : slot?.status === 'running'
          ? 'running'
          : 'pending',
      output: result ? textOf(result.content) : undefined,
      details,
      startedAt: num(time.startedAt),
      // Durable times results; older ones carry it in their details.
      durationMs: num(result?.durationMs ?? time.durationMs),
      stats: time.stats ?? block.stats,
      streaming: block.streaming,
    };
  };

  const userRequest = (block: PiToolCall): UserRequest | undefined => {
    const result = results.get(block.id);
    // A form becomes a card once its call is done, so it shows whole and
    // open instead of growing field by field as its arguments stream in.
    // One the tool turned down stays a failed call.
    if (block.name === ASK && result && !result.isError)
      return defined({
        kind: 'question' as const,
        questions: questionsOf(block.arguments),
        title: str(block.arguments.title),
        posted: !!forms?.[block.id] || undefined,
      });
    const request = result && requestOf(result);
    return request === 'question' ? undefined : request;
  };

  type Flat = { key: string } & (Exclude<Message, Activity> | Step);
  const messages: Flat[] = [];
  // The last failed attempt, until a prompt: an answer after it is its retry.
  let failed: { key: string; tries: number } | undefined;
  // A retried attempt's error stays in the copy only; the newest one shows.
  const dropFailed = () => {
    const at = failed ? messages.findIndex((m) => m.key === failed!.key) : -1;
    if (at >= 0) messages.splice(at, 1);
  };
  // The questions a typed prompt answers: asked since your last prompt.
  let asking: string | undefined;
  /**
   * Folds an answer into its card. Right after it, the answer moves past the
   * reply's end, so the card stands where the prompt row would: `moved`.
   * With a note between, the card only shows it: `shown`.
   */
  const answered = (
    key: string,
    answer: { text: string; value?: string; timestamp: number },
  ) => {
    const at = messages.findLastIndex((m) => m.key === key);
    const card = messages[at];
    if (card?.kind !== 'request' || card.answer) return undefined;
    const end = messages[at + 1];
    if (end?.kind === 'end' && at === messages.length - 2) {
      messages.splice(at, 2, end, { ...card, answer });
      return 'moved';
    }
    messages[at] = { ...card, answer };
    return 'shown';
  };
  // A card's answer outside the loaded window shows as a plain prompt.
  const answerRow = (key: string, data: Answer, timestamp: number) => {
    asking = undefined;
    const answer = { text: data.label, value: data.value, timestamp };
    if (!answered(data.call, answer))
      messages.push({
        key,
        kind: 'user',
        text: data.label,
        images: [],
        timestamp,
      });
  };
  const add = (message: PiMessage, key: string, sent?: Sent) => {
    if (message.role === 'user') failed = undefined;
    if (message.role === 'assistant') dropFailed();
    if (message.role === 'user') {
      const content = message.content;
      const { text, images } =
        typeof content === 'string'
          ? { text: content, images: [] }
          : promptOf(content);
      const sender = sent
        ? {
            from: {
              label: sent.label,
              ...(sent.session && { session: sent.session }),
            },
            text: sent.text,
          }
        : senderOf(withoutCallWords(text));
      // Whatever you send next answers the questions, card or composer.
      // Other requests take only an answer on their card.
      const ask = sender.from ? undefined : asking;
      if (!sender.from) asking = undefined;
      if (
        ask &&
        !images.length &&
        answered(ask, { text, timestamp: message.timestamp }) === 'moved'
      )
        return;
      messages.push({
        key,
        kind: 'user',
        ...sender,
        images,
        timestamp: message.timestamp,
      });
    }
    if (message.role !== 'assistant') return;
    message.content.forEach((block, i) => {
      if (block.type === 'text' && block.text.trim())
        messages.push({ key: `${key}:${i}`, kind: 'text', text: block.text });
      // The server sends a thought's text only when its row opens.
      if (
        thinking &&
        block.type === 'thinking' &&
        (block.thinking.trim() || block.folded)
      )
        messages.push({
          key: `${key}:${i}`,
          kind: 'thinking',
          text: block.thinking,
          // Stamped by the server as the block streams (packages/server/src/models/thinking-time.ts).
          durationMs: block.durationMs,
        });
      // Shown as a card of its own, not a row in the activity list.
      const request =
        block.type === 'toolCall' ? userRequest(block) : undefined;
      if (request && block.type === 'toolCall') {
        // A posted form takes answers only on its card.
        if (request.kind === 'question' && !request.posted) asking = block.id;
        messages.push({
          key: block.id,
          kind: 'request',
          request,
          open: waitingOn.has(block.id),
        });
      } else if (block.type === 'toolCall') {
        // Calls with nothing between them ran as one round: one group.
        const last = messages.at(-1);
        if (
          last?.kind === 'tools' &&
          message.content[i - 1]?.type === 'toolCall'
        )
          last.calls.push(toolCall(block));
        // Keyed by call id, so the group survives the partial being committed.
        else
          messages.push({
            key: block.id,
            kind: 'tools',
            calls: [toolCall(block)],
          });
      }
    });
    const tries = (failed?.tries ?? 0) + 1;
    failed = undefined;
    if (message.errorMessage) {
      messages.push({
        key: `${key}:error`,
        kind: 'error',
        text: message.errorMessage,
        ...(tries > 1 && { tries }),
      });
      if (message.stopReason === 'error')
        failed = { key: `${key}:error`, tries };
    }
  };

  // An answer ends where the next prompt starts, or at the end when idle.
  const end = (at: number | undefined) => {
    const last = messages.at(-1);
    if (
      at === undefined ||
      !last ||
      promptAt(last) !== undefined ||
      last.kind === 'end' ||
      last.kind === 'compaction' ||
      last.kind === 'prune'
    )
      return;
    let text: string | undefined;
    for (let i = messages.length - 1; i >= 0 && !text; i--) {
      const m = messages[i]!;
      if (promptAt(m) !== undefined) break;
      if (m.kind === 'text') text = m.text;
    }
    messages.push({ key: `end:${at}`, kind: 'end', at, text });
  };
  let forked = forkedAt === undefined;
  const divider = () => {
    if (forked) return;
    forked = true;
    messages.push({ key: 'forked', kind: 'forked' });
  };
  let measured: number | undefined;
  view.entries.forEach((entry, n) => {
    if (
      entry.kind === 'pi.user' ||
      SentEntry.is(entry) ||
      AnswerEntry.is(entry)
    )
      end(view.entries[n - 1]?.id);
    if (entry.id > forkedAt!) divider();
    if (AnswerEntry.is(entry)) {
      const prompt = entry.model?.[0];
      answerRow(`${entry.id}`, entry.data, prompt?.timestamp ?? 0);
      return;
    }
    if (LastWordsEntry.is(entry)) return;
    if (VoiceEntry.is(entry)) {
      const line = entry.data;
      const last = messages.at(-1);
      if (last?.kind === 'call') last.lines.push(line);
      else messages.push({ key: `${entry.id}`, kind: 'call', lines: [line] });
      return;
    }
    // A finished answer ends before a compaction or pruning, so forking it
    // keeps the context as it was; the row's own fork takes the new one.
    const settle = () => {
      const prev = view.entries[n - 1];
      const last = prev?.model?.at(-1);
      if (last?.role === 'assistant' && last.stopReason !== 'toolUse')
        end(prev!.id);
    };
    if (PruneEntry.is(entry)) {
      settle();
      messages.push({
        key: `${entry.id}`,
        kind: 'prune',
        at: entry.id,
        freed: entry.data.freed,
      });
      return;
    }
    if (CompactionEntry.is(entry)) {
      settle();
      asking = undefined;
      const text = textOf(
        (entry.model?.[0]?.content ?? []) as { type: string }[],
      );
      // Pi wraps it in a preamble and <summary> tags for the model.
      const summary =
        /<summary>\n?([\s\S]*?)\n?<\/summary>/.exec(text)?.[1] ?? text;
      messages.push({
        key: `${entry.id}`,
        kind: 'compaction',
        at: entry.id,
        summary,
        before: measured,
        after: estimateTextTokens(text),
        auto: entry.data.reason !== 'manual',
      });
      return;
    }
    entry.model?.forEach((m, i) => {
      if (m.role === 'assistant' && calculateContextTokens(m.usage) > 0)
        measured = calculateContextTokens(m.usage);
      add(m, `${entry.id}:${i}`, SentEntry.is(entry) ? entry.data : undefined);
    });
  });
  // Waiting to retry: the working line says so, with the reason.
  if (live?.generation?.retry) dropFailed();
  const failure = !live?.run && failureText(live?.runFailure);
  if (failure) messages.push({ key: 'failure', kind: 'error', text: failure });
  if (!live?.run && retryable(live?.runFailure)) {
    const last = messages.at(-1);
    if (last?.kind === 'error') last.canRetry = true;
  }
  if (!live?.run) end(view.entries.at(-1)?.id);
  divider();
  const compaction = live?.compactions?.[0];
  if (compaction)
    messages.push({
      key: 'compacting',
      kind: 'compacting',
      auto: compaction.trigger !== 'manual',
      retry: compaction.retry?.error,
    });
  const partial = live?.generation?.message as AssistantMessage | undefined;
  if (partial) add(partial, 'live');

  const grouped: Message[] = [];
  let groups = 0;
  for (const m of messages) {
    if (m.kind !== 'thinking' && m.kind !== 'tools') {
      grouped.push(m);
      continue;
    }
    const last = grouped.at(-1);
    if (last?.kind === 'activity') last.steps.push(m);
    else
      grouped.push({
        // Counted, not taken from a step: step keys change on commit.
        key: `activity:${groups++}`,
        kind: 'activity',
        steps: [m],
        active: false,
      });
  }
  const last = grouped.at(-1);
  if (last?.kind === 'activity' && live?.run) last.active = true;
  return grouped;
}

/** When a row was sent as a prompt: yours, a note, or an answer in a card. */
export function promptAt(m: { kind: string }): number | undefined {
  const row = m as Message;
  if (row.kind === 'user') return row.timestamp;
  if (row.kind === 'request') return row.answer?.timestamp;
}

function num(v: unknown) {
  return typeof v === 'number' ? v : undefined;
}

/** The arguments as they stream in: any field may still be missing. */
function questionsOf(args: Record<string, unknown>): Question[] {
  const list = Array.isArray(args.questions) ? args.questions : [];
  return list.map((q: Partial<Question> | undefined) => ({
    question: typeof q?.question === 'string' ? q.question : '',
    header: typeof q?.header === 'string' ? q.header : '',
    type: FIELD_TYPES.includes(q?.type as never) ? q!.type : undefined,
    options: (Array.isArray(q?.options) ? q.options : []).filter(
      (o) => typeof o?.label === 'string',
    ),
    multiSelect: q?.multiSelect === true,
    multiline: q?.multiline === true,
    placeholder: str(q?.placeholder) || undefined,
    name: str(q?.name) || undefined,
  }));
}

const FIELD_TYPES = ['choice', 'text', 'yesno', 'number', 'secret'];

function str(value: unknown) {
  return typeof value === 'string' ? value : '';
}

// JSON has no `undefined`, and the diff of two projections fails on one.
function defined<T extends object>(value: T): T {
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record))
    if (record[key] === undefined) delete record[key];
  return value;
}

// The server reads Pi's live doc, the browser its projection: both keep these.
type Run = Pick<LiveState, 'run' | 'generation' | 'runFailure'>;

/**
 * Why the last run ended without an answer, when nothing in the transcript
 * says so already: a model error leaves its own error, and a stop or a reset
 * is the user's.
 */
function failureText(failure: RunFailure | undefined) {
  if (!failure) return undefined;
  const detail = failure.detail ? `: ${failure.detail}` : '';
  switch (failure.reason) {
    case 'model_error':
    case 'aborted':
    case 'reset':
    case 'nothing_to_answer':
      return undefined;
    case 'interrupted':
      return 'Bica stopped while the model was answering, too often in a row';
    case 'restart_limit':
      return 'This step crashed Bica too often in a row';
    case 'orphaned':
      return `Its code is gone from Bica${detail}`;
    case 'no_model':
      return `No model to run it${detail}`;
    case 'turn_limit':
      return `Stopped at the turn limit${detail}`;
    case 'faulted':
      return `The run failed${detail}`;
  }
}

/** Failures a plain retry may get past, as the network comes back. */
function retryable(failure: RunFailure | undefined) {
  return failure?.reason === 'model_error' || failure?.reason === 'interrupted';
}

/**
 * The calls whose requests wait on you. A posted form waits until you
 * answer or dismiss it, whatever happens meanwhile. The others were made
 * since your last prompt or answer, while no run works: a note or another
 * session's message runs the agent but leaves them open, since only you can
 * answer, and a compaction closes them, as the agent no longer reads them.
 */
export function openRequests(
  live: Run | undefined,
  // Oldest first; the newest few are enough.
  entries: readonly EntryRecord[],
  forms?: PostedForms['forms'],
) {
  const open = new Set<string>();
  for (const [call, form] of Object.entries(forms ?? {}))
    if (form.open) open.add(call);
  if (live?.run) return open;
  for (const entry of entries.toReversed()) {
    const model = entry.model ?? [];
    if (!SentEntry.is(entry) && model.some((m) => m.role === 'user')) break;
    for (const m of model)
      if (m.role === 'toolResult' && requestOf(m) && !forms?.[m.toolCallId])
        open.add(m.toolCallId);
  }
  return open;
}

function formsOf(view: ProjectedView) {
  return view.docs['bica.forms']?.forms;
}

function textOf(content: readonly { type: string; text?: string }[]) {
  return content
    .flatMap((b) => (b.type === 'text' && b.text ? [b.text] : []))
    .join('\n');
}

/** Shared by the session list (server) and the open session (browser). */
export function statusOf(
  live: Run | undefined,
  // Oldest first; the newest few are enough.
  entries: readonly EntryRecord[],
  forms?: PostedForms['forms'],
): SessionStatus {
  if (live?.run) return live.generation?.retry ? 'retrying' : 'running';
  if (failureText(live?.runFailure)) return 'error';
  if (openRequests(live, entries, forms).size) return 'waiting';
  const last = entries.findLast(isTurn)?.model?.at(-1);
  return last?.role === 'assistant' && last.stopReason === 'error'
    ? 'error'
    : 'idle';
}

export function viewStatus(view: ProjectedView) {
  return statusOf(liveOf(view), view.entries, formsOf(view));
}

function liveOf(view: ProjectedView) {
  return view.docs['pi.live'];
}
