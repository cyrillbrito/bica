import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Divider } from './Divider';

test('a bare divider is a separator; one with content reads only its content', async () => {
  mount(() => (
    <div class="flex w-60 flex-col gap-4">
      <Divider />
      <Divider variant="double" />
      <Divider variant="fill">Earlier</Divider>
    </div>
  ));
  const separators = page.getByRole('separator').elements();
  expect(separators).toHaveLength(2);
  expect(separators[1]!.getBoundingClientRect().height).toBe(8);
  await expect.element(page.getByText('Earlier')).toBeVisible();
});
