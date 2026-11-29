import { For } from 'solid-js';

import {
  ErrorWarningFillIcon,
  CheckboxCircleFillIcon,
} from '@bica/ui/icons/icons';
import { Badge, type BadgeColor } from '@bica/ui/badge/Badge';

const colors: BadgeColor[] = [
  'orange',
  'lime',
  'rose',
  'yellow',
  'cyan',
  'blue',
  'purple',
  'neutral',
  'gray',
  'soft',
];

export function States() {
  return (
    <div class="grid grid-cols-3 items-center justify-items-center gap-3">
      <For each={colors}>
        {(color) => (
          <>
            <Badge color={color}>Running</Badge>
            <Badge color={color} variant="subtle">
              $24.00
            </Badge>
            <Badge color={color} variant="caption">
              Owner
            </Badge>
          </>
        )}
      </For>
    </div>
  );
}

/** Ours only: an icon before the text. */
export function WithIcon() {
  return (
    <div class="flex gap-2">
      <Badge color="lime">
        <CheckboxCircleFillIcon />
        Merged
      </Badge>
      <Badge color="rose" variant="caption">
        <ErrorWarningFillIcon />
        Failed
      </Badge>
    </div>
  );
}
