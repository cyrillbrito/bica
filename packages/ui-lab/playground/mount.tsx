import { render } from '@solidjs/web';
import { afterEach } from 'vitest';

import '@fontsource-variable/inter';
import './lab.css';
import { Stage } from './Stage';
import type { Story } from './stories';

// Draws a story on the page for a test, as the playground's frames do, and
// clears it after the test.
let dispose: (() => void) | undefined;

export function mount(story: Story) {
  const root = document.createElement('div');
  document.body.append(root);
  const stop = render(() => <Stage story={story} />, root);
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
