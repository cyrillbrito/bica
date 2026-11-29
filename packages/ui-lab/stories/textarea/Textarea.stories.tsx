import { For } from 'solid-js';

import { Force } from '../../playground/Force';
import { Textarea } from '@bica/ui/textarea/Textarea';

const LONG =
  'Grows with its text.\nA second line.\nA third.\nAnd a fourth, so it is taller than at rest.';

export function States() {
  return (
    <div class="grid w-[min(37.5rem,calc(100vw-3rem))] grid-cols-2 max-sm:grid-cols-1 gap-3">
      <Textarea aria-label="Rest" placeholder="Describe the change" />
      <Force state="hover">
        <Textarea aria-label="Hover" placeholder="Describe the change" />
      </Force>
      <Force state="focus">
        <Textarea aria-label="Focus" placeholder="Describe the change" />
      </Force>
      <Textarea aria-label="Filled" defaultValue="Fix the toast stack" />
      <Textarea
        aria-label="Disabled"
        placeholder="Describe the change"
        disabled
      />
      <Textarea
        aria-label="Disabled filled"
        defaultValue="Read only for now"
        disabled
      />
      <Textarea
        aria-label="Invalid"
        aria-invalid="true"
        placeholder="Describe the change"
      />
      <Textarea
        aria-label="Invalid filled"
        aria-invalid="true"
        defaultValue="Too short"
      />
      <Textarea
        aria-label="Read only"
        readonly
        defaultValue="Merged into main."
      />
      <Textarea aria-label="Grows" autoResize defaultValue={LONG} />
    </div>
  );
}

export function Sizes() {
  return (
    <div class="flex w-80 flex-col gap-3">
      <For each={['medium', 'small'] as const}>
        {(size) => (
          <Textarea
            size={size}
            aria-label={size}
            placeholder="Describe the change"
          />
        )}
      </For>
    </div>
  );
}
