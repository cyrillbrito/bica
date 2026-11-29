import { checkPattern } from '@ui-sdk/core/testing';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Field, FieldLabel } from '../field/Field';
import { Switch } from './Switch';

test('turns on with Space and with its label, and a FieldLabel names a bare one', async () => {
  const changes: boolean[] = [];
  mount(() => (
    <div class="flex flex-col gap-2">
      <Switch onCheckedChange={(checked) => changes.push(checked)}>
        Sounds
      </Switch>
      <Field>
        <FieldLabel>Notifications</FieldLabel>
        <Switch defaultChecked />
      </Field>
    </div>
  ));
  const sounds = page.getByRole('switch', { name: 'Sounds' });
  await userEvent.tab();
  await userEvent.keyboard(' ');
  await expect.element(sounds).toBeChecked();
  await page.getByText('Sounds').click();
  await expect.element(sounds).not.toBeChecked();
  expect(changes.slice(-2)).toEqual([true, false]);
  const notifications = page.getByRole('switch', { name: 'Notifications' });
  await expect.element(notifications).toBeChecked();
  await page.getByText('Notifications').click();
  await expect.element(notifications).not.toBeChecked();
  // Last, since it presses keys and moves focus itself.
  await checkPattern(sounds.element(), 'switch');
});
