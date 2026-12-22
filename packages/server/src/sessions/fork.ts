import type { EntryId } from '@earendil-works/pi-durable';

import { context } from '../harness';
import { track } from '../telemetry/telemetry';
import {
  SessionDoc,
  agentIdOf,
  getConversation,
  newestEntry,
  sessionMeta,
  sessions,
} from './store';

/**
 * A new session with this one's history up to `at` (default: all of it).
 * The original is untouched; files on disk are shared, not copied.
 */
export async function fork(id: string, at?: number) {
  const conversation = await getConversation(id);
  // A second session claiming the bot would be odd; starting over is
  // archiving its session (docs/bots.md).
  if ((await sessionMeta(conversation.id))?.bot)
    throw new Error("A bot's session can't be forked");
  const entry = at ?? (await newestEntry(conversation.id))?.id;
  if (entry === undefined) throw new Error('Nothing to fork yet');
  const forked = await conversation.fork(
    entry as EntryId,
    {
      ownership: { kind: 'ownerless' },
      // SessionDoc forks with the parent's current value. It keeps the
      // project, agent, and voice; what belongs to the parent's runs, its
      // starter, or its prompt cache goes. Only the user forks, so it's theirs.
      init: async (tx, newId) => {
        const doc = await tx.doc(SessionDoc, newId);
        doc.title = `${doc.title || 'Session'} (fork)`.slice(0, 200);
        doc.createdAt = Date.now();
        doc.forkedFrom = id;
        doc.forkedAt = entry;
        doc.seenEntry = entry;
        doc.parent = null;
        doc.copiesStale = true;
        for (const field of [
          'archivedAt',
          'startedBy',
          'quiet',
          'userPrompted',
          'handoffs',
          'cleanedUp',
          'watchedBy',
          'schedule',
          'dream',
          'archiveAfterRun',
        ] as const)
          delete doc[field];
      },
    },
    context,
  );
  track('session_create', {
    agent: agentIdOf(await sessionMeta(forked.id)),
    session: forked.id,
    is_child: false,
    origin: 'fork',
    is_worktree: false,
  });
  await sessions.refresh();
  return String(forked.id);
}
