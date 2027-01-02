import {
  AgentDoc,
  type Conversation,
  type ConversationId,
  InboxDoc,
  type InboxItem,
  type InputSubmissionDraft,
} from '@earendil-works/pi-durable';

import type { AgentId } from '@bica/shared/agents';
import { contextUsage, pruneBlocked } from '@bica/shared/context-usage';
import { promptBlocks, promptOf } from '@bica/shared/images';
import { PruneEntry, pruneEdits, prunedTokens } from '@bica/shared/prune';
import type {
  ModelChoice,
  PromptImage,
  QueuedPrompt,
} from '@bica/shared/protocol';
import { AnswerEntry, type Answer } from '@bica/shared/requests';
import {
  SentEntry,
  withoutCallWords,
  type Sent,
} from '@bica/shared/transcript';
import { context, getHarness } from '../harness';
import { defaultChoice, getCatalog, inProviderOrder } from '../models/models';
import {
  checkChoice,
  models,
  pinnedAccount,
  reachable,
} from '../models/registry';
import { sameModelKey } from '@bica/shared/models';
import { AccountPin } from '../models/account-pin';
import { track } from '../telemetry/telemetry';
import { unarchive } from './meta';
import { named, readSession } from './read';
import { readActive } from './active-view';
import { saveImage } from './attachments';
import {
  agentIdOf,
  editSession,
  getConversation,
  newestEntry,
  sessionMeta,
  sessions,
} from './store';

const steerWatchers = new Map<string, Set<() => void>>();

/**
 * Calls `fn` once something steers session `id`, or at once when a steer
 * waits already, so a long wait in a tool ends and the agent reads it.
 * Returns the unsubscribe.
 */
export async function onSteer(id: string, fn: () => void) {
  const set = steerWatchers.get(id) ?? new Set();
  steerWatchers.set(id, set.add(fn));
  const inbox = await (
    await getHarness()
  ).snapshot(InboxDoc, Number(id) as ConversationId, context);
  if (inbox?.items.some((i) => i.mode === 'steer')) fn();
  return () => {
    set.delete(fn);
    if (!set.size) steerWatchers.delete(id);
  };
}

function steered(id: ConversationId) {
  for (const fn of steerWatchers.get(String(id)) ?? []) fn();
}

export interface Message {
  from: 'user' | 'bica' | { session: string };
  text: string;
  images?: PromptImage[];
  // Sent again with the same one, it lands once.
  requestId?: string;
  whenBusy?: 'followUp' | 'steer';
  // Given on a request's card, which shows it instead of a prompt.
  answer?: Answer;
}

/** The one way into a session, for prompts, notes, messages, and answers. */
export async function send(id: string, message: Message) {
  const { from, text, images = [], whenBusy = 'followUp', answer } = message;
  const conversation = await getConversation(id);
  const meta = await sessionMeta(conversation.id);
  // Writing to it means it isn't done with, and an archived one hears no notes.
  if (from === 'user' && meta?.archivedAt) await unarchive(id);
  const sent = from === 'user' ? undefined : await label(id, text, from);
  await keepCopies(conversation.id);
  await keepModel(conversation.id);
  const submission = await place(conversation, {
    content: input(sent?.prompt ?? text, images),
    entry: sent
      ? { kind: SentEntry.kind, data: sent.data }
      : answer && { kind: AnswerEntry.kind, data: answer },
    requestId: message.requestId ?? crypto.randomUUID(),
    whenBusy,
  });
  track('prompt_send', {
    agent: agentIdOf(meta),
    sender: typeof from === 'string' ? from : 'agent',
    mode: whenBusy === 'steer' ? 'steer' : 'prompt',
    has_images: images.length > 0,
  });
  return submission;
}

/**
 * Hands Pi Durable a message. `entry` holds its sender, or the request it
 * answers. Stop gives back what the user typed, which has none, and keeps
 * the rest for the next run.
 */
async function place(
  conversation: Conversation,
  draft: Pick<
    InputSubmissionDraft,
    'content' | 'entry' | 'requestId' | 'whenBusy'
  >,
) {
  const submission = await conversation.submit(
    {
      type: 'input',
      ...draft,
      onAbort: draft.entry ? 'keep' : 'withdraw',
    },
    context,
  );
  if (draft.whenBusy === 'steer') steered(conversation.id);
  return submission;
}

/**
 * A prompt from Bica or another session: what the model reads, with a label
 * in front saying who wrote it and whether they read the replies, as Claude
 * Code's teammate messages and Codex's agent messages carry their sender;
 * and the entry data the transcript shows instead.
 */
