import { RiMailLine, RiSearchLine } from '@remixicon/react';
import { Input } from '@/components/base/input/input';
import { Force } from '../../reference/Force';

export function States() {
  return (
    <div className="grid w-[min(37.5rem,calc(100vw-3rem))] grid-cols-2 max-sm:grid-cols-1 gap-3">
      <Input aria-label="Rest" placeholder="Session name" />
      <Force state="hover" target="[role=presentation]">
        <Input aria-label="Hover" placeholder="Session name" />
      </Force>
      <Force state="focus">
        <Input aria-label="Focus" placeholder="Session name" />
      </Force>
      <Input aria-label="Filled" defaultValue="Fix the toast stack" />
      <Input aria-label="Disabled" placeholder="Session name" isDisabled />
      <Input aria-label="Disabled filled" defaultValue="main" isDisabled />
      <Input aria-label="Invalid" isInvalid placeholder="Email" />
      <Input
        aria-label="Invalid filled"
        isInvalid
        defaultValue="not an email"
      />
      <Input aria-label="Read only" isReadOnly defaultValue="feature/ui-kit" />
      <Input
        aria-label="Search"
        leadingIcon={RiSearchLine}
        placeholder="Search sessions"
      />
      <Input
        aria-label="Email"
        trailingIcon={RiMailLine}
        placeholder="you@example.com"
      />
      <Input
        aria-label="Disabled with icon"
        leadingIcon={RiSearchLine}
        placeholder="Search sessions"
        isDisabled
      />
      <Input
        aria-label="Invalid with icon"
        isInvalid
        leadingIcon={RiMailLine}
        defaultValue="ada@"
      />
    </div>
  );
}

export function Sizes() {
  return (
    <div className="flex w-72 flex-col gap-3">
      {(['medium', 'small'] as const).map((size) => (
        <>
          <Input
            size={size}
            aria-label={size}
            leadingIcon={RiMailLine}
            placeholder="you@example.com"
          />
          <Input
            size={size}
            aria-label={`${size} filled`}
            defaultValue="ada@example.com"
          />
        </>
      ))}
    </div>
  );
}
