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

import type { Outcome } from '../summary.ts';
import { LINKS } from './links.ts';
import {
  blank,
  canPrompt,
  clock,
  fileLinks,
  handles,
  hasChanges,
  justDid,
  loaded,
  path,
  prompts,
  realModel,
  squeezed,
  stopped,
  unanswered,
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

type Done = { outcome?: Outcome };

/**
 * Waits until `check` finds nothing wrong, and leaves how that went for the
 * rules. An action that waits itself measures the real time, and no other
 * click can take the page away first. Bombadil gives up on an action after five
 * seconds and never sees how a slower one went, so keep `ms` at 4000 or less.
 */
async function expectSoon(
  window: Window,
  action: string,
  on: string,
  ms: number,
  check: () => string | Promise<string>,
) {
  // The last action's must not pass for this one's.
  delete (window as Window & Done).outcome;
  const started = Date.now();
  let wrong = await check();
  while (wrong && Date.now() - started < ms) {
    await new Promise((done) => window.setTimeout(done, 20));
    wrong = await check();
  }
  (window as Window & Done).outcome = {
    action,
    on,
    wrong,
    ms: Date.now() - started,
  };
}

function type(document: Document, text: string) {
  const box = document.querySelector<HTMLTextAreaElement>(
    'textarea[name="prompt"]',
  )!;
  box.focus();
  document.execCommand('insertText', false, text);
  return box;
}

/** How long a prompt may take to show. */
const AT_ONCE = 1000;

/** `how`: Enter, a click on the send button, or ⌘Enter, which queues. */
async function send(
  document: Document,
  window: Window,
  text: string,
  how: string,
) {
  const box = type(document, text);
  await new Promise((done) => window.setTimeout(done, 50));
  if (how === 'button')
    box.form!.querySelector<HTMLElement>('button[type=submit]')?.click();
  else
    box.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Enter',
        code: 'Enter',
        ctrlKey: how === 'queue',
        bubbles: true,
        cancelable: true,
      }),
    );
  // In the transcript, or in a line above the composer while it waits.
  await expectSoon(window, 'send', text, AT_ONCE, () =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '[data-kind], [title="Back to the composer"]',
      ),
    ].some((e) => e.innerText.includes(text))
      ? ''
      : 'the prompt is nowhere on the page',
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

/** Types in the composer without sending. */
const typeDraft = registerCustomAction(
  'typeDraft',
  async (document, window, text: string) => {
    const box = type(document, text);
    await expectSoon(window, 'typeDraft', text, 200, () =>
      box.isConnected && box.value.includes(text)
        ? ''
        : `the composer holds "${box.value}"`,
    );
  },
);

/** Clicks a file link in a reply, and waits for what it should open. */
const openFileLink = registerCustomAction(
  'openFileLink',
  async (document, window, kind: string, text: string, shows: string) => {
    // A path that isn't a link is clicked all the same, as the user would.
    const found = [
      ...document.querySelectorAll<HTMLElement>('[data-kind=text] :is(a,code)'),
    ].filter((e) => e.textContent === text);
    found.at(-1)!.click();
    // Code and pages of their own sit in shadow roots and frames.
    const words = (root: Document | ShadowRoot): string =>
      [
        // A frame has a `Document` of its own, so `instanceof` fails on it.
        'body' in root ? root.body?.innerText : root.textContent,
        ...[...root.querySelectorAll('*')].map((e) => {
          const inner =
            e.shadowRoot ??
            (e instanceof HTMLIFrameElement ? e.contentDocument : null);
          return inner ? words(inner) : '';
        }),
      ].join(' ');
    await expectSoon(window, 'openFileLink', `${kind}: ${text}`, 3000, () =>
      (
        shows.startsWith('/')
          ? window.location.pathname.startsWith(shows)
          : words(document).includes(shows)
      )
        ? ''
        : `"${shows}" never showed`,
    );
  },
);

