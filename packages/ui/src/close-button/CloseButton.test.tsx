import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { CloseButton } from './CloseButton';

test('named by its label, pressed with the keyboard', async () => {
  let closed = 0;
  mount(() => (
    <CloseButton
      aria-label="Dismiss"
      onClick={() => {
        closed++;
      }}
    />
  ));
  const button = page.getByRole('button', { name: 'Dismiss' });
  await expect.element(button).toHaveAttribute('type', 'button');
  await userEvent.tab();
  await userEvent.keyboard('{Enter}');
  expect(closed).toBe(1);
});