async function label(
  id: string,
  prompt: string,
  from: Exclude<Message['from'], 'user'>,
) {
  const [target, sender, newest] = await Promise.all([
    readSession(id),
    from === 'bica' ? undefined : readSession(from.session),
    newestEntry(Number(id) as ConversationId),
  ]);
  let head = '[Note from Bica, not from the user]';
  let aside = '';
  if (sender) {
    // A sender that reads its turns anyway needs no answer by message.
    const hears =
      target.parent === sender.id || target.watchedBy.includes(sender.id);
    head = `[Message from ${named(sender)}${hears ? ', which reads your replies' : ". It doesn't see your replies: if it asks for something, answer with session_send, and don't answer a reply that needs none"}]`;
    // The task from session_start: the session learns who it works for.
    if (!newest && target.startedBy === sender.id)
      aside =
        target.parent === sender.id
          ? `\n\n(${named(sender)} started this session and is in charge of it: it reads each turn you end, so report in your replies, and ask it things with session_send. The user may write to you too: answer them in your replies, and their words come before its plan.)`
          : `\n\n(${named(sender)} started this session and handed it off: it hears nothing of your turns, so work for the user and answer them in your replies. Message it with session_send only if this task asks you to.)`;
  }
  // Anything sent here starts a run, and agents took a note or another
  // session's message for the end of their questions.
  if (target.status === 'waiting')
    aside += `\n\n(This isn't the user's answer: your questions to them are still open.)`;
  const data: Sent = sender
    ? {
        label: sender.title || `Session ${sender.id}`,
        session: sender.id,
        text: prompt,
      }
    : { label: 'Bica', session: null, text: prompt };
  return { prompt: `${head} ${prompt}${aside}`, data };
}

type TakeCopies = (
  agent: AgentId,
  cwd: string,
) => Promise<Record<string, string>>;

let takeCopies: TakeCopies | undefined;

/** `take` gives the text that prompts show as copies, by name. */
export function copiesFrom(take: TakeCopies) {
  takeCopies = take;
}

/**
 * Takes the copies the prompt shows, at the session's first prompt and the
 * first one after a compaction (store.ts), so what changes in between doesn't
 * break the prompt cache. Without them the prompt still goes out, and the
 * next one tries again.
 */
async function keepCopies(id: ConversationId) {
  const [agent, meta] = await Promise.all([
    (await getHarness()).snapshot(AgentDoc, id, context),
    sessionMeta(id),
  ]);
  if (!agent?.cwd) return;
  if (meta?.copies && !meta.copiesStale) return;
  try {
    const copies = await takeCopies?.(agentIdOf(meta), agent.cwd);
    if (copies)
      await editSession(id, (m) => {
        m.copies = copies;
        delete m.copiesStale;
      });
  } catch (error) {
    console.error('[copies]', error);
  }
}

/**
 * What a prompt runs on when no sign-in reaches the model any more, such as
 * one from a provider signed out of. The same model through another provider
 * comes first, then the default; with neither, it throws what to sign in to.
 */
export async function usableChoice(
  choice: ModelChoice | undefined,
): Promise<ModelChoice> {
  if (choice && (await reachable(choice.model))) return choice;
  const twin =
    choice &&
    inProviderOrder(await models.getAvailable()).find(
      (m) => sameModelKey(m.id) === sameModelKey(choice.model.modelId),
    );
  return checkChoice(
    twin
      ? {
          model: { provider: twin.provider, modelId: twin.id },
          thinkingLevel: choice.thinkingLevel,
        }
      : await defaultChoice(),
  );
}

/** Moves a session off a model that's gone, so the prompt doesn't fail on it. */
async function keepModel(id: ConversationId) {
  const agent = await (await getHarness()).snapshot(AgentDoc, id, context);
  const ref = agent?.model;
  if (ref && (await reachable(ref))) return;
  const thinkingLevel = agent?.thinkingLevel ?? 'medium';
  await configure(
    String(id),
    await usableChoice(ref && { model: ref, thinkingLevel }),
  );
}

type Queued = Exclude<InboxItem, { mode: 'write' }>;

/** Who sent a queued prompt that isn't the user's, and their words. */
function sentIn(item: Queued) {
  return item.entry?.kind === SentEntry.kind
    ? (item.entry.data as Sent)
    : undefined;
}

