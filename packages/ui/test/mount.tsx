import { render, type JSX } from '@solidjs/web';
import { afterEach } from 'vitest';

import '@fontsource-variable/inter';
import './test.css';

// Draws JSX on the page for a test, centred as the lab draws a story, and
// clears it after the test.
let dispose: (() => void) | undefined;

export function mount(view: () => JSX.Element) {
  const root = document.createElement('div');
  document.body.append(root);
  const stop = render(
    () => (
      <div class="grid min-h-dvh place-items-center p-6 font-ui text-ui">
        {view()}
      </div>
    ),
    root,
  );
  dispose = () => {
    stop();
    root.remove();
  };
}

afterEach(() => {
  dispose?.();
  dispose = undefined;
  delete document.documentElement.dataset.theme;
});
