import { createEffect } from 'solid-js';

import type { Accounts } from '@bica/shared/protocol';
import { addAccount, answer, signIn } from './models';

/**
 * Whether this browser is on the dev machine, as far as its address tells. A
 * sign-in page sends you back to localhost, the only address providers
 * accept, so elsewhere it gives a code to bring over instead.
 */
export function onDevMachine() {
  return ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
}

/**
 * Starts sign-ins and walks the first steps for you: the sign-in page opens
 * in the click that asked for it, so it takes one click instead of two. The
 * page arrives a moment later, still inside the browser's allowance for a
 * popup; if it's blocked, the panel's button stays.
 */
export function useSignInFlow(
  data: () => Accounts | undefined,
  attempt: (action: Promise<unknown>) => void,
) {
  let clicked = 0;
  let picked: string | undefined;
  let seen: string | undefined;

  // Plan sign-ins first ask how: a browser login calls back to localhost,
  // which only loads on the dev machine, so elsewhere take the other way
  // (a code to copy or type) without asking.
  createEffect(
    () => data()?.signIn?.prompt,
    (prompt) => {
      if (prompt?.type !== 'select' || Date.now() - clicked > 5000) return;
      if (prompt.id === picked) return;
      const ids = prompt.options.map((o) => o.id);
      if (!ids.includes('browser') || ids.length !== 2) return;
      picked = prompt.id;
      attempt(
        answer(
          prompt.id,
          onDevMachine() ? 'browser' : ids.find((id) => id !== 'browser')!,
        ),
      );
    },
  );
  createEffect(
    () => data()?.signIn,
    (run) => {
      // Once per page: this runs on every update, and the answer that ends
      // a sign-in counts as a click too.
      const page = run?.url && `${run.id} ${run.url}`;
      if (!page || page === seen) return;
      seen = page;
      if (Date.now() - clicked < 5000) {
        clicked = 0;
        window.open(run.url!, '_blank', 'noopener');
      }
    },
  );

  return {
    /** Signs in to `id`; `another` adds a second account of its plan. */
    start(id: string, type: 'oauth' | 'api_key', another = false) {
      clicked = Date.now();
      attempt(another ? addAccount(id) : signIn(id, type));
    },
    /** An answer in the panel can lead to the page, so it counts as a click. */
    answered() {
      clicked = Date.now();
    },
  };
}
