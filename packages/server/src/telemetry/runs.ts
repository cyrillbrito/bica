// Runs and tools as `run_end` and `tool_use`, and as AI observability's
// traces, generations, and spans (docs/telemetry.md), counted from what the harness commits: its entries say
// every model response and tool result, the ones Pi Durable writes itself
// (invalid arguments, unknown tools, interrupted calls) too, and `pi.live`
// says when a run starts and ends. Arguments are hashed here only to spot
// repeated calls; they and every text stay in the process.
import type {
  AssistantMessage,
  ToolResultMessage,
  Usage,
} from '@earendil-works/pi-ai';
import {
  AgentDoc,
  AssistantEntry,
  CompactionEntry,
  type CommitChange,
  type ConversationId,
  type EntryRecord,
  type LiveState,
  ToolResultEntry,
} from '@earendil-works/pi-durable';
import {
  CODEMODE_TOOL_NAME,
  type CodemodeToolDetails,
} from '@earendil-works/pi-durable/codemode';

import type { ThinkingLevel } from '@bica/shared/protocol';
import { context, getHarness, registry } from '../harness';
import { agentIdOf, sessionMeta } from '../sessions/store';
import type { AgentId } from '@bica/shared/agents';
import type { AiEvents, RunOutcome } from './events';
import { publicModel } from './models';
import { hashId, offForGood, telemetryOn, track, trackAi } from './telemetry';

// The tool that ends a run waiting for the user's answer (tools/ask.ts).
const ASK = 'ask';

interface Tally {
  calls: number;
  nested: number;
  errors: number;
  streak: number;
  maxStreak: number;
  maxRepeat: number;
}

interface ToolTally extends Tally {
  totalMs: number;
  maxMs: number;
}

interface Run {
  // The run's first input: Pi Durable's run identity (`pi.live` run.inputs[0]).
  key: string;
  id: ConversationId;
  // Telemetry was on as it started: a run is reported whole or not at all.
  reported: boolean;
  // Read only for a run that's reported.
  agent?: Promise<AgentId>;
  startedAt: number;
  resumed: boolean;
  turns: number;
  compactions: number;
  usage: {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
    cost: number;
  };
  model?: { provider: string; id: string; thinkingLevel?: string };
  // The model's tool calls by id: their tool, their arguments' hash, and the
  // generation's span.
  calls: Map<
    string,
    { name: string; repeat: number | bigint; generation: string }
  >;
  repeats: Map<number | bigint, number>;
  all: Tally;
  tools: Map<string, ToolTally>;
  // What ended the run so far: the newest response or tool result.
  last?: { stopReason: string } | { tool: string; isError: boolean };
}

const runs = new Map<ConversationId, Run>();
// Inputs placed in this process: a run that starts with one began here, any
// other was resumed after a restart.
const placed = new Set<string>();
let watching: Promise<void> | undefined;

/** Follows every session's runs for good, from startup. */
export function watchRunTelemetry() {
  return (watching ??= (async () => {
    if (offForGood()) return;
    const harness = await getHarness();
    harness.observeCommits({
      advance: ({ changes }) => {
        try {
          // Counted even while off, so a run that ends after telemetry
          // turns back on isn't reported from stale counts.
          committed(changes);
        } catch (error) {
          console.error('[telemetry]', error);
        }
      },
      end: () => {},
    });
  })());
}

function committed(changes: readonly CommitChange[]) {
  // Change order within a commit is unspecified: inputs first, then entries,
  // so a run that ends in the commit of its last answer still counts it.
  for (const change of changes)
    if (change.type === 'submission' && change.value.type === 'input') {
      const { id, status } = change.value;
      if (status === 'placed') placed.add(String(id));
      else if (status !== 'queued') placed.delete(String(id));
    }
  for (const change of changes)
    if (change.type === 'entry') entry(change.value);
  for (const change of changes)
    if (
      change.type === 'document' &&
      change.record.kind === 'pi.live' &&
      change.conversationId !== undefined
    )
      live(
        change.conversationId,
        change.kind === 'change'
          ? (change.value as unknown as LiveState).run
          : undefined,
      );
}

function live(id: ConversationId, run: LiveState['run']) {
  const first = run?.inputs[0];
  const key = first === undefined ? undefined : String(first);
  const current = runs.get(id);
  if (current?.key === key) return;
  if (current) {
    runs.delete(id);
    void ended(id, current).catch((error) =>
      console.error('[telemetry]', error),
    );
  }
  if (key === undefined) return;
  const reported = telemetryOn();
  const agent = reported ? agentOf(id) : undefined;
  // `ended` reports a failure; until then it mustn't count as unhandled.
  agent?.catch(() => {});
  runs.set(id, {
    key,
    id,
    reported,
    agent,
    startedAt: Date.now(),
    resumed: !placed.has(key),
    turns: 0,
    compactions: 0,
    usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, cost: 0 },
    calls: new Map(),
    repeats: new Map(),
    all: tally(),
    tools: new Map(),
  });
  placed.delete(key);
}

