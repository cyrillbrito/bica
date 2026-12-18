// Every event the server sends to PostHog, and its properties: adding an
// event means adding it here. docs/telemetry.md says what may be sent; names
// follow PostHog's `object_verb` guide. `track` adds the super properties
// (app, install_kind, release, os, arch) to each.
import type { AgentId } from '@bica/shared/agents';
import type { ThinkingLevel } from '@bica/shared/protocol';

/** A hashed session or run id, from `hashId`: never the raw id. */
export type Hash = string;

/** A raw session id. `track` sends it as `session_hash`, hashed. */
export type SessionRef = string | number;

/** A text's length as a coarse bucket, from `lengthBucket`. */
export type LengthBucket = '0' | '1-99' | '100-999' | '1k-9k' | '10k+';

export type RunOutcome = 'done' | 'error' | 'aborted' | 'waiting';

export interface Events {
  server_start: { is_new_install: boolean };
  // Once a day, so a server that runs for weeks still counts as active.
  server_heartbeat: {
    project_count: number;
    worktree_count: number;
    open_session_count: number;
    // Sessions with a message in the last day.
    active_session_count: number;
  };

  session_create: {
    agent: AgentId;
    session: SessionRef;
    // Has a parent session that hears of it.
    is_child: boolean;
    // Who started it: the user, another session (`bot` when that is a bot's
    // session), a schedule's run, a dream, or the user's fork.
    origin: 'user' | 'session' | 'bot' | 'schedule' | 'dream' | 'fork';
    is_worktree: boolean;
  };
  session_archive: { agent: AgentId; session: SessionRef };
  prompt_send: {
    agent: AgentId;
    session: SessionRef;
    sender: 'user' | 'agent' | 'bica';
    mode: 'prompt' | 'steer' | 'queue';
    has_images: boolean;
    length_bucket: LengthBucket;
  };

  // One per run, from runs.ts. Counts include the calls code mode scripts
  // make, which `nested_tool_call_count` counts apart.
  run_end: {
    agent: AgentId;
    session_hash: Hash;
    run_hash: Hash;
    // Pi-ai's provider and model ids; 'custom' for any other, whose name
    // could be private.
    model_provider: string;
    model_id: string;
    thinking_level?: ThinkingLevel;
    outcome: RunOutcome;
    // The run began before this process started, so its counts are partial.
    is_resumed: boolean;
    duration_ms: number;
    turn_count: number;
    tool_call_count: number;
    nested_tool_call_count: number;
    tool_error_count: number;
    max_consecutive_tool_errors: number;
    // The most calls with the same tool and the same arguments in the run.
    max_repeat_call_count: number;
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    cache_write_tokens: number;
    cost_usd: number;
    compaction_count: number;
  };
  // One per tool per run, not per call, to keep the volume low.
  tool_use: {
    // Bica's own tool names; any other name is sent as 'other'.
    tool_name: string;
    call_count: number;
    // Of those, the calls a code mode script made.
    nested_call_count: number;
    error_count: number;
    duration_ms_total: number;
    duration_ms_max: number;
    max_consecutive_errors: number;
    max_repeat_call_count: number;
    agent: AgentId;
    model_id: string;
    run_outcome: RunOutcome;
    run_hash: Hash;
  };
  worktree_create: Record<string, never>;
  worktree_remove: { is_forced: boolean };
  commit_create: { is_amend: boolean };
  terminal_start: { by: 'user' | 'agent' };
  voice_call_start: { session: SessionRef };
  // Hung up by the user, by Bica after a long quiet, or by OpenAI.
  voice_call_end: {
    session: SessionRef;
    duration_ms: number;
    reason: 'user' | 'idle' | 'closed';
  };
  provider_connect: { provider: string; method: 'key' | 'sign_in' };
  bot_create: Record<string, never>;
  bot_delete: Record<string, never>;
  // Made by the user in the composer, or by a session's agent.
  schedule_create: {
    by: 'user' | 'agent';
    is_repeat: boolean;
    // Its runs start a new session, or prompt the session that made it.
    is_new_session: boolean;
  };
  schedule_fire: {
    is_repeat: boolean;
    is_new_session: boolean;
    // Due while Bica was off or asleep.
    is_late: boolean;
  };
  // One per dream: what it dreamed about, and how it ended.
  dream_end: {
    target_kind: 'project' | 'bot' | 'user';
    outcome: 'done' | 'failed' | 'timed_out';
  };
  dream_proposal_review: {
    target_kind: 'project' | 'user';
    decision: 'apply' | 'dismiss';
  };
  // One per toolkit in a call that runs connected apps' tools. The toolkit
  // is Composio's public slug, such as `gmail`; arguments never leave.
  connected_app_use: {
    toolkit: string;
    call_count: number;
    // Ran, waits on an approval card, or failed.
    outcome: 'done' | 'held' | 'failed';
  };
  mcp_server_add: { transport: 'local' | 'http' };
  mcp_server_enable: { transport: 'local' | 'http' };
}

export type EventName = keyof Events;

// PostHog's AI observability events, shaped as its Pi extension (@posthog/pi)
// sends them: a trace per run, a generation per model call, and a span per
// tool call under the call that made it. Always as its privacy mode does, so
// no prompt, output, tool input or output, or error text.
interface AiEvent {
  $ai_trace_id: Hash;
  $ai_session_id: Hash;
  $ai_agent_name: AgentId;
}

export interface AiEvents {
  $ai_generation: AiEvent & {
    $ai_span_id: string;
    $ai_model: string;
    $ai_provider: string;
    $ai_input_tokens: number;
    $ai_output_tokens: number;
    $ai_total_tokens: number;
    $ai_cache_read_input_tokens: number;
    $ai_cache_creation_input_tokens: number;
    // Pi-ai counts input without the cached tokens, for every provider.
    $ai_cache_reporting_exclusive: true;
    $ai_input_cost_usd: number;
    $ai_output_cost_usd: number;
    $ai_total_cost_usd: number;
    $ai_latency: number | null;
    $ai_stop_reason: string;
    $ai_is_error: boolean;
  };
  $ai_span: AiEvent & {
    $ai_span_id: string;
    // The generation that made the call, or the code mode call whose script did.
    $ai_parent_id: string | null;
    // Bica's own tool names, as `tool_use` sends them.
    $ai_span_name: string;
    $ai_span_type: 'tool';
    $ai_latency: number | null;
    $ai_is_error: boolean;
  };
  $ai_trace: AiEvent & {
    $ai_latency: number;
    $ai_total_input_tokens: number;
    $ai_total_output_tokens: number;
    $ai_is_error: boolean;
  };
}

export type AiEventName = keyof AiEvents;

/** Where one of Bica's own errors came from, sent with its `$exception`. */
export interface ErrorProperties {
  source:
    | 'uncaught_exception'
    | 'unhandled_rejection'
    | 'harness'
    | 'socket_request'
    | 'socket_topic';
  // A socket request's call, or a topic's name.
  call?: string;
  // The harness's report type and what it names: Bica's own task kinds,
  // extensions, and host callbacks.
  report_type?: string;
  task_kind?: string;
  extension?: string;
  callback?: string;
}

export function lengthBucket(length: number): LengthBucket {
  if (length === 0) return '0';
  if (length < 100) return '1-99';
  if (length < 1000) return '100-999';
  if (length < 10_000) return '1k-9k';
  return '10k+';
}
