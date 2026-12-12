import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { TextField, type Check } from './TextField';

function check(value: string): Check {
  return value.length < 5 ? { error: 'Too short' } : { ok: true };
}

test('the label names the field, and an error waits until you leave it', async () => {
  const [value, setValue] = createSignal('');
  mount(() => (
    <>
      <TextField
        label="API key"
        hint="From the dashboard"
        value={value()}
        onInput={setValue}
        check={check}
      />
      <button type="button">Next</button>
    </>
  ));
  const field = page.getByRole('textbox', { name: 'API key' });
  await userEvent.type(field, 'abc');
  expect(value()).toBe('abc');
  await expect.element(page.getByText('Too short')).not.toBeInTheDocument();
  await expect.element(page.getByText('From the dashboard')).toBeVisible();
  await userEvent.click(page.getByRole('button', { name: 'Next' }));
  await expect.element(page.getByText('Too short')).toBeVisible();
  await expect.element(field).toHaveAttribute('aria-invalid', 'true');
});

test('a value that passes clears the error', async () => {
  const [value, setValue] = createSignal('abc');
  mount(() => (
    <TextField
      label="API key"
      value={value()}
      onInput={setValue}
      check={check}
      touched
    />
  ));
  await expect.element(page.getByText('Too short')).toBeVisible();
  await userEvent.fill(
    page.getByRole('textbox', { name: 'API key' }),
    'abcdefg',
  );
  await expect.element(page.getByText('Too short')).not.toBeInTheDocument();
});
