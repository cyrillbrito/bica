import { defineDoc } from '@earendil-works/pi-durable';

import { isAgent } from '@bica/shared/agents';
import type { PullRequest } from '@bica/shared/protocol';
import type { Forms } from '@bica/shared/requests';

// App metadata stored next to each conversation; Pi Durable has no titles.
// Read and changed through sessionMeta and editSession (store.ts).
export type SessionMeta = {
  title: string;
  createdAt: number;
  projectId?: string;
  // When it was archived; 0 or unset: shown in the list.
  archivedAt?: number;
  // Newest entry opened in the browser; later ones are unread. Unset: treated
  // as read, so sessions that predate the field don't all light up.
  seenEntry?: number;
  // The session this one was forked from.
  forkedFrom?: string;
  // Its last entry from that session.
  forkedAt?: number;
  // The session whose agent started this one (session_start). History only:
  // `parent` says who is in charge now.
  startedBy?: string;
  // The session in charge of it, which hears each run it ends
  // (docs/orchestration.md); null or unset: none, so it's the user's.
  parent?: string | null;
  // Its worktree was removed: the branch and PR it had then. Named when
  // removing was called clean up.
  cleanedUp?: { branch: string | null; pr: PullRequest | null };
  // The id of the agent it runs as (packages/shared/src/agents.ts), read through
  // agentIdOf. Agents were called profiles when the field was named, and it
  // keeps the name so stored sessions read as they are. Unset: from before
  // the field, coding.
  profile?: string;
  // Set only on a bot's own session, at creation: the bot's id
  // (docs/bots.md).
  bot?: string;
  // Each time it left its parent. Named when leaving was called taking over,
  // and stored so.
  handoffs?: { at: number }[];
  // The sessions that watch it (session_watch), which hear each run it ends.
  watchedBy?: string[];
  // Text its prompt shows as it was when taken, by name (copiesFrom in
  // prompts.ts), read through copiesOf. Unset: never taken, or from before
  // the field.
  copies?: Record<string, string>;
  // The next prompt takes them again, as after a compaction. A run already
  // going keeps the old ones, or it would lose a bot's memory midway.
  copiesStale?: boolean;
  // The schedule that started it (docs/schedules.md): a reply of "Nothing
  // new" archives it without a note.
  schedule?: string;
  // The plan account its requests try first, such as anthropic:2, picked
  // under Via in the model picker (docs/models.md). Unset: Auto. An account
  // removed and added again may get the same id, and with it its pins.
  account?: string;
  // Archived while it ran (session_archive), by itself or another session,
  // which waits for its run to end; `worktree`: remove its worktree too.
  archiveAfterRun?: { worktree: boolean };
};

export const SessionDoc = defineDoc<SessionMeta>({
  kind: 'bica.session',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  fork: 'current',
  initial: () => ({ title: '', createdAt: 0 }),
  // Small and often changed: a base now and then keeps replay short.
  checkpointWhen: (_value, _ops, { deltasSinceBase }) => deltasSinceBase >= 32,
});

/** The forms put to the user (docs/requests.md), by the call that made each. */
export const FormsDoc = defineDoc<Forms>({
  kind: 'bica.forms',
  version: 1,
  scope: 'conversation',
  history: 'latest',
  // A fork can't answer its parent's forms.
  fork: 'initial',
  initial: () => ({ forms: {} }),
  checkpointWhen: (_value, _ops, { deltasSinceBase }) => deltasSinceBase >= 32,
});

/**
 * The copies its prompt shows. Each was a field of its own up to v0.2.0, which
 * a run that goes on after the update still needs.
 */
export function copiesOf(meta?: SessionMeta) {
  return (meta?.copies ?? meta ?? {}) as Record<string, string | undefined>;
}

/** It has no parent from now on: it's the user's. */
export function leaveParent(meta: SessionMeta) {
  meta.parent = null;
  meta.handoffs = [...(meta.handoffs ?? []), { at: Date.now() }];
}

export function dropWatchers(meta: SessionMeta, ids: string[]) {
  const rest = (meta.watchedBy ?? []).filter((w) => !ids.includes(w));
  if (rest.length) meta.watchedBy = rest;
  else delete meta.watchedBy;
}

/** The agent a session runs as; one this Bica doesn't know runs as Coding. */
export function agentIdOf(meta?: { profile?: string }) {
  return isAgent(meta?.profile) ? meta.profile : 'coding';
}
