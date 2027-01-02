// What Bombadil does in Bica: its own clicks, typing, and scrolling, plus our
// custom actions, and when it holds still to watch.
import {
  actions,
  registerCustomAction,
  weighted,
} from '@antithesishq/bombadil/browser';
import {
  clicks,
  inputs,
  navigation,
  scroll,
  viewports,
  waitOnce,
} from '@antithesishq/bombadil/browser/defaults/actions';

import {
  blank,
  canPrompt,
  clock,
  justSent,
  loaded,
  prompts,
  realModel,
  working,
} from './page.ts';

// Small jobs that lead a real model somewhere different each time. The fake one
// ignores them.
const TASKS = [
  'Compare three sorting algorithms in a table.',
  'Write a small script with a test, run it, and fix what fails.',
  'List the files here and link to each one you would read first.',
  'Run a command that does not exist, then explain the error.',
  'Ask me two questions before you change anything.',
  'Explain this project in detail, with headings, lists, and code.',
  'Read two files at once and say how they differ.',
  'Start a child session that counts the files here.',
  'Rename a file and edit another, then show what changed.',
  'Draw a mermaid diagram of how a request travels.',
  'Count slowly to twenty with a shell command.',
  'Answer in one word: is water wet?',
];

async function send(document: Document, window: Window, text: string) {
  const box = document.querySelector<HTMLTextAreaElement>(
    'textarea[name="prompt"]',
  )!;
  box.focus();
  document.execCommand('insertText', false, text);
  await new Promise((done) => window.setTimeout(done, 50));
  box.dispatchEvent(
    new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      bubbles: true,
      cancelable: true,
    }),
  );
}

// A run fails if one of these never ran (inside.ts reads the names from here).

/** Sends a prompt and watches its run to the end, for rules with a deadline. */
const sendPrompt = registerCustomAction('sendPrompt', send);

/**
 * Sends a prompt and goes on clicking, so the agent is stopped, left, and
 * interrupted. While one works, this queues another.
 */
const sendAndRoam = registerCustomAction('sendAndRoam', send);

let count = 0;

/** Each prompt has its own text, so a rule can tell them apart. */
function prompt() {
  count++;
  return `${TASKS[count % TASKS.length]} token-${count}-end`;
}

const sends = actions(() => {
  if (!canPrompt.current || !loaded.current) return [];
  // A queued prompt isn't in the transcript yet, so it can't be watched.
  return working.current
    ? [sendAndRoam(prompt())]
    : [sendPrompt(prompt()), sendAndRoam(prompt())];
});

/**
 * How long a run may take. We watch a little longer, or a click could leave
 * the page before a rule could fail.
 */
export function runSeconds() {
  return realModel.current ? 120 : 15;
}

export function promptShows(text: string) {
  return prompts.current.some((p) => p.includes(text));
}

let watched: { text: string; since: number } | null = null;

/** After `sendPrompt` until its run ends, and while the page is blank. */
function watching() {
  if (justSent.current !== null && justSent.current !== watched?.text)
    watched = { text: justSent.current, since: clock.current };
  if (blank.current) return true;
  if (!watched) return false;
  const kept = promptShows(watched.text) && !working.current;
  const late = clock.current - watched.since > (runSeconds() + 2) * 1000;
  if (kept || late) watched = null;
  return watched !== null;
}

const roam = weighted([
  [60, clicks],
  [10, sends],
  [15, inputs],
  [8, scroll],
  [6, navigation],
  [4, viewports],
  [6, waitOnce],
]);

export const explore = weighted([
  [1, roam.when(() => !watching())],
  [1, actions(() => ['Wait']).when(watching)],
]);
