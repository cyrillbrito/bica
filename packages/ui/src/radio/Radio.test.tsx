import { checkPattern } from '@ui-sdk/core/testing';
import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Radio, RadioGroup } from './Radio';

test('one tab stop, arrows check the next radio and skip a disabled one', async () => {
  mount(() => {
    const [value, setValue] = createSignal<string | null>('default');
    return (
      <div class="flex flex-col gap-2">
        <RadioGroup aria-label="Model" value={value()} onValueChange={setValue}>
          <Radio value="default">Default</Radio>
          <Radio value="off" disabled>
            Off
          </Radio>
          <Radio value="fast">Fast</Radio>
        </RadioGroup>
        <output>{value()}</output>
      </div>
    );
  });
  const group = page.getByRole('radiogroup', { name: 'Model' });
  await userEvent.tab();
  await expect
    .element(page.getByRole('radio', { name: 'Default' }))
    .toHaveFocus();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(page.getByRole('radio', { name: 'Fast' })).toBeChecked();
  await expect.element(page.getByText('fast')).toBeInTheDocument();
  await page.getByText('Default').click();
  await expect.element(page.getByText('default')).toBeInTheDocument();
  // Last, since it presses keys and moves focus itself.
  await checkPattern(group.element(), 'radio-group');
});
