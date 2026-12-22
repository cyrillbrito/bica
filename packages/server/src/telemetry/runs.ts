// Each run as `run_end`, and its tools as `tool_use` (docs/telemetry.md),
// counted from the entries it left.
import type { EntryId, EntryRecord } from '@earendil-works/pi-durable';
import type { CodemodeToolDetails } from '@earendil-works/pi-durable/codemode';
import { CODEMODE_TOOL_NAME } from '@earendil-works/pi-durable/codemode';

import { registry } from '../harness';
import { entriesOf } from '../sessions/read';
import type { RunEnd } from '../sessions/runs';
import { agentIdOf, getConversation, sessionMeta } from '../sessions/store';
import { publicModel } from './models';
import { onSince, telemetryOn, track } from './telemetry';

// Where each session's last run ended: Retry continues a failed run, which
// then starts at the entries already counted.
const counted = new Map<string, EntryId>();

export async function reportRun(end: RunEnd) {
  const before = counted.get(end.id) ?? 0;
  if (end.last) counted.set(end.id, end.last);
  if (!end.first || !telemetryOn()) return;

  // Newest first.
  const entries: EntryRecord[] = [];
  const range = { minEntryId: end.first, maxEntryId: end.last };
  for await (const entry of entriesOf(end.id, range))
    if (entry.id > before) entries.push(entry);
  const messages = entries.flatMap((e) => e.model ?? []);
  const startedAt = messages.at(-1)?.timestamp;
  // Partly from a time when telemetry may have been off: not reported.
  if (!startedAt || startedAt < onSince) return;

  const answers = messages.filter((m) => m.role === 'assistant');
  const ran = answers[0] && publicModel(answers[0].provider, answers[0].model);
  const model = { model_provider: ran?.provider, model_id: ran?.id };
  const { id } = await getConversation(end.id);
  const sum = (of: (usage: (typeof answers)[number]['usage']) => number) =>
    answers.reduce((total, { usage }) => total + of(usage), 0);
  track('run_end', {
    ...model,
    agent: agentIdOf(await sessionMeta(id)),
    thinking_level: answers[0]?.thinkingLevel,
    outcome: outcomeOf(end),
    duration_ms: Date.now() - startedAt,
    turn_count: answers.length,
    input_tokens: sum((u) => u.input),
    output_tokens: sum((u) => u.output),
    cache_read_tokens: sum((u) => u.cacheRead),
    cache_write_tokens: sum((u) => u.cacheWrite),
    cost_usd: sum((u) => u.cost.total),
  });

  const calls = messages.flatMap((m) => {
    if (m.role !== 'toolResult') return [];
    const nested =
      m.toolName === CODEMODE_TOOL_NAME
        ? ((m.details as CodemodeToolDetails | undefined)?.calls ?? [])
        : [];
    return [
      { name: m.toolName, failed: m.isError, ms: m.durationMs },
      ...nested.map((c) => ({
        name: c.name,
        failed: c.status === 'error',
        ms: c.durationMs,
      })),
    ];
  });
  for (const [tool_name, uses] of Map.groupBy(calls, (c) => publicTool(c.name)))
    track('tool_use', {
      ...model,
      tool_name,
      call_count: uses.length,
      error_count: uses.filter((c) => c.failed).length,
      duration_ms_total: uses.reduce((total, c) => total + (c.ms ?? 0), 0),
    });
}

function outcomeOf({ status, answer }: RunEnd) {
  if (status === 'error') return 'error';
  if (!answer) return 'aborted';
  return status === 'waiting' ? 'waiting' : 'done';
}

/**
 * Bica's own tool names pass, and every MCP server's tools count as `mcp`,
 * since a server's and its tools' names are the user's. A name a model made
 * up could say anything, so it goes as `other`.
 */
function publicTool(name: string) {
  if (name.startsWith('mcp__')) return 'mcp';
  const own = registry.snapshot().tools();
  return own.some(({ tool }) => tool.name === name) ? name : 'other';
}
