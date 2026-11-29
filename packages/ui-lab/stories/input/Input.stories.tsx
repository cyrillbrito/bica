import { For } from 'solid-js';

import { Force } from '../../playground/Force';
import { MailIcon, SearchIcon } from '@bica/ui/icons/icons';
import { Input } from '@bica/ui/input/Input';

export function States() {
  return (
    <div class="grid w-[min(37.5rem,calc(100vw-3rem))] grid-cols-2 max-sm:grid-cols-1 gap-3">
      <Input aria-label="Rest" placeholder="Session name" />
      <Force state="hover">
        <Input aria-label="Hover" placeholder="Session name" />
      </Force>
      <Force state="focus">
        <Input aria-label="Focus" placeholder="Session name" />
      </Force>
      <Input aria-label="Filled" defaultValue="Fix the toast stack" />
      <Input aria-label="Disabled" placeholder="Session name" disabled />
      <Input aria-label="Disabled filled" defaultValue="main" disabled />
      <Input aria-label="Invalid" aria-invalid="true" placeholder="Email" />
      <Input
        aria-label="Invalid filled"
        aria-invalid="true"
        defaultValue="not an email"
      />
      <Input aria-label="Read only" readonly defaultValue="feature/ui-kit" />
      <Input
        aria-label="Search"
        leadingIcon={SearchIcon}
        placeholder="Search sessions"
      />
      <Input
        aria-label="Email"
        trailingIcon={MailIcon}
        placeholder="you@example.com"
      />
      <Input
        aria-label="Disabled with icon"
        leadingIcon={SearchIcon}
        placeholder="Search sessions"
        disabled
      />
      <Input
        aria-label="Invalid with icon"
        aria-invalid="true"
        leadingIcon={MailIcon}
        defaultValue="ada@"
      />
    </div>
  );
}

export function Sizes() {
  return (
    <div class="flex w-72 flex-col gap-3">
      <For each={['medium', 'small'] as const}>
        {(size) => (
          <>
            <Input
              size={size}
              aria-label={size}
              leadingIcon={MailIcon}
              placeholder="you@example.com"
            />
            <Input
              size={size}
              aria-label={`${size} filled`}
              defaultValue="ada@example.com"
            />
          </>
        )}
      </For>
    </div>
  );
}

// Ours only: BoardUI's input has no clear button.
export function Clearable() {
  return (
    <div class="flex w-72 flex-col gap-3">
      <For each={['medium', 'small'] as const}>
        {(size) => (
          <Input
            size={size}
            aria-label="Search"
            leadingIcon={SearchIcon}
            placeholder="Search sessions"
            clearable
            clearLabel="Clear search"
            defaultValue="toast"
          />
        )}
      </For>
    </div>
  );
}
