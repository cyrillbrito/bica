import { Textarea } from '@/components/base/textarea/textarea';
import { Force } from '../../reference/Force';

const LONG =
  'Grows with its text.\nA second line.\nA third.\nAnd a fourth, so it is taller than at rest.';

export function States() {
  return (
    <div className="grid w-[min(37.5rem,calc(100vw-3rem))] grid-cols-2 max-sm:grid-cols-1 gap-3">
      <Textarea aria-label="Rest" placeholder="Describe the change" />
      <Force state="hover" target="[role=presentation]">
        <Textarea aria-label="Hover" placeholder="Describe the change" />
      </Force>
      <Force state="focus">
        <Textarea aria-label="Focus" placeholder="Describe the change" />
      </Force>
      <Textarea aria-label="Filled" defaultValue="Fix the toast stack" />
      <Textarea
        aria-label="Disabled"
        placeholder="Describe the change"
        isDisabled
      />
      <Textarea
        aria-label="Disabled filled"
        defaultValue="Read only for now"
        isDisabled
      />
      <Textarea
        aria-label="Invalid"
        isInvalid
        placeholder="Describe the change"
      />
      <Textarea
        aria-label="Invalid filled"
        isInvalid
        defaultValue="Too short"
      />
      <Textarea
        aria-label="Read only"
        isReadOnly
        defaultValue="Merged into main."
      />
      <Textarea aria-label="Grows" autoResize defaultValue={LONG} />
    </div>
  );
}

export function Sizes() {
  return (
    <div className="flex w-80 flex-col gap-3">
      {(['medium', 'small'] as const).map((size) => (
        <Textarea
          size={size}
          aria-label={size}
          placeholder="Describe the change"
        />
      ))}
    </div>
  );
}
