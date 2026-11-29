import { Kbd } from '@bica/ui/kbd/Kbd';

export function Keys() {
  return (
    <div class="flex items-center gap-4 text-body-regular text-muted">
      <span class="flex items-center gap-1">
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </span>
      <span class="flex items-center gap-2">
        Search <Kbd>/</Kbd>
      </span>
      <Kbd>Esc</Kbd>
    </div>
  );
}
