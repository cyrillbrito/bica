import { Kbd } from '@/components/base/kbd/kbd';

export function Keys() {
  return (
    <div className="flex items-center gap-4 text-body-regular text-text-secondary">
      <span className="flex items-center gap-1">
        <Kbd>⌘</Kbd>
        <Kbd>K</Kbd>
      </span>
      <span className="flex items-center gap-2">
        Search <Kbd>/</Kbd>
      </span>
      <Kbd>Esc</Kbd>
    </div>
  );
}
