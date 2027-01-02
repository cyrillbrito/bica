// The promises Bica makes, checked after every action. Each export is a rule,
// and needs a planted bug of the same name in bugs.ts. AGENTS.md shows how to
// add one.
import { always, eventually, now } from '@antithesishq/bombadil';

import { promptShows, runSeconds } from './actions.ts';
import { unknown } from './known.ts';
import {
  blank,
  consoleErrors,
  justSent,
  prompts,
  sideways,
  uncaughtErrors,
  working,
} from './page.ts';

export const sentPromptShows = always(() => {
  const text = justSent.current;
  return now(() => text !== null).implies(
    eventually(() => promptShows(text!)).within(8, 'seconds'),
  );
});

export const sentPromptShowsOnce = always(() => {
  const tokens = prompts.current.flatMap(
    (p) => p.match(/token-\d+-end/g) ?? [],
  );
  return new Set(tokens).size === tokens.length;
});

export const workEnds = always(() => {
  const text = justSent.current;
  return now(() => text !== null).implies(
    eventually(() => promptShows(text!) && !working.current).within(
      runSeconds(),
      'seconds',
    ),
  );
});

export const neverScrollsSideways = always(() => sideways.current <= 0);

export const neverStaysBlank = always(
  now(() => blank.current).implies(
    eventually(() => !blank.current).within(5, 'seconds'),
  ),
);

// Bombadil's own two error rules, minus what known.ts lists.
export const noConsoleErrors = always(
  () => unknown(consoleErrors.current).length === 0,
);

export const noUncaughtErrors = always(
  () => unknown(uncaughtErrors.current).length === 0,
);

export { noHttpErrorCodes } from '@antithesishq/bombadil/browser/defaults/properties';
