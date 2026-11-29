import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Kbd } from './Kbd';

test('is a kbd element holding its key', async () => {
  mount(() => <Kbd>Esc</Kbd>);
  const key = page.getByText('Esc');
  await expect.element(key).toBeVisible();
  expect(key.element().tagName).toBe('KBD');
});
