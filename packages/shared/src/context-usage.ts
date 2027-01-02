// How full a session's context window is, whether the prompt cache is warm,
// and the limits for shrinking it (docs/context-usage.md). The chip, the nag
// above the composer, and housekeeping read this.
import type { Message, Usage } from '@earendil-works/pi-ai';
import {
  calculateContextTokens,
  estimateMessageTokens,
} from '@earendil-works/pi-ai/utils/estimate';
import type { ContextView, ConversationView } from '@earendil-works/pi-durable';

import { piDocs } from './pi-types';
import { PruneEntry, pruneEdits, prunedTokens } from './prune';
import type { ModelCatalog } from './protocol';

export interface ContextUsage {
  /** Tokens in the window: the last request, plus estimates of what came after. */
  used: number;
  /** Absent: the model isn't in the catalog. */
  window?: number;
  /** When the last request went out and how long its cache lives (ms). */
  cache?: { at: number; ttl: number };
  compacting: boolean;
  running: boolean;
  /** Tokens pruning would take off now (packages/shared/src/prune.ts). */
  prunable: number;
}

// Pi Durable leaves these answers out of the model context.
const EXCLUDED = new Set(['aborted', 'error', 'deferred']);

/**
 * What each active entry adds to the model context now, after pruning's
 * edits: Pi Durable's ContextView, worked out from a watched view, since
 * Durable only gives it through an async read.
 */
function contextOf(
  view: ConversationView,
): Pick<ContextView, 'entries' | 'contributions'> {
  const edits = new Map<number, readonly Message[]>();
  for (const entry of view.entries)
    for (const edit of entry.edits ?? [])
      edits.set(edit.target, edit.action === 'replace' ? edit.messages : []);
  return {
    entries: view.entries,
    contributions: view.entries.map((entry) =>
      (edits.get(entry.id) ?? entry.model ?? []).filter(
        (m) => m.role !== 'assistant' || !EXCLUDED.has(m.stopReason),
      ),
    ),
  };
}

/**
 * Measured as Pi Durable measures it before auto-compacting (its
 * estimateContext): the newest answer's request, plus pi-ai's estimates of
 * the messages after it. Pruning since that answer shrank what it measured.
 */
export function contextUsage(
  view: ConversationView,
  catalog: ModelCatalog | undefined,
): ContextUsage {
  const ctx = contextOf(view);
  // Answers before the head marker (kept entries) measured a context that no
  // longer exists.
  const marker = ctx.entries[0]?.head !== undefined ? ctx.entries[0].id : -1;
  const estimates = ctx.contributions.map((messages) =>
    messages.reduce((n, m) => n + estimateMessageTokens(m), 0),
  );
  const estimated = estimates.reduce((a, b) => a + b, 0);

  let used = 0;
  let measuredAt = -1;
  for (let i = ctx.entries.length - 1; i >= 0 && measuredAt < 0; i--) {
    const messages = ctx.contributions[i]!;
    const at =
      ctx.entries[i]!.id > marker
        ? messages.findLastIndex(
            (m) =>
              m.role === 'assistant' && calculateContextTokens(m.usage) > 0,
          )
        : -1;
    if (at < 0) {
      used += estimates[i]!;
      continue;
    }
    const answer = messages[at] as Extract<Message, { role: 'assistant' }>;
    used += calculateContextTokens(answer.usage);
    for (const m of messages.slice(at + 1)) used += estimateMessageTokens(m);
    measuredAt = i;
  }
  let stale = 0;
  if (measuredAt >= 0)
    // v0.1.0 stored prunes without `freed`.
    for (const entry of ctx.entries.slice(measuredAt + 1))
      if (PruneEntry.is(entry)) stale += entry.data.freed ?? 0;
  used = Math.max(0, used - stale);
  // The estimates miss the provider's own framing and real tokenizer; scaled
  // to the measured size, pruning's saving matches the chip's number.
  const scale = estimated > 0 && measuredAt >= 0 ? used / estimated : 1;
  const prunable = prunedTokens(ctx, pruneEdits(ctx)) * scale;

  const model = piDocs(view)['pi.agent'];
  const info = catalog?.models.find(
    (m) =>
      m.provider === model?.model?.provider && m.id === model?.model?.modelId,
  );

  // The cache restarts with every request the provider counted, failed ones
  // too, so this reads the raw entries rather than the model context.
  let lastRequest: number | undefined;
  let lastWrite: Usage | undefined;
  for (const entry of view.entries)
    for (const m of entry.model ?? []) {
      if (m.role !== 'assistant') continue;
      if (calculateContextTokens(m.usage) > 0) lastRequest = m.timestamp;
      if (m.usage.cacheWrite > 0) lastWrite = m.usage;
    }
  // The long tier only when the provider reported writing to it.
  const ttl = lastWrite?.cacheWrite1h
    ? info?.cacheTtl.long
    : info?.cacheTtl.short;
  const live = piDocs(view)['pi.live'];

  return {
    used,
    window: info?.contextWindow,
    cache:
      lastRequest !== undefined && lastWrite && ttl
        ? { at: lastRequest, ttl: ttl * 1000 }
        : undefined,
    compacting: !!live?.compactions?.length,
    running: !!live?.run,
    prunable,
  };
}

// Below this pruning isn't worth offering.
export const MIN_PRUNE = 1000;

// Past 200k a session gets slow, pricey and forgetful, whatever the window.
export const BLOATED = 200_000;

// A long-lived session above this, even after pruning, compacts before its
// cache expires (packages/server/src/sessions/housekeeping.ts). Below it, the
// compaction may cost more than it saves.
export const LONG_LIVED_COMPACT_AT = 120_000;

/**
 * Why Prune can't run now, if it can't. A running agent doesn't block it: the
 * edits land at its next step. A compaction does, since its summary would
 * hide the entries the edits target. The server refuses on this rule too.
 */
export function pruneBlocked(u: Pick<ContextUsage, 'compacting' | 'prunable'>) {
  if (u.compacting) return 'Wait for the compaction to finish';
  if (u.prunable < MIN_PRUNE)
    return 'Not enough old tool output yet. Recent steps always stay.';
}
