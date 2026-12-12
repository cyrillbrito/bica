import { For, Show, createSignal } from 'solid-js';

import {
  MODE_LABELS,
  MODES,
  enabled,
  exitFixtures,
  mode,
  setMode,
  type Mode,
} from '../fixtures';

// Dev-only chrome for test data (docs/UI.md, Test data): a small pill in
// the bottom right corner, out of the way of the page. Shows only after
// `?data=` was in the URL in this tab.
const PART =
  'grid h-6 place-items-center rounded-full px-2 text-muted transition-colors hover:bg-hover hover:text-fg';

export default function DataToggle() {
  // Out of the way for a screenshot; the data stays until a reload.
  const [hidden, setHidden] = createSignal(false, { name: 'dataToggleHidden' });
  return (
    <Show when={enabled() && !hidden()}>
      <div
        class="fixed right-3 bottom-[max(--spacing(3),env(safe-area-inset-bottom))] z-50 flex items-center gap-0.5 rounded-full border border-line bg-surface p-0.5 text-caption-1-regular shadow-menu"
        role="group"
        aria-label="Test data"
      >
        <select
          class="h-6 rounded-full bg-transparent pr-1 pl-2 text-fg outline-none hover:bg-hover"
          title="Test data"
          aria-label="Test data"
          onChange={(e) =>
            setMode((e.currentTarget.value || undefined) as Mode | undefined)
          }
        >
          <option value="" selected={!mode()}>
            Live
          </option>
          <For each={MODES}>
            {(m) => (
              <option value={m} selected={mode() === m}>
                {MODE_LABELS[m]}
              </option>
            )}
          </For>
        </select>
        <button
          class={PART}
          title="Hide this until a reload, keeping the data"
          aria-label="Hide"
          onClick={() => setHidden(true)}
        >
          –
        </button>
        <button
          class={PART}
          title="Back to live data and hide this"
          aria-label="Turn off test data"
          onClick={exitFixtures}
        >
          ×
        </button>
      </div>
    </Show>
  );
}