function entry(record: EntryRecord) {
  const run = runs.get(record.conversationId);
  if (!run) return;
  if (AssistantEntry.is(record)) {
    const message = record.model?.[0] as AssistantMessage | undefined;
    if (message?.role === 'assistant') answered(run, message);
  } else if (ToolResultEntry.is(record)) {
    const message = record.model?.[0] as ToolResultMessage | undefined;
    if (message?.role === 'toolResult') toolDone(run, message);
  } else if (CompactionEntry.is(record)) run.compactions++;
}

function answered(run: Run, message: AssistantMessage) {
  run.turns++;
  const usage: Partial<Usage> = message.usage ?? {};
  run.usage.input += usage.input ?? 0;
  run.usage.output += usage.output ?? 0;
  run.usage.cacheRead += usage.cacheRead ?? 0;
  run.usage.cacheWrite += usage.cacheWrite ?? 0;
  run.usage.cost += usage.cost?.total ?? 0;
  run.model = {
    provider: message.provider,
    id: message.model,
    thinkingLevel: message.thinkingLevel,
  };
  run.last = { stopReason: message.stopReason };
  const generation = crypto.randomUUID();
  for (const block of message.content ?? [])
    if (block.type === 'toolCall') {
      // The same call with its summary reworded is still a repeat.
      const { summary: _summary, ...args } = block.arguments ?? {};
      run.calls.set(block.id, {
        name: block.name,
        repeat: repeatKey(block.name, JSON.stringify(args)),
        generation,
      });
    }
  const model = publicModel(message.provider, message.model);
  sendAi(run, '$ai_generation', {
    $ai_span_id: generation,
    $ai_model: model.id,
    $ai_provider: model.provider,
    $ai_input_tokens: usage.input ?? 0,
    $ai_output_tokens: usage.output ?? 0,
    $ai_total_tokens: usage.totalTokens ?? 0,
    $ai_cache_read_input_tokens: usage.cacheRead ?? 0,
    $ai_cache_creation_input_tokens: usage.cacheWrite ?? 0,
    $ai_cache_reporting_exclusive: true,
    $ai_input_cost_usd: usage.cost?.input ?? 0,
    $ai_output_cost_usd: usage.cost?.output ?? 0,
    $ai_total_cost_usd: usage.cost?.total ?? 0,
    $ai_latency: seconds(message.durationMs),
    $ai_stop_reason: STOP_REASONS[message.stopReason] ?? message.stopReason,
    $ai_is_error: message.stopReason === 'error',
  });
}

// pi-ai's stop reasons as PostHog's, mapped as @posthog/pi maps them.
const STOP_REASONS: Record<string, string> = {
  toolUse: 'tool_calls',
  aborted: 'stop',
};

function seconds(ms: number | undefined) {
  return ms === undefined ? null : ms / 1000;
}

/** The run's trace, hashed only as it's sent, so nothing is made while off. */
function traceOf(run: Run) {
  return {
    $ai_trace_id: hashId(run.key),
    $ai_session_id: hashId(String(run.id)),
  };
}

/** The run's agent, while it's still to be reported. */
function reporting(run: Run) {
  return run.reported && telemetryOn() ? run.agent : undefined;
}

/** Sends an AI event once the run's agent is known, with the run's trace. */
function sendAi<E extends '$ai_generation' | '$ai_span'>(
  run: Run,
  event: E,
  properties: Omit<
    AiEvents[E],
    '$ai_trace_id' | '$ai_session_id' | '$ai_agent_name'
  >,
) {
  void reporting(run)?.then(
    (agent) =>
      trackAi(event, {
        ...traceOf(run),
        $ai_agent_name: agent,
        ...properties,
      } as AiEvents[E]),
    () => {},
  );
}

function toolSpan(
  run: Run,
  name: string,
  span: string,
  parent: string | undefined,
  isError: boolean,
  durationMs: number | undefined,
) {
  sendAi(run, '$ai_span', {
    $ai_span_id: span,
    $ai_parent_id: parent ?? null,
    $ai_span_name: publicTool(name),
    $ai_span_type: 'tool',
    $ai_latency: seconds(durationMs),
    $ai_is_error: isError,
  });
}

function toolDone(run: Run, message: ToolResultMessage) {
  const call = run.calls.get(message.toolCallId);
  const span = crypto.randomUUID();
  // A code mode script's calls ran before its own result.
  const nested =
    message.toolName === CODEMODE_TOOL_NAME
      ? ((message.details as CodemodeToolDetails | undefined)?.calls ?? [])
      : [];
  for (const call of nested) {
    count(run, call.name, {
      nested: true,
      isError: call.status === 'error',
      durationMs: call.durationMs ?? 0,
      repeat: repeatKey(call.name, call.args),
    });
    toolSpan(
      run,
      call.name,
      crypto.randomUUID(),
      span,
      call.status === 'error',
      call.durationMs,
    );
  }
  toolSpan(
    run,
    message.toolName,
    span,
    call?.generation,
    message.isError,
    message.durationMs,
  );
  count(run, message.toolName, {
    nested: false,
    isError: message.isError,
    durationMs: message.durationMs ?? 0,
    repeat: call?.repeat,
  });
  run.last = { tool: message.toolName, isError: message.isError };
}

