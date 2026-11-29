import { checkPattern } from '@ui-sdk/core/testing';
import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Checkbox, CheckboxGroup } from './Checkbox';

test('toggles with Space and its label, says mixed, and skips when disabled', async () => {
  mount(() => {
    const [checked, setChecked] = createSignal<boolean | 'indeterminate'>(
      'indeterminate',
    );
    return (
      <div class="flex flex-col gap-2">
        <Checkbox checked={checked()} onCheckedChange={setChecked}>
          Select all
        </Checkbox>
        <Checkbox disabled>Archived</Checkbox>
        <output>{String(checked())}</output>
      </div>
    );
  });
  const all = page.getByRole('checkbox', { name: 'Select all' });
  await expect.element(all).toHaveAttribute('aria-checked', 'mixed');
  await userEvent.tab();
  await userEvent.keyboard(' ');
  await expect.element(all).toHaveAttribute('aria-checked', 'true');
  await expect.element(page.getByText('true')).toBeInTheDocument();
  await page.getByText('Select all').click();
  await expect.element(all).toHaveAttribute('aria-checked', 'false');
  const archived = page.getByRole('checkbox', { name: 'Archived' });
  await expect.element(archived).toBeDisabled();
  await userEvent.tab();
  await expect.element(archived).not.toHaveFocus();
  // Last, since it presses keys and moves focus itself.
  await checkPattern(all.element(), 'checkbox');
});

test('a group gives the checked values', async () => {
  mount(() => {
    const [value, setValue] = createSignal<string[]>(['done']);
    return (
      <div class="flex flex-col gap-2">
        <CheckboxGroup
          aria-label="Notify me"
          value={value()}
          onValueChange={setValue}
        >
          <Checkbox value="done">Finished</Checkbox>
          <Checkbox value="failed">Failed</Checkbox>
        </CheckboxGroup>
        <output>{value().join(',')}</output>
      </div>
    );
  });
  await page.getByText('Failed').click();
  await expect.element(page.getByText('done,failed')).toBeInTheDocument();
});
