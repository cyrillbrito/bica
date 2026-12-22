type None = Record<string, never>;

/**
 * Every event the browser sends of its own, with its properties
 * (docs/telemetry.md). Values are Bica's own names, never the user's: an
 * action's id, a tab, a setting's name. posthog-js sends `$pageview`,
 * `$web_vitals`, `$exception`, and replays.
 */
export interface Events {
  // A row picked in ⌘K: its action's id, such as `a:new-here`, or the kind
  // of row for sessions, workspaces, and terminals.
  command_run: { command: string };
  // An action's shortcut, with the palette closed or open.
  shortcut_use: { shortcut: string };
  side_panel_tab_open: { tab: string };
  // Over a session's chat or on a workspace page.
  file_open: None;
  diff_open: None;
  // A setting's name; its value only when it's a switch or a fixed choice.
  setting_change: { setting: string; value?: string };
  dictation_start: None;
}

export type EventName = keyof Events;
