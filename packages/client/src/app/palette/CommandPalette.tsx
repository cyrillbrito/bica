import { Dynamic } from '@solidjs/web';
import {
  For,
  Loading,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onSettled,
} from 'solid-js';

import { badgeClass } from '@bica/ui/badge/Badge';
import { Button } from '@bica/ui/button/Button';
import { Kbd } from '@bica/ui/kbd/Kbd';
import { ChevronIcon, SearchIcon } from '@bica/ui/icons/icons';
import { useCommands } from './pages';
import { keyLabel, matches, search, type Command, type Page } from './commands';
import { createActiveOption } from '@bica/ui/option/listKeys';
import { NoMatches, OptionGroup, optionClass } from '@bica/ui/option/Option';
import { track } from '../../telemetry/telemetry';

let dialog: HTMLDialogElement | undefined;
let input: HTMLInputElement | undefined;
const [stack, setStack] = createSignal<Page[]>([], { name: 'paletteStack' });
const [query, setQuery] = createSignal('', { name: 'paletteQuery' });

// Rows for the user's own sessions, workspaces, bots, and terminals go by
// their kind: their ids hold names and paths.
const ROW_KINDS: Record<string, string> = {
  s: 'session',
  w: 'workspace',
  t: 'new_session_in',
  term: 'terminal',
  theme: 'theme',
  bot: 'bot',
};

/** What `command_run` may say of a row: Bica's own action ids, else the kind of row. */
function commandName(id: string) {
  const kind = ROW_KINDS[id.split(':')[0]!];
  if (kind) return kind;
  return /^[abck]:[\w-]+$/.test(id) || id === 'rename' ? id : 'other';
}

/** Opens the palette at its root page. */
export function openPalette() {
  if (!dialog?.open) track('palette_open');
  setStack([]);
  setQuery('');
  if (input) input.value = '';
  if (!dialog?.open) dialog?.showModal();
  input?.focus();
}

function closePalette() {
  dialog?.close();
}

/**
 * ⌘K: one search over sessions, workspaces, and actions, whose rows can open
 * a second page for a pick that needs one. BoardUI's command palette: a white
 * card on a hairline with a deep shadow, the search on top, and the keys
 * that drive it in a footer. A full screen on the phone.
 */
