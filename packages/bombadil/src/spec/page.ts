// What the rules and actions can see of the page. Bombadil reads every cell
// here after each action, inside the browser, so a function can't use anything
// from outside itself and must return plain data.
import { extract } from '@antithesishq/bombadil/browser';

import type { Outcome } from '../summary.ts';

/** The text of each of your prompts in the open transcript. */
export const prompts = extract((s) =>
  [...s.document.querySelectorAll<HTMLElement>('[data-kind="user"]')].map(
    (e) => e.innerText,
  ),
);

/** A run is going in the open session. */
export const working = extract(
  (s) => !!s.document.querySelector('[role="status"] .shimmer'),
);

/** A session's transcript is there, so `working` can be believed. */
export const loaded = extract(
  (s) =>
    !s.window.location.pathname.startsWith('/s/') ||
    !!s.document.querySelector('[data-kind]'),
);

/** The composer is there, and nothing covers it. */
export const canPrompt = extract((s) => {
  const box = s.document.querySelector('textarea[name="prompt"]');
  // Menus stay in the page while closed, so only visible ones count.
  const covered = [
    ...s.document.querySelectorAll('[role=dialog],dialog,:popover-open'),
  ].some((e) => e.checkVisibility());
  return (
    !!box &&
    box.getBoundingClientRect().width > 0 &&
    !box.closest('[inert]') &&
    !covered
  );
});

/** What the composer holds and offers, or null where there is none. */
export const composer = extract((s) => {
  const box = s.document.querySelector<HTMLTextAreaElement>(
    'textarea[name="prompt"]',
  );
  const form = box?.form;
  if (!form?.checkVisibility()) return null;
  const on = (b: HTMLButtonElement | null | undefined) =>
    !!b && !b.disabled && !b.closest('[aria-disabled=true],[aria-hidden=true]');
  // Empty, the same spot may hold Stop or a voice call, which don't submit.
  const send = form.querySelector<HTMLButtonElement>('button[type=submit]');
  const more = form.querySelector<HTMLButtonElement>(
    'button[title="More ways to send"]',
  );
  const menu = s.document.getElementById(
    more?.getAttribute('popovertarget') ?? '',
  );
  const schedule = [...(menu?.querySelectorAll('button') ?? [])].find((b) =>
    b.innerText.startsWith('Schedule'),
  );
  return {
    locked: box!.disabled || box!.readOnly,
    filled: box!.value.trim() !== '' || !!form.querySelector('img'),
    canSend: on(send),
    canSchedule: on(more) && on(schedule),
  };
});

/**
 * A prompt of ours that nothing came back for, though no run is going: no
 * words, tool call, form, or error after it.
 */
export const unanswered = extract((s) => {
  if (s.document.querySelector('[role="status"] .shimmer')) return null;
  const rows = [...s.document.querySelectorAll<HTMLElement>('[data-kind]')];
  const last = rows.findLastIndex(
    (r) => r.dataset.kind === 'user' && /token-\d+-end/.test(r.innerText),
  );
  // 'forked': a fork made while the agent worked ends at the prompt.
  const answers = ['text', 'activity', 'request', 'error', 'forked'];
  return last < 0 ||
    rows.slice(last).some((r) => answers.includes(r.dataset.kind!))
    ? null
    : rows[last]!.innerText;
});

/** The last action may have stopped a run: a Stop button, or Esc. */
export const stopped = extract((s) => {
  const action = s.lastAction;
  if (action === null || typeof action !== 'object') return false;
  if ('PressKey' in action) return action.PressKey.code === 27;
  if (!('Click' in action)) return false;
  const { accessibleName, textContent } = action.Click.fingerprint;
  return (accessibleName ?? textContent ?? '').startsWith('Stop');
});

/**
 * Tool calls a reply says it made that no row above it shows. The fake model
 * ends each run with such a line (model.ts).
 */
export const missingCalls = extract((s) => {
  const rows = [...s.document.querySelectorAll<HTMLElement>('[data-kind]')];
  return rows.flatMap((row, i) => {
    const said = row.dataset.kind === 'text' ? row.textContent!.trim() : '';
    if (!said.startsWith('Ran: ')) return [];
    const shown = rows
      .slice(0, i)
      .flatMap((r) => [...r.querySelectorAll('details > summary')])
      .map((e) => e.textContent);
    return said
      .slice(5)
      .split(' + ')
      .filter((call) => !shown.some((text) => text!.includes(call)));
  });
});

