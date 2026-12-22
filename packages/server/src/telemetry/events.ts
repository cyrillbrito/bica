// Every event the server sends to PostHog, and its properties: adding an
// event means adding it here. docs/telemetry.md says what may be sent; names
// follow PostHog's `object_verb` guide.
import type { AgentId } from '@bica/shared/agents';

/** The model that ran, as `publicModel` names it. */
interface Model {
  model_provider?: string;
  model_id?: string;
}

export interface Events {
  server_start: Record<string, never>;
  session_create: {
    agent: AgentId;
    // Who started it: the user, a session's agent, a schedule's run, or the
    // user's fork.
    origin: 'user' | 'session' | 'schedule' | 'fork';
    is_worktree: boolean;
  };
  prompt_send: {
    agent: AgentId;
    sender: 'user' | 'agent' | 'bica';
    mode: 'prompt' | 'steer';
    has_images: boolean;
  };
  // One per run, from runs.ts.
  run_end: Model & {
    agent: AgentId;
    thinking_level?: string;
    outcome: 'done' | 'error' | 'aborted' | 'waiting';
    duration_ms: number;
    turn_count: number;
    input_tokens: number;
    output_tokens: number;
    cache_read_tokens: number;
    cache_write_tokens: number;
    cost_usd: number;
  };
  // One per tool per run, not per call, to keep the volume low. Calls that
  // code mode scripts make count too.
  tool_use: Model & {
    // Bica's own tool names; any other goes as `mcp` or `other`.
    tool_name: string;
    call_count: number;
    error_count: number;
    duration_ms_total: number;
  };
  commit_create: Record<string, never>;
  terminal_start: { by: 'user' | 'agent' };
  // Hung up by the user, by Bica after a long quiet, or by OpenAI.
  voice_call_end: { duration_ms: number; reason: 'user' | 'idle' | 'closed' };
  provider_connect: { provider: string; method: 'key' | 'sign_in' };
  // Made by the user in the composer, or by a session's agent.
  schedule_create: { by: 'user' | 'agent'; is_repeat: boolean };
}

/** Where one of Bica's own errors came from, sent with its `$exception`. */
export interface ErrorProperties {
  source:
    | 'uncaught_exception'
    | 'unhandled_rejection'
    | 'harness'
    | 'socket_request'
    | 'socket_topic';
  // A socket request's call, a topic's name, or the harness report's kind.
  call?: string;
}
