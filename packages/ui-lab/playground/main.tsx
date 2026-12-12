import { render } from '@solidjs/web';
import { createSignal, For, Show } from 'solid-js';

import '@fontsource-variable/inter';
import { ChevronDownIcon } from '@bica/ui/icons/icons';
import './lab.css';
import { stories } from './stories';

// The page to look at stories while building a component: the list on the
// left, the chosen story in light and dark, at desktop or phone size. The URL
// hash holds the story, so a reload or a shared link opens the same one.
const THEMES = ['light', 'dark'] as const;
const SIZES = {
  desktop: 'w-full',
  phone: 'w-[390px] h-[844px] shrink-0',
} as const;
type Size = keyof typeof SIZES;

const components = [...new Set(stories.map((entry) => entry.component))];
function componentOf(slug: string) {
  return stories.find((entry) => entry.slug === slug)?.component;
}

function Playground() {
  const fromHash = () => location.hash.slice(1) || stories[0]?.slug || '';
  const [slug, setSlug] = createSignal(fromHash());
  const [size, setSize] = createSignal<Size>('desktop');
  // BoardUI's real component under ours, from reference/, to compare by eye;
  // `bun run compare` measures the same pair.
  const [boardui, setBoardui] = createSignal(false);
  // Groups start closed except the one holding the story on screen, so the
  // list stays short as components pile up.
  const [open, setOpen] = createSignal(
    new Set([componentOf(fromHash())].filter((name) => name !== undefined)),
  );
  const toggle = (component: string, force?: boolean) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (force ?? !next.has(component)) next.add(component);
      else next.delete(component);
      return next;
    });
  window.addEventListener('hashchange', () => {
    setSlug(fromHash());
    const component = componentOf(fromHash());
    if (component) toggle(component, true);
  });

  return (
    <div class="flex h-dvh font-ui text-ui">
      <nav class="w-52 shrink-0 overflow-y-auto border-r border-line bg-panel p-3">
        <For each={components}>
          {(component) => (
            <section class="mb-1">
              <h2>
                <button
                  type="button"
                  aria-expanded={open().has(component) ? 'true' : 'false'}
                  class="flex w-full items-center gap-1 rounded-md px-2 py-1 text-meta font-medium text-muted hover:bg-hover hover:text-fg"
                  onClick={() => void toggle(component)}
                >
                  <span
                    class={[
                      'flex shrink-0 transition-transform',
                      { '-rotate-90': !open().has(component) },
                    ]}
                  >
                    <ChevronDownIcon class="size-3.5" />
                  </span>
                  {component}
                </button>
              </h2>
              <Show when={open().has(component)}>
                <div class="mb-2 pl-3">
                  <For
                    each={stories.filter(
                      (entry) => entry.component === component,
                    )}
                  >
                    {(entry) => (
                      <a
                        href={`#${entry.slug}`}
                        class={[
                          'block rounded-md px-2 py-1 text-fg hover:bg-hover',
                          { 'bg-active': slug() === entry.slug },
                        ]}
                      >
                        {entry.name}
                      </a>
                    )}
                  </For>
                </div>
              </Show>
            </section>
          )}
        </For>
      </nav>
      <main class="flex min-w-0 flex-1 flex-col">
        <header class="flex items-center gap-1 border-b border-line px-4 py-2">
          <For each={Object.keys(SIZES) as Size[]}>
            {(option) => (
              <button
                type="button"
                class={[
                  'rounded-md px-2 py-1 capitalize text-muted hover:bg-hover',
                  { 'bg-active text-fg': size() === option },
                ]}
                onClick={() => setSize(option)}
              >
                {option}
              </button>
            )}
          </For>
          <button
            type="button"
            aria-pressed={boardui() ? 'true' : 'false'}
            class={[
              'ml-3 rounded-md px-2 py-1 text-muted hover:bg-hover',
              { 'bg-active text-fg': boardui() },
            ]}
            onClick={() => setBoardui((on) => !on)}
          >
            BoardUI
          </button>
          <a
            class="ml-auto text-meta text-muted hover:text-fg"
            href={`frame.html#${slug()}`}
            target="_blank"
          >
            Open alone
          </a>
        </header>
        <div class="flex min-h-0 flex-1 gap-px overflow-auto bg-line">
          <For each={THEMES}>
            {(theme) => (
              <div class="flex min-w-0 flex-1 flex-col items-center gap-px bg-line">
                {/* Only the hash changes between stories, so the frame
                    stays loaded and swaps the story in place. */}
                <div class="relative flex w-full flex-1 justify-center bg-panel">
                  <Show when={boardui()}>
                    <span class="absolute top-2 left-3 text-meta text-muted">
                      Ours
                    </span>
                  </Show>
                  <iframe
                    title={`${slug()} in ${theme}`}
                    src={`frame.html?theme=${theme}#${slug()}`}
                    class={['border-0', SIZES[size()]]}
                  />
                </div>
                <Show when={boardui()}>
                  <div class="relative flex w-full flex-1 justify-center bg-panel">
                    <span class="absolute top-2 left-3 text-meta text-muted">
                      BoardUI
                    </span>
                    <iframe
                      title={`BoardUI's ${slug()} in ${theme}`}
                      src={`reference/?theme=${theme}#${slug()}`}
                      class={['border-0', SIZES[size()]]}
                    />
                  </div>
                </Show>
              </div>
            )}
          </For>
        </div>
      </main>
    </div>
  );
}

render(() => <Playground />, document.getElementById('app')!);