function count(
  run: Run,
  name: string,
  call: {
    nested: boolean;
    isError: boolean;
    durationMs: number;
    repeat: number | bigint | undefined;
  },
) {
  const tool = publicTool(name);
  let t = run.tools.get(tool);
  if (!t) run.tools.set(tool, (t = { ...tally(), totalMs: 0, maxMs: 0 }));
  t.totalMs += call.durationMs;
  t.maxMs = Math.max(t.maxMs, call.durationMs);
  const repeats =
    call.repeat === undefined
      ? 1
      : run.repeats
          .set(call.repeat, (run.repeats.get(call.repeat) ?? 0) + 1)
          .get(call.repeat)!;
  for (const each of [run.all, t]) {
    each.calls++;
    if (call.nested) each.nested++;
    if (call.isError) {
      each.errors++;
      each.maxStreak = Math.max(each.maxStreak, ++each.streak);
    } else each.streak = 0;
    each.maxRepeat = Math.max(each.maxRepeat, repeats);
  }
}

async function ended(id: ConversationId, run: Run) {
  const reportedAgent = reporting(run);
  if (!reportedAgent) return;
  const harness = await getHarness();
  const [agent, choice] = await Promise.all([
    reportedAgent,
    harness.snapshot(AgentDoc, id, context),
  ]);
  const ref = run.model ?? {
    provider: choice?.model?.provider ?? 'custom',
    id: choice?.model?.modelId ?? 'custom',
  };
  const model = publicModel(ref.provider, ref.id);
  const outcome = outcomeOf(run);
  const trace = traceOf(run);
  const runHash = trace.$ai_trace_id;
  const durationMs = Date.now() - run.startedAt;
  trackAi('$ai_trace', {
    ...trace,
    $ai_agent_name: agent,
    $ai_latency: durationMs / 1000,
    $ai_total_input_tokens: run.usage.input,
    $ai_total_output_tokens: run.usage.output,
    $ai_is_error: outcome === 'error',
  });
  track('run_end', {
    agent,
    session_hash: trace.$ai_session_id,
    run_hash: runHash,
    model_provider: model.provider,
    model_id: model.id,
    thinking_level: (run.model?.thinkingLevel ?? choice?.thinkingLevel) as
      | ThinkingLevel
      | undefined,
    outcome,
    is_resumed: run.resumed,
    duration_ms: durationMs,
    turn_count: run.turns,
    tool_call_count: run.all.calls,
    nested_tool_call_count: run.all.nested,
    tool_error_count: run.all.errors,
    max_consecutive_tool_errors: run.all.maxStreak,
    max_repeat_call_count: run.all.maxRepeat,
    input_tokens: run.usage.input,
    output_tokens: run.usage.output,
    cache_read_tokens: run.usage.cacheRead,
    cache_write_tokens: run.usage.cacheWrite,
    cost_usd: run.usage.cost,
    compaction_count: run.compactions,
  });
  for (const [tool, t] of run.tools)
    track('tool_use', {
      tool_name: tool,
      call_count: t.calls,
      nested_call_count: t.nested,
      error_count: t.errors,
      duration_ms_total: t.totalMs,
      duration_ms_max: t.maxMs,
      max_consecutive_errors: t.maxStreak,
      max_repeat_call_count: t.maxRepeat,
      agent,
      model_id: model.id,
      run_outcome: outcome,
      run_hash: runHash,
    });
}

/**
 * How the run ended, the way a session's status reads it
 * (shared/src/transcript.ts): an answered `ask` waits for the user, and a run
 * that stops on a tool result was stopped.
 */
function outcomeOf({ last }: Run): RunOutcome {
  if (!last) return 'aborted';
  if ('tool' in last)
    return last.tool === ASK && !last.isError ? 'waiting' : 'aborted';
  if (last.stopReason === 'error') return 'error';
  if (last.stopReason === 'aborted') return 'aborted';
  return 'done';
}

function tally(): Tally {
  return {
    calls: 0,
    nested: 0,
    errors: 0,
    streak: 0,
    maxStreak: 0,
    maxRepeat: 0,
  };
}

function repeatKey(name: string, args: string) {
  return Bun.hash(`${name}\0${args}`);
}

async function agentOf(id: ConversationId) {
  return agentIdOf(await sessionMeta(id));
}

let ownTools: Set<string> | undefined;

/**
 * Bica's own tool names pass, and every MCP server's tools count as `mcp`,
 * since a server's and its tools' names are the user's. A name a model made
 * up could say anything, so it goes as `other`.
 */
function publicTool(name: string) {
  if (name.startsWith('mcp__')) return 'mcp';
  ownTools ??= new Set(
    registry
      .snapshot()
      .tools()
      .map(({ tool }) => tool.name),
  );
  return ownTools.has(name) ? name : 'other';
}
