import { render } from '@solidjs/web';
import { createSignal, Show } from 'solid-js';

import '@fontsource-variable/inter';
import './lab.css';
import { Stage } from './Stage';
import { stories } from './stories';

// One story in one theme, alone in its own page: frame.html?theme=dark#<story>.
// A frame per theme keeps each story's popups, which open on <body>, in its
// own color scheme, and gives the phone size a real 390px viewport. The story
// is in the hash, so the playground switches it without reloading the frame,
// which would flash blank while the page, styles, and fonts load again.
document.documentElement.dataset.theme =
  new URLSearchParams(location.search).get('theme') ?? 'light';

const [slug, setSlug] = createSignal(location.hash.slice(1));
window.addEventListener('hashchange', () => setSlug(location.hash.slice(1)));

render(
  () => (
    <Show
      when={stories.find((entry) => entry.slug === slug())}
      keyed
      fallback={<p class="p-6 text-muted">No such story</p>}
    >
      {(story) => <Stage story={story.render} />}
    </Show>
  ),
  document.getElementById('app')!,
);
