import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Select, type SelectItemData } from './Select';

const repeats: SelectItemData[] = [
  { value: 'once', label: 'Once' },
  { value: 'hourly', label: 'Every hour' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Every weekday' },
  { value: 'weekly', label: 'Every week' },
  { value: 'monthly', label: 'Every month', disabled: true },
];

test('picks with the arrows, Enter, and typeahead, and keeps focus on the trigger', async () => {
  mount(() => {
    const [value, setValue] = createSignal('daily');
    return (
      <div class="flex flex-col items-start gap-2">
        <Select
          aria-label="How often"
          items={repeats}
          value={value()}
          onValueChange={setValue}
          presentation="popover"
        />
        <output class="text-meta text-muted">{value()}</output>
      </div>
    );
  });
  const trigger = page.getByRole('combobox', { name: 'How often' });
  await expect.element(trigger).toHaveTextContent('Every day');
  await userEvent.tab();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(page.getByRole('listbox')).toBeVisible();
  await expect.element(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect
    .element(page.getByRole('option', { name: 'Every month' }))
    .toHaveAttribute('aria-disabled', 'true');
  // The highlight starts on the chosen row; one down is Every weekday.
  await userEvent.keyboard('{ArrowDown}{Enter}');
  await expect.element(trigger).toHaveTextContent('Every weekday');
  await expect.element(page.getByText('weekdays')).toBeInTheDocument();
  await expect.element(trigger).toHaveFocus();
  // Typeahead jumps to a row by its first letters.
  await userEvent.keyboard('{ArrowDown}');
  await userEvent.keyboard('o');
  await userEvent.keyboard('{Enter}');
  await expect.element(trigger).toHaveTextContent('Once');
});

test('names the trigger with its label and marks the selected row', async () => {
  mount(() => (
    <Select
      label="How often"
      items={repeats}
      defaultValue="daily"
      presentation="popover"
    />
  ));
  const trigger = page.getByRole('combobox', { name: 'How often' });
  await trigger.click();
  await expect
    .element(page.getByRole('option', { name: 'Every day' }))
    .toHaveAttribute('aria-selected', 'true');
  await userEvent.keyboard('{Escape}');
  await expect.element(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect.element(trigger).toHaveFocus();
});