/** The handles that resize the columns, in the middle of each. */
export const handles = extract((s) =>
  [...s.document.querySelectorAll('[role=separator][aria-valuenow]')]
    // A hidden column is there too, with no width.
    .filter((e) => e.parentElement!.getBoundingClientRect().width > 0)
    .map((e) => e.getBoundingClientRect())
    .map((r) => ({
      x: r.left + r.width / 2,
      y: r.top + r.height / 2,
      width: s.window.innerWidth,
    })),
);

/**
 * What a column too wide or too narrow breaks: a page with no room, or a
 * button pushed past the edge of its own column.
 */
export const squeezed = extract((s) => {
  const main = s.document.querySelector('main');
  if (!main) return [];
  const room = Math.round(main.getBoundingClientRect().width);
  const columns = [
    main,
    ...[...s.document.querySelectorAll('[role=separator][aria-valuenow]')].map(
      (e) => e.parentElement!,
    ),
  ].filter((e) => e.getBoundingClientRect().width > 0);
  const cut = columns.flatMap((column) => {
    const { left, right } = column.getBoundingClientRect();
    return [...column.querySelectorAll<HTMLElement>('button,textarea')]
      .filter((b) => {
        const r = b.getBoundingClientRect();
        const middle = r.left + r.width / 2;
        return (
          r.width > 1 &&
          b.checkVisibility() &&
          // Wide tables and code scroll on their own.
          !b.closest('[aria-hidden=true],.markdown') &&
          (middle < left || middle > right)
        );
      })
      .map((b) => `cut off: ${b.title || b.innerText || b.tagName}`);
  });
  return room < Math.min(320, s.window.innerWidth) - 1
    ? [`the page is ${room} pixels wide`, ...cut]
    : cut;
});

/** What file links the open transcript shows, by their text. */
export const fileLinks = extract((s) =>
  [...s.document.querySelectorAll('[data-kind=text] :is(a,code)')].flatMap(
    (e) => (e.closest('[inert]') ? [] : [e.textContent!]),
  ),
);

/** The page has files and changes, in a column or behind a button. */
export const hasChanges = extract((s) =>
  [
    ...s.document.querySelectorAll<HTMLElement>(
      'button[title^="Files and changes"],[aria-label=Workspace] [role=tab]',
    ),
  ].some((e) => e.checkVisibility() && !e.closest('[inert]')),
);

/** What our last action led to (actions.ts), or null after any other. */
export const outcome = extract((s) => {
  const action = s.lastAction;
  return action !== null && typeof action === 'object' && 'Custom' in action
    ? ((s.window as unknown as { outcome?: Outcome }).outcome ?? null)
    : null;
});

/** The path in the address bar. */
export const path = extract((s) => s.window.location.pathname);

/** The page shows no text at all. */
export const blank = extract(
  (s) => (s.document.body?.innerText ?? '').trim() === '',
);

/** How many pixels the page is wider than its window. */
export const sideways = extract(
  (s) =>
    s.document.documentElement.scrollWidth -
    s.document.documentElement.clientWidth,
);

/** The custom action that just ran, and its first argument. */
export const justDid = extract((s) => {
  const action = s.lastAction;
  return action !== null && typeof action === 'object' && 'Custom' in action
    ? {
        name: action.Custom.name,
        on: (action.Custom.args[0] as string | undefined) ?? '',
      }
    : null;
});

/** What the page logged as an error since the last action. */
export const consoleErrors = extract((s) =>
  s.console
    .filter((entry) => entry.level === 'error')
    .map((entry) =>
      entry.args
        .map((a) => (typeof a === 'string' ? a : JSON.stringify(a)))
        .join(' '),
    ),
);

/** Exceptions nothing caught since the last action, with their stacks. */
export const uncaughtErrors = extract((s) =>
  s.errors.uncaughtExceptions.map(
    ({ text, remote_object: thrown }) =>
      // Solid throws some of its own as plain text.
      `${text} ${thrown?.description ?? (thrown?.value as string | undefined) ?? ''}`,
  ),
);

/** A real model answers, which takes longer (inside.ts sets the cookie). */
export const realModel = extract((s) =>
  s.document.cookie.includes('real-model'),
);

export const clock = extract(() => Date.now());
