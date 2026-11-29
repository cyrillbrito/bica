import { checkPattern } from '@ui-sdk/core/testing';
import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { SegmentedControl, SegmentedControlItem } from './SegmentedControl';

test('picks with the arrows and a click, and the thumb follows the pick', async () => {
  mount(() => {
    const [value, setValue] = createSignal<string | null>('light');
    return (
      <div class="flex flex-col items-start gap-2">
        <SegmentedControl
          aria-label="Theme"
          value={value()}
          onValueChange={setValue}
        >
          <SegmentedControlItem value="system">System</SegmentedControlItem>
          <SegmentedControlItem value="light">Light</SegmentedControlItem>
          <SegmentedControlItem value="dark" disabled>
            Dark
          </SegmentedControlItem>
        </SegmentedControl>
        <output>{value()}</output>
      </div>
    );
  });
  const group = page.getByRole('radiogroup', { name: 'Theme' });
  const light = page.getByRole('radio', { name: 'Light' });
  await expect.element(light).toBeChecked();
  const thumb = group
    .element()
    .querySelector('[data-slot="segmented-control-indicator"]')!;
  const at = () => Math.round(thumb.getBoundingClientRect().left);
  await expect
    .poll(at)
    .toBe(Math.round(light.element().getBoundingClientRect().left));
  await userEvent.tab();
  // Dark is disabled, so the arrow wraps past it to System.
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(page.getByText('system')).toBeInTheDocument();
  const system = page.getByRole('radio', { name: 'System' });
  await expect
    .poll(at)
    .toBe(Math.round(system.element().getBoundingClientRect().left));
  await light.click();
  await expect.element(page.getByText('light')).toBeInTheDocument();
  // BoardUI sets the picked label in medium and the rest in regular.
  expect(getComputedStyle(light.element()).fontWeight).toBe('500');
  expect(getComputedStyle(system.element()).fontWeight).toBe('400');
  // Last, since it presses keys and moves focus itself.
  await checkPattern(group.element(), 'radio-group');
});
