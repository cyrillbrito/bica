import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../../test/mount';
import { CheckboxCircleFillIcon } from '../icons/icons';
import { Badge } from './Badge';

test('reads as its text, with its icon hidden', async () => {
  mount(() => (
    <Badge color="lime">
      <CheckboxCircleFillIcon />
      Merged
    </Badge>
  ));
  const badge = page.getByText('Merged');
  await expect.element(badge).toBeVisible();
  expect(badge.element().querySelector('svg')).toHaveAttribute(
    'aria-hidden',
    'true',
  );
});
