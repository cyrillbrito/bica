import type { ConversationId } from '@earendil-works/pi-durable';

import { isBusy } from '@bica/shared/status';
import { archiveWithWorktree } from '../projects/worktrees';
import { tell } from '../sessions/prompts';
import { named, readSession, userWords } from '../sessions/read';
import type { RunEnd } from '../sessions/runs';
import { dropWatchers, leaveParent } from '../sessions/session-doc';
import {
  editSession,
  getConversation,
  parentOf,
  summarize,
} from '../sessions/store';

/** The session `watcher` starts or stops hearing each run this session ends. */
export async function watch(id: string, watcher: string, on: boolean) {
  const conversation = await getConversation(id);
  await editSession(conversation.id, (meta) => {
    dropWatchers(meta, [watcher]);
    if (on) meta.watchedBy = [...(meta.watchedBy ?? []), watcher];
  });
}

/** The user ends every watch on a session, and the watchers hear of it. */
export async function unwatch(id: string) {
  const conversation = await getConversation(id);
  const watchers = await editSession(conversation.id, (meta) => {
    const was = [...(meta.watchedBy ?? [])];
    delete meta.watchedBy;
    return was;
  });
  if (!watchers.length) return;
  const s = await readSession(id);
  for (const watcher of watchers)
    await tell(
      watcher,
      `The user stopped your watch on ${named(s)}: you hear no more of its turns.`,
    );
}

/**
 * A session archived while it ran (session_archive) goes once its work ends,
 * after its notes, so its parent still hears the last reply. A run that fails
 * or asks keeps it open: the user has something to read there.
 */
export async function archiveIfAsked(id: string) {
  const conversation = Number(id) as ConversationId;
  const s = await summarize(conversation);
  // A queued prompt started the next run, whose end comes here again.
  if (!s || isBusy(s.status)) return;
  const asked = await editSession(conversation, (meta) => {
    const was = meta.archiveAfterRun && { ...meta.archiveAfterRun };
    delete meta.archiveAfterRun;
    return was;
  });
  if (!asked || s.status === 'error' || s.status === 'waiting') return;
  await archiveWithWorktree(id, asked.worktree);
}

function outcome({ status, waits, answer }: RunEnd) {
  if (status === 'error') return 'stopped with an error. ';
  if (status === 'waiting')
    return `is waiting for the user:\n${waits.map((w) => `- ${w}`).join('\n')}\n\n`;
  return answer ? 'finished its turn. ' : 'was stopped before it finished. ';
}

/**
 * Notes for the end of a run: to its parent and the sessions that watch it,
 * nothing further up. A parent that can't settle a question or failure
 * passes it up in its own reply, which its parent hears.
 */
export async function reportRunEnd(end: RunEnd) {
  const { id, status, reply } = end;
  const s = await summarize(Number(id) as ConversationId);
  // Archived: done with, so it doesn't report.
  if (!s || s.archivedAt) return;
  const listeners = new Set(s.watchedBy);
  if (s.parent) listeners.add(s.parent);
  listeners.delete(id);
  if (!listeners.size) return;
  const what = `${outcome(end)}Its last reply:\n\n${reply || '(none)'}`;
  // Its parent may itself be a child session, so the question climbs one
  // step at a time instead of every session above hearing it.
  const passUp =
    status === 'error' || status === 'waiting'
      ? '\n\nSettle it only if what you were told covers it. Otherwise say it in your reply, so it reaches the session that leads you, or the user.'
      : '';
  // A parent learns what the user told its child session along with the
  // reply, so writing to a child session costs the parent no run of its own.
  const words = await userWords(end);
  for (const w of listeners) {
    // A session with no parent is the user's, to be left alone, so the
    // watcher must know which.
    if (w !== s.parent) {
      const whose = s.parent ? '' : " and which is the user's";
      await tell(w, `${named(s)}, which you watch${whose}, ${what}`);
      continue;
    }
    await tell(
      w,
      words
        ? `${named(s)}, your child session, got this from the user:\n\n${words}\n\nThen it ${what}${passUp}`
        : `${named(s)}, your child session, ${what}${passUp}`,
    );
  }
}

/**
 * The user takes a session from its parent: it's theirs from now on, and the
 * parent hears to leave it alone.
 */
export async function detach(id: string) {
  const conversation = await getConversation(id);
  const parent = await editSession(conversation.id, (meta) => {
    const was = parentOf(meta);
    if (!was) return undefined;
    leaveParent(meta);
    return was;
  });
  if (!parent) return;
  const s = await readSession(id);
  await tell(
    parent,
    `The user detached ${named(s)} from you, so it's theirs now. Leave it to them: don't message, steer, or stop it unless they ask. You hear no more of its turns.`,
  );
}
