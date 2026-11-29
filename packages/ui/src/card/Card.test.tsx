import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Card, CardHeader } from './Card';

test('its title is a heading, with the description and action beside it', async () => {
  mount(() => (
    <Card>
      <CardHeader
        title="Usage"
        description="This month"
        action={<button type="button">Details</button>}
      />
    </Card>
  ));
  await expect
    .element(page.getByRole('heading', { name: 'Usage' }))
    .toBeVisible();
  await expect.element(page.getByText('This month')).toBeVisible();
  await expect
    .element(page.getByRole('button', { name: 'Details' }))
    .toBeVisible();
});
