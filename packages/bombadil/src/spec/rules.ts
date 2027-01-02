// The promises Bica makes, checked after every action. Each export is a rule,
// and needs a planted bug of the same name in bugs.ts. AGENTS.md shows how to
// add one.
import { always, eventually, now } from '@antithesishq/bombadil';

import {
  justSent,
  leftUnanswered,
  promptShows,
  runSeconds,
} from './actions.ts';
import { unknown } from './known.ts';
import {
  blank,
  composer,
  consoleErrors,
  justDid,
  missingCalls,
  outcome,
  path,
  prompts,
  sideways,
  squeezed,
  uncaughtErrors,
  working,
} from './page.ts';

/** An action of ours led to what it should, in the time it may take. */
function wentWell(action: string) {
  const last = outcome.current;
  return last?.action !== action || last.wrong === '';
}

export const fileLinkOpens = always(() => wentWell('openFileLink'));

/** Within a second, whether it starts a run, joins one, or waits for one. */
export const sentPromptShows = always(() => wentWell('send'));

export const sentPromptShowsOnce = always(() => {
  const tokens = prompts.current.flatMap(
    (p) => p.match(/token-\d+-end/g) ?? [],
  );
  return new Set(tokens).size === tokens.length;
});

export const workEnds = always(() => {
  const text = justSent();
  return now(() => text !== null).implies(
    eventually(() => promptShows(text!) && !working.current).within(
      runSeconds(),
      'seconds',
    ),
  );
});

// Also for queued prompts, and when you left and came back.
export const promptGetsReply = always(
  now(() => leftUnanswered() !== null).implies(
    eventually(() => leftUnanswered() === null).within(5, 'seconds'),
  ),
);

export const composerTakesTyping = always(
  () => !composer.current?.locked && wentWell('typeDraft'),
);

export const sendWakesWithText = always(
  () =>
    !composer.current || composer.current.canSend === composer.current.filled,
);

export const scheduleWaitsForText = always(
  () => !composer.current?.canSchedule || composer.current.filled,
);

export const toolCallsShow = always(() => missingCalls.current.length === 0);

export const changesShowEveryFile = always(() => wentWell('compareChanges'));

// Columns take a moment to slide in and out.
export const resizingKeepsPageWhole = always(
  now(() => squeezed.current.length > 0).implies(
    eventually(() => squeezed.current.length === 0).within(2, 'seconds'),
  ),
);

export const noProviderOpensSetup = always(
  now(() => justDid.current?.name === 'startFresh').implies(
    eventually(() => path.current === '/setup').within(5, 'seconds'),
  ),
);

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
