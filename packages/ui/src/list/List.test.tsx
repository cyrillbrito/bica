import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../../test/mount';
import { List, rowClass } from './List';

test('its title is a heading over a list of the rows, with the note under it', async () => {
  mount(() => (
    <List
      title="bica"
      aside={<span>2</span>}
      footer="Times are the dev machine's."
    >
      <li class={rowClass}>Run the tests with bun</li>
      <li class={rowClass}>Drop the old ports section</li>
    </List>
  ));
  await expect
    .element(page.getByRole('heading', { name: 'bica' }))
    .toBeVisible();
  await expect.element(page.getByRole('list')).toBeVisible();
  expect(page.getByRole('listitem').all()).toHaveLength(2);
  await expect
    .element(page.getByText("Times are the dev machine's."))
    .toBeVisible();
});

test('without a title it has no heading', async () => {
  mount(() => (
    <List>
      <li class={rowClass}>Q3 sales</li>
    </List>
  ));
  await expect.element(page.getByText('Q3 sales')).toBeVisible();
  expect(page.getByRole('heading').all()).toHaveLength(0);
});
