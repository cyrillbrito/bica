import type { ConversationId } from '@earendil-works/pi-durable';

import { track } from '../telemetry/telemetry';
import { dropWatchers, leaveParent, type SessionMeta } from './session-doc';
import {
  agentIdOf,
  editSession,
  getConversation,
  listSessions,
  newestEntry,
  sessions,
} from './store';

/** A name chosen by hand; it replaces the generated one for good. */
export async function rename(id: string, title: string) {
  const clean = title.replace(/\s+/g, ' ').trim().slice(0, 200);
  if (!clean) throw new Error('A title cannot be empty');
  const { id: conversationId } = await getConversation(id);
  await editSession(conversationId, (meta) => void (meta.title = clean));
  // The list goes out before the reply, so the new name never flickers back.
  // (Commit listeners run before commit() resolves: the id is already stale.)
  await sessions.refresh();
}

/** Marks everything in the session so far as read, or the newest reply unread. */
export async function markSeen(id: string, seen = true) {
  const conversationId = Number(id) as ConversationId;
  if (!Number.isInteger(conversationId)) throw new Error(`No session ${id}`);
  const newest = await newestEntry(conversationId);
  if (!newest) return;
  await editSession(conversationId, (meta) => {
    if (!seen) meta.seenEntry = newest.id - 1;
    else if ((meta.seenEntry ?? 0) < newest.id) meta.seenEntry = newest.id;
  });
}

const listeners = new Set<(ids: string[]) => Promise<void>>();

/** Hears which sessions were archived; archiving waits for it. */
export function onArchive(listener: (ids: string[]) => Promise<void>) {
  listeners.add(listener);
}

/**
 * Takes sessions out of the list. Nothing is deleted. `cleanedUp`: the branch
 * and PR of the worktree that goes with them, so the archived list still says
 * what they were for.
 */
export async function archive(
  ids: string[],
  cleanedUp?: SessionMeta['cleanedUp'],
) {
  for (const id of ids) {
    const newly = await editSession(Number(id) as ConversationId, (meta) => {
      const was = meta.archivedAt;
      meta.archivedAt ||= Date.now();
      if (cleanedUp) meta.cleanedUp = cleanedUp;
      // Done with, so nobody watches it any more.
      delete meta.watchedBy;
      return !was && agentIdOf(meta);
    });
    if (newly) track('session_archive', { agent: newly, session: id });
  }
  // They hear nothing now: the open child sessions they led become the
  // user's, and they stop watching. Neither is told, since a note would
  // wake it.
  for (const s of await listSessions()) {
    const led = !s.archivedAt && s.parent && ids.includes(s.parent);
    if (led || s.watchedBy.some((w) => ids.includes(w)))
      await editSession(Number(s.id) as ConversationId, (meta) => {
        if (led) leaveParent(meta);
        dropWatchers(meta, ids);
      });
  }
  await Promise.all([...listeners].map((listener) => listener(ids)));
}

/** Brings a session back to the list. */
export async function unarchive(id: string) {
  const { id: conversationId } = await getConversation(id);
  await editSession(conversationId, (meta) => void delete meta.archivedAt);
}