export default function CommandPalette() {
  const { root, actions, shortcutsPage } = useCommands();
  const page = () => stack().at(-1) ?? root;

  const results = createMemo(() => search(page(), query()), {
    name: 'paletteResults',
    lazy: true,
  });

  const choose = (c: Command | undefined) => {
    if (!c) return;
    if (c.page || c.run) track('command_run', { command: commandName(c.id) });
    if (c.page) {
      setStack((s) => [...s, c.page!()]);
      setQuery('');
      if (input) input.value = '';
      return;
    }
    if (!c.run) return;
    closePalette();
    c.run();
  };

  const back = () => {
    setStack((s) => s.slice(0, -1));
    setQuery('');
    if (input) input.value = '';
  };

  onSettled(() => {
    // Capture: runs before the composer or a terminal handles the key.
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (matches(e, { code: 'KeyK', mod: true })) {
        e.preventDefault();
        e.stopPropagation();
        track('shortcut_use', { shortcut: 'k:palette' });
        if (dialog?.open) closePalette();
        else openPalette();
        return;
      }
      if (matches(e, { code: 'Slash', mod: true })) {
        e.preventDefault();
        e.stopPropagation();
        track('shortcut_use', { shortcut: 'a:shortcuts' });
        openPalette();
        setStack([shortcutsPage()]);
        return;
      }
      const c = actions().find((c) => c.keys && matches(e, c.keys) && c.run);
      if (!c) return;
      e.preventDefault();
      e.stopPropagation();
      track('shortcut_use', { shortcut: commandName(c.id) });
      if (dialog?.open) closePalette();
      c.run!();
    };
    addEventListener('keydown', onKey, true);
    return () => removeEventListener('keydown', onKey, true);
  });

  const nav = createActiveOption({
    id: 'palette',
    count: () => results().length,
    choose: (i) => choose(results()[i]),
  });
  // Every new page, and every opening, starts at the top.
  createEffect(stack, () => {
    nav.reset();
  });

  const onInputKey = (e: KeyboardEvent) => {
    if (e.key === 'Backspace' && !input?.value && stack().length) {
      e.preventDefault();
      back();
    } else nav.onKeyDown(e);
  };

  return (
    <dialog
      ref={(el) => (dialog = el)}
      class={[
        'm-auto mt-[12dvh] flex max-h-[min(34rem,76dvh)] w-[min(40rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-sheet border border-line bg-surface text-fg shadow-sheet backdrop:bg-backdrop not-open:hidden',
        // Phone: the whole screen, so the list gets all the room the keyboard leaves.
        'max-md:m-0 max-md:h-dvh max-md:max-h-none max-md:w-full max-md:max-w-none max-md:rounded-none max-md:border-0 max-md:pt-[env(safe-area-inset-top)]',
      ]}
      aria-label="Command palette"
      onClick={(e) => e.target === e.currentTarget && closePalette()}
      onCancel={(e) => {
        // Esc steps back out of a second page before it closes.
        if (!stack().length) return;
        e.preventDefault();
        back();
      }}
    >
      <Loading fallback={<div class="h-12" />}>
        <div class="flex h-12 shrink-0 items-center gap-2 border-b border-line pr-2 pl-3.5 touch:h-14">
          <span class="text-muted">
            <SearchIcon />
          </span>
          <Show when={page().title}>
            <button
              class={[
                badgeClass({ variant: 'caption', color: 'neutral' }),
                'shrink-0 transition-colors hover:text-fg',
              ].join(' ')}
              title="Back"
              onClick={() => {
                back();
                input?.focus();
              }}
            >
              {page().title}
            </button>
          </Show>
          <input
            ref={(el) => (input = el)}
            class="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted touch:text-read"
            placeholder={page().placeholder}
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={nav.activeId()}
            autocomplete="off"
            spellcheck="false"
            onInput={(e) => {
              setQuery(e.currentTarget.value);
              nav.move(0);
            }}
            onKeyDown={onInputKey}
          />
          <Button
            variant="ghost"
            size="xs"
            class="md:hidden"
            onClick={closePalette}
          >
            Cancel
          </Button>
        </div>
        <ul
          id="palette-list"
          role="listbox"
          aria-label={page().title ?? 'Commands'}
          class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5"
        >
          <For
            each={results()}
            keyed={(c) => c.id}
            fallback={
              <li>
                <NoMatches>
                  {page().raw ? page().placeholder : undefined}
                </NoMatches>
              </li>
            }
          >
            {(c, i) => (
              <>
                <Show
                  when={
                    c().group &&
                    (i() === 0 || results()[i() - 1]?.group !== c().group)
                  }
                >
                  <li role="presentation">
                    <OptionGroup>{c().group}</OptionGroup>
                  </li>
                </Show>
                <li
                  id={nav.optionId(i())}
                  role="option"
                  aria-selected={i() === nav.active() ? 'true' : 'false'}
                  data-active={i() === nav.active() ? '' : undefined}
                  class={optionClass}
                  onPointerMove={() => nav.hover(i())}
                  onClick={() => choose(c())}
                >
                  <span class="grid w-4 shrink-0 place-items-center text-muted">
                    <Show when={c().icon}>
                      {(icon) => <Dynamic component={icon()} />}
                    </Show>
                  </span>
                  <span class="flex min-w-0 flex-1 items-baseline gap-2">
                    <span class="truncate" dir="auto">
                      {c().label}
                    </span>
                    <Show when={c().hint}>
                      <span class="min-w-0 flex-1 truncate text-meta text-muted">
                        {c().hint}
                      </span>
                    </Show>
                  </span>
                  <Show
                    when={c().keys}
                    fallback={
                      <Show
                        when={c().page}
                        fallback={
                          <Show when={c().meta}>
                            <span class="shrink-0 text-meta text-muted tabular-nums">
                              {c().meta}
                            </span>
                          </Show>
                        }
                      >
                        <span class="text-muted">
                          <ChevronIcon />
                        </span>
                      </Show>
                    }
                  >
                    {(keys) => (
                      <Kbd subtle class="shrink-0 tracking-wider">
                        {keyLabel(keys())}
                      </Kbd>
                    )}
                  </Show>
                </li>
              </>
            )}
          </For>
        </ul>
        {/* The keys that drive it; touch screens have none. */}
        <div class="flex h-9 shrink-0 items-center gap-4 border-t border-line px-3.5 text-meta text-muted touch:hidden">
          <span class="flex items-center gap-1.5">
            <span class="flex gap-0.5">
              <Kbd subtle>↑</Kbd>
              <Kbd subtle>↓</Kbd>
            </span>
            Move
          </span>
          <span class="flex items-center gap-1.5">
            <Kbd subtle>↵</Kbd>
            Open
          </span>
          <span class="flex items-center gap-1.5">
            <Kbd subtle>esc</Kbd>
            {stack().length ? 'Back' : 'Close'}
          </span>
        </div>
      </Loading>
    </dialog>
  );
}
