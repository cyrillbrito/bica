import { For } from 'solid-js';

import { Divider, type DividerVariant } from '@bica/ui/divider/Divider';

const variants: DividerVariant[] = ['single', 'double', 'fill'];

export function States() {
  return (
    <div class="flex w-80 flex-col gap-6">
      <For each={variants}>
        {(variant) => (
          <>
            <Divider variant={variant} />
            <Divider variant={variant}>Or</Divider>
            <Divider variant={variant} align="start">
              Earlier this week
            </Divider>
            <Divider variant={variant} align="end">
              3 archived
            </Divider>
          </>
        )}
      </For>
    </div>
  );
}
