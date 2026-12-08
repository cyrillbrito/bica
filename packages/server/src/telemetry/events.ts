// Every event the server sends to PostHog, and its properties: adding an
// event means adding it here. docs/telemetry.md says what may be sent; names
// follow PostHog's `object_verb` guide. `track` adds the super properties
// (app, install_kind, release, os, arch) to each.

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
}

export type EventName = keyof Events;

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