/** Opens Changes, and compares it with what git itself says. */
const compareChanges = registerCustomAction(
  'compareChanges',
  async (document, window) => {
    const all = (selector: string) => [
      ...document.querySelectorAll<HTMLElement>(selector),
    ];
    const page = encodeURIComponent(
      window.location.pathname + window.location.search,
    );
    // Bica looks at git every second and a half, and agents go on working.
    await expectSoon(window, 'compareChanges', page, 4000, async () => {
      const tab = all('[role=tab]').find(
        (e) => e.textContent!.trim() === 'Changes' && e.checkVisibility(),
      );
      if (!tab) {
        all('button[title^="Files and changes"]')[0]?.click();
        return 'Changes never opened';
      }
      if (tab.ariaSelected !== 'true') tab.click();
      for (const closed of all('h3 button[aria-expanded=false]'))
        if (/^(Staged|Changes)/.test(closed.innerText)) closed.click();
      const files = (await (
        await window.fetch(`/testing/changes?page=${page}`)
      ).json()) as string[] | null;
      // Not a repo, or so many that only the rows on screen are drawn.
      if (!files || files.length > 200) return '';
      const rows = all('[aria-label=Workspace] file-tree-container')
        .filter((e) => e.checkVisibility())
        .flatMap((e) => [
          ...e.shadowRoot!.querySelectorAll<HTMLElement>('[data-item-path]'),
        ]);
      const missing = files.filter(
        (file) =>
          !rows.some((row) => {
            const path = row.dataset.itemPath!.replaceAll('\u200b', '');
            return (
              path === file ||
              // As a list, rows hold only names.
              path === file.split('/').at(-1) ||
              // In a folder someone closed.
              (row.ariaExpanded === 'false' && file.startsWith(path))
            );
          }),
      );
      return missing.length ? `not in Changes: ${missing.join(', ')}` : '';
    });
  },
);

/** Opens Bica as a new user would: no provider, and nothing remembered. */
const startFresh = registerCustomAction(
  'startFresh',
  async (_document, window) => {
    await window.fetch('/testing/sign-out');
    window.localStorage.clear();
    delete (window as Window & Done).outcome;
    // Later, since leaving the page would end this action early.
    window.setTimeout(() => window.location.assign('/'), 50);
  },
);

/** Drags a column's edge with the real mouse, also far past its limits. */
const drags = actions(() =>
  handles.current.flatMap(({ x, y, width }) =>
    [1, width * 0.2, width * 0.5, width - 1].map((to) => ({
      MouseDrag: {
        from: { x, y },
        to: { x: to, y },
        steps: 5,
        delayMillis: 5,
      },
    })),
  ),
);

const opens = actions(() =>
  canPrompt.current
    ? LINKS.filter((l) => fileLinks.current.includes(l.text)).map((l) =>
        openFileLink(l.kind, l.text, l.shows),
      )
    : [],
);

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
    ? ['enter', 'button', 'queue'].map((how) => sendAndRoam(prompt(), how))
    : ['enter', 'button'].flatMap((how) => [
        sendPrompt(prompt(), how),
        sendAndRoam(prompt(), how),
      ]);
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

const stoppedAt = new Set<string>();

/**
 * A prompt that got no reply, unless you stopped its run: nothing says so, and
 * the prompt just stands there.
 */
export function leftUnanswered() {
  if (stopped.current) stoppedAt.add(path.current);
  const did = justDid.current?.name ?? '';
  if (did.startsWith('send')) stoppedAt.delete(path.current);
  return stoppedAt.has(path.current) ? null : unanswered.current;
}

/** The text `sendPrompt` just sent, or null. */
export function justSent() {
  const did = justDid.current;
  return did?.name === 'sendPrompt' ? did.on : null;
}

/** The longest deadline of a rule about what the page shows, in seconds. */
const PAGE_SECONDS = 5;
let watched: { text: string; since: number } | null = null;
let odd: number | null = null;
let fresh: number | null = null;

/**
 * After `sendPrompt` until its run ends, after `startFresh` until the setup,
 * and while the page shows what a rule gives it a few seconds to mend.
 */
function watching() {
  const late = (since: number, seconds: number) =>
    clock.current - since > (seconds + 2) * 1000;

  const sent = justSent();
  if (sent !== null && sent !== watched?.text)
    watched = { text: sent, since: clock.current };
  if (
    watched &&
    ((promptShows(watched.text) && !working.current) ||
      late(watched.since, runSeconds()))
  )
    watched = null;

  if (justDid.current?.name === 'startFresh') fresh ??= clock.current;
  if (fresh && (path.current === '/setup' || late(fresh, PAGE_SECONDS)))
    fresh = null;

  const wrong =
    blank.current || !!leftUnanswered() || squeezed.current.length > 0;
  odd = wrong ? (odd ?? clock.current) : null;

  return !!watched || !!fresh || (!!odd && !late(odd, PAGE_SECONDS));
}

// With a real model, Claude stays signed in, and home has no reason to ask.
const freshStarts = actions(() =>
  path.current === '/setup' || realModel.current ? [] : [startFresh()],
);

const roam = weighted([
  [56, clicks],
  [10, sends],
  [15, inputs],
  [8, scroll],
  [6, navigation],
  [4, viewports],
  [6, waitOnce],
  [9, opens],
  [4, drags],
  [3, actions(() => (canPrompt.current ? [typeDraft(`draft ${count}`)] : []))],
  [3, actions(() => (hasChanges.current ? [compareChanges()] : []))],
  [1, freshStarts],
]);

export const explore = weighted([
  [1, roam.when(() => !watching())],
  [1, actions(() => ['Wait']).when(watching)],
]);
