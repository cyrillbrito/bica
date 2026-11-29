import { For } from 'solid-js';

import { Force } from '../../playground/Force';
import {
  FileCopyIcon,
  DownloadIcon,
  MoreIcon,
  AddIcon,
  Settings3Icon,
} from '@bica/ui/icons/icons';
import { Button, IconButton, type ButtonVariant } from '@bica/ui/button/Button';

// BoardUI's four variants; `ghost` is ours alone, in its own story.
const variants: ButtonVariant[] = ['primary', 'secondary', 'soft', 'danger'];

// Never settles, so a story can show the pending state.
function forever() {
  return new Promise<void>(() => {});
}

export function States() {
  return (
    <div class="grid grid-cols-4 items-center gap-3">
      <For each={variants}>
        {(variant) => (
          <>
            <Button variant={variant} icon={AddIcon}>
              Rest
            </Button>
            <Force state="hover">
              <Button variant={variant} icon={AddIcon}>
                Hover
              </Button>
            </Force>
            <Force state="hover active">
              <Button variant={variant} icon={AddIcon}>
                Pressed
              </Button>
            </Force>
            <Button variant={variant} icon={AddIcon} disabled>
              Disabled
            </Button>
          </>
        )}
      </For>
      <Force state="focus">
        <Button icon={AddIcon}>Focus</Button>
      </Force>
    </div>
  );
}

export function Sizes() {
  return (
    <div class="flex flex-col items-center gap-3">
      <For each={['medium', 'small', 'xs'] as const}>
        {(size) => (
          <div class="flex items-center gap-2">
            <Button size={size} icon={DownloadIcon}>
              Export
            </Button>
            <Button size={size} variant="secondary">
              Cancel
            </Button>
            <Button size={size} variant="secondary" trailingIcon={MoreIcon}>
              More
            </Button>
            <Button
              size={size}
              variant="secondary"
              square
              icon={Settings3Icon}
              aria-label="Settings"
            />
          </div>
        )}
      </For>
    </div>
  );
}

export function IconButtons() {
  return (
    <div class="grid grid-cols-4 items-center gap-3">
      <For each={['medium', 'small'] as const}>
        {(size) => (
          <>
            <IconButton size={size} icon={FileCopyIcon} aria-label="Copy" />
            <Force state="hover">
              <IconButton size={size} icon={FileCopyIcon} aria-label="Copy" />
            </Force>
            <Force state="hover active">
              <IconButton size={size} icon={FileCopyIcon} aria-label="Copy" />
            </Force>
            <IconButton
              size={size}
              icon={FileCopyIcon}
              aria-label="Copy"
              disabled
            />
          </>
        )}
      </For>
    </div>
  );
}

/** Ours alone: the transparent button for toolbars and rows. */
export function Ghost() {
  return (
    <div class="flex items-center gap-3">
      <Button variant="ghost" icon={AddIcon}>
        Rest
      </Button>
      <Force state="hover">
        <Button variant="ghost" icon={AddIcon}>
          Hover
        </Button>
      </Force>
      <Force state="hover active">
        <Button variant="ghost" icon={AddIcon}>
          Pressed
        </Button>
      </Force>
      <Button variant="ghost" icon={AddIcon} disabled>
        Disabled
      </Button>
    </div>
  );
}

// Ours alone, since BoardUI's button has no busy state. Pressed once on
// mount, with an action that never ends.
export function Pending() {
  return (
    <div class="flex items-center gap-2">
      <Button
        icon={DownloadIcon}
        onClick={forever}
        ref={(el) => queueMicrotask(() => el.click())}
      >
        Export
      </Button>
      <Button
        variant="secondary"
        onClick={forever}
        ref={(el) => queueMicrotask(() => el.click())}
      >
        Save changes
      </Button>
      <IconButton
        icon={FileCopyIcon}
        aria-label="Copy"
        onClick={forever}
        ref={(el) => queueMicrotask(() => el.click())}
      />
    </div>
  );
}