/** Takes a prompt out of the queue; undefined: it was already sent. */
async function unqueue(id: string, submission: number) {
  const conversation = (await getConversation(id)).id;
  const harness = await getHarness();
  const inbox = await harness.snapshot(InboxDoc, conversation, context);
  const item = inbox?.items.find(
    (i): i is Queued => i.mode !== 'write' && Number(i.id) === submission,
  );
  if (!item) return undefined;
  const result = await harness.abortSubmission(item.id, context, conversation);
  return result === 'aborted' ? item : undefined;
}

/**
 * Takes a queued prompt back out. null: it was already sent (or is gone), so
 * there is nothing to give back.
 */
export async function withdraw(id: string, submission: number) {
  const item = await unqueue(id, submission);
  return item ? toPrompt(item) : null;
}

/**
 * Turns a queued prompt into a steer: it joins the run after the current turn.
 * Pi Durable can't change a queued item, so it is withdrawn and steered anew;
 * false: it was already sent.
 */
export async function push(id: string, submission: number) {
  const item = await unqueue(id, submission);
  if (!item) return false;
  const { content, entry } = item;
  await place(await getConversation(id), { content, entry, whenBusy: 'steer' });
  return true;
}

/**
 * A note from Bica to a session about other work, sent as a steer: it lands
 * at the current run's next step, so an agent polling a terminal hears it
 * finished, and it wakes an idle session. An archived or deleted session gets
 * nothing.
 */
export async function tell(id: string, text: string) {
  try {
    const meta = await sessionMeta((await getConversation(id)).id);
    if (!meta || meta.archivedAt) return;
    await send(id, { from: 'bica', text, whenBusy: 'steer' });
  } catch (error) {
    console.error('[note]', error);
  }
}

/** Stops the run; returns the prompts the user had typed and queued. */
export async function stop(id: string) {
  const conversation = await getConversation(id);
  const { withdrawn } = await conversation.abort(context);
  return withdrawn.map(toPrompt);
}

function toPrompt(item: Queued): QueuedPrompt {
  const { content } = item;
  const { text, images } =
    typeof content === 'string'
      ? { text: content, images: [] }
      : promptOf(content);
  // Without the label, which only the agent reads.
  return { prompt: sentIn(item)?.text ?? withoutCallWords(text), images };
}

/** Plain text, or text and images as content blocks, each image saved. */
function input(prompt: string, images: PromptImage[]) {
  if (!images.length) return prompt;
  return promptBlocks(
    prompt,
    images.map((i) => ({ ...i, file: saveImage(i.mimeType, i.data) })),
  );
}

/** Answers again where a failed run stopped, with no new prompt. */
export async function retry(id: string) {
  const conversation = await getConversation(id);
  await conversation.submit({ type: 'continue' }, context);
}

/** Switches the model, effort, or account; the next request uses it. */
export async function configure(id: string, choice: ModelChoice) {
  const conversation = await getConversation(id);
  const account = pinnedAccount(choice);
  // A bot's session stores its extension list, so one from before the pin
  // existed gets the extension that applies it.
  const missing =
    account &&
    !(await conversation.agent(context)).extensions.some(
      (e) => e.name === AccountPin.name,
    );
  await conversation.configure(
    {
      ...(await checkChoice(choice)),
      ...(missing && { extensions: { add: [AccountPin] } }),
    },
    context,
  );
  if ((await sessionMeta(conversation.id))?.account === account) return;
  await editSession(conversation.id, (meta) => {
    if (account) meta.account = account;
    else delete meta.account;
  });
  // The list goes out before the reply, so Via never shows Auto in between.
  await sessions.refresh();
}

/** Summarizes older context now; the summary lands at the next boundary. */
export async function compact(id: string, instructions?: string) {
  const conversation = await getConversation(id);
  await conversation.compact(instructions?.trim() || undefined, context);
}

/**
 * Clears old tool output from the model context (packages/shared/src/prune.ts). The
 * transcript keeps everything; only what the model reads changes. While the
 * agent works, the edits land at its next step, like a steer. Resolves once
 * they landed, with the tokens freed.
 */
export async function pruneContext(id: string) {
  const conversation = await getConversation(id);
  const usage = contextUsage(
    await readActive(conversation),
    await getCatalog(),
  );
  const blocked = pruneBlocked(usage);
  if (blocked) throw new Error(blocked);
  const view = await conversation.context(context);
  const edits = pruneEdits(view);
  if (!edits.length) return 0;
  const freed = Math.round(prunedTokens(view, edits));
  const submission = await conversation.submit(
    {
      type: 'write',
      entry: { kind: PruneEntry.kind, edits, data: { freed } },
    },
    context,
  );
  await submission.wait(context);
  return freed;
}
