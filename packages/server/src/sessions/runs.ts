import {
  GenerationTask,
  hook,
  type ConversationId,
  type EntryId,
  type RunEnd as DurableRunEnd,
} from '@earendil-works/pi-durable';

import type { SessionStatus } from '@bica/shared/protocol';
import { readState } from './read';

/** How a run ended, as the session stood then: the next may be under way. */
export interface RunEnd {
  id: string;
  status: SessionStatus;
  reply: string;
  waits: string[];
  // The run's entries; no `first`: it had none.
  first?: EntryId;
  last?: EntryId;
  // Absent when it failed or was stopped.
  answer?: EntryId;
}

const listeners = new Set<(end: RunEnd) => Promise<void>>();

/** Hears every run that ends, in any session; returns the unsubscribe. */
export function onRunEnd(listener: (end: RunEnd) => Promise<void>) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/**
 * Pi Durable calls it once for each run, also when the next one starts at
 * once, and in the next process for a run a restart cut off. It sits on an
 * extension every session stores (agents/extensions.ts).
 */
export const RunEndHook = hook(GenerationTask, {
  onRunEnd: async (end, { conversationId }) => {
    const ended = await read(conversationId, end);
    await Promise.all([...listeners].map((listener) => listener(ended)));
  },
});

async function read(id: ConversationId, end: DurableRunEnd): Promise<RunEnd> {
  const live = end.kind === 'unanswered' ? { runFailure: end } : undefined;
  return {
    ...(await readState(id, live, end.last)),
    id: String(id),
    first: end.first,
    last: end.last,
    answer: end.kind === 'answered' ? end.answer : undefined,
  };
}
