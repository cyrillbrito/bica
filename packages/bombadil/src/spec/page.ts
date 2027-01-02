// What the rules and actions can see of the page. Bombadil reads every cell
// here after each action, inside the browser, so a function can't use anything
// from outside itself and must return plain data.
import { extract } from '@antithesishq/bombadil/browser';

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

/** The composer is there, empty, and nothing covers it. */
export const canPrompt = extract((s) => {
  const box = s.document.querySelector<HTMLTextAreaElement>(
    'textarea[name="prompt"]',
  );
  // Menus stay in the page while closed, so only visible ones count.
  const covered = [
    ...s.document.querySelectorAll('[role=dialog],dialog,:popover-open'),
  ].some((e) => e.checkVisibility());
  return (
    !!box &&
    !box.readOnly &&
    box.value === '' &&
    box.getBoundingClientRect().width > 0 &&
    !covered
  );
});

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

/** The prompt `sendPrompt` just sent, or null after any other action. */
export const justSent = extract((s) => {
  const action = s.lastAction;
  return action !== null &&
    typeof action === 'object' &&
    'Custom' in action &&
    action.Custom.name === 'sendPrompt'
    ? (action.Custom.args[0] as string)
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
    (e) => `${e.text} ${e.remote_object?.description ?? ''}`,
  ),
);

/** A real model answers, which takes longer (inside.ts sets the cookie). */
export const realModel = extract((s) =>
  s.document.cookie.includes('real-model'),
);

export const clock = extract(() => Date.now());
