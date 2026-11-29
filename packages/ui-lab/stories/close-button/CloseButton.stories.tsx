import { For } from 'solid-js';

import { Force } from '../../playground/Force';
import { CloseButton } from '@bica/ui/close-button/CloseButton';

export function States() {
  return (
    <div class="grid grid-cols-4 items-center justify-items-center gap-4">
      <For each={['2xs', 'xs', 'sm', 'md'] as const}>
        {(size) => (
          <>
            <CloseButton size={size} aria-label="Close" />
            <Force state="hover">
              <CloseButton size={size} aria-label="Close" />
            </Force>
            <Force state="hover active">
              <CloseButton size={size} aria-label="Close" />
            </Force>
            <CloseButton size={size} aria-label="Close" disabled />
          </>
        )}
      </For>
      <Force state="focus">
        <CloseButton aria-label="Close" />
      </Force>
    </div>
  );
}
