import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { SettingsCard, SettingsRow, SettingsToggle } from './SettingsCard';

test('its title is a heading over the rows, with the note under them', async () => {
  mount(() => (
    <SettingsCard title="Appearance" footer="Saved on this device.">
      <SettingsRow label="Theme" hint="System follows your device.">
        <button type="button">Dark</button>
      </SettingsRow>
    </SettingsCard>
  ));
  await expect
    .element(page.getByRole('heading', { name: 'Appearance' }))
    .toBeVisible();
  await expect
    .element(page.getByText('System follows your device.'))
    .toBeVisible();
  await expect.element(page.getByText('Saved on this device.')).toBeVisible();
});

test('a toggle row is a switch named by its label, and the whole row presses it', async () => {
  const [on, setOn] = createSignal(false);
  mount(() => (
    <SettingsCard>
      <SettingsToggle
        label="Sounds"
        hint="Plays when a session finishes."
        checked={on()}
        onChange={setOn}
      />
    </SettingsCard>
  ));
  const toggle = page.getByRole('switch', { name: /Sounds/ });
  await expect.element(toggle).not.toBeChecked();
  await userEvent.click(page.getByText('Plays when a session finishes.'));
  await expect.element(toggle).toBeChecked();
  expect(on()).toBe(true);
  await userEvent.keyboard(' ');
  expect(on()).toBe(false);
});

test('a disabled toggle row does nothing when pressed', async () => {
  const [on, setOn] = createSignal(false);
  mount(() => (
    <SettingsCard>
      <SettingsToggle
        label="Usage data"
        checked={on()}
        onChange={setOn}
        disabled
      />
    </SettingsCard>
  ));
  await userEvent.click(page.getByText('Usage data'), { force: true });
  expect(on()).toBe(false);
});
