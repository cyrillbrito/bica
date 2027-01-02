// What run.ts asks of the container, and what it gets back.

export const FAKE = 'faux/faux-1';
/** Where the gateway listens, in a folder both containers share. */
export const SOCKET = '/gateway/socket';

export interface Job {
  seconds: number;
  /** Check only this rule; absent: all of them. */
  rule?: string;
  /** Plant the rule's bug first, and stop once it is caught. */
  bug: boolean;
  model: string;
  maxCalls: number;
}

/** What a custom action led to, which it waited for itself (actions.ts). */
export type Outcome = {
  action: string;
  /** What it acted on, such as the prompt it sent. */
  on: string;
  /** What went wrong; empty when nothing did. */
  wrong: string;
  ms: number;
};

export interface Summary {
  /** Why the run can't be trusted, if it can't. */
  failed?: string;
  /** How often each action ran. */
  actions: Record<string, number>;
  /** Custom actions that never ran. */
  missing: string[];
  /** States seen per page. */
  screens: Record<string, number>;
  broken: Record<
    string,
    {
      /** How many states it was broken in, and the first one. */
      states: number;
      state: number;
      seconds: number;
      screen: string;
      saw: Record<string, string>;
      screenshot?: string;
      /** Each thing a custom action did that went wrong, where it first did. */
      cases: Record<string, { seconds: number; screenshot?: string }>;
    }
  >;
  /** How often each finding of known.ts turned up. */
  findings: Record<string, number>;
  states: number;
  modelCalls: number;
}
