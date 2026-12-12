import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import Confirm, { confirmAction } from './Confirm';

const QUESTION = {
  title: 'Delete schedule?',
  message: 'It won’t run again.',
  action: 'Delete',
};

test('answers true from its action, and false from Cancel or Escape', async () => {
  mount(() => <Confirm />);
  const yes = confirmAction(QUESTION);
  const dialog = page.getByRole('dialog', { name: 'Delete schedule?' });
  await expect.element(dialog).toBeVisible();
  // The action has focus, so Enter answers it.
  await expect
    .element(dialog.getByRole('button', { name: 'Delete' }))
    .toHaveFocus();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  expect(await yes).toBe(true);

  const cancelled = confirmAction(QUESTION);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  expect(await cancelled).toBe(false);

  const escaped = confirmAction(QUESTION);
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard('{Escape}');
  expect(await escaped).toBe(false);
});
