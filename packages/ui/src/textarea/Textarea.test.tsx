import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Field, FieldLabel } from '../field/Field';
import { Textarea } from './Textarea';

test('rests at three lines, takes new lines, and grows with autoResize', async () => {
  mount(() => (
    <div class="flex w-72 flex-col gap-3">
      <Field>
        <FieldLabel>Notes</FieldLabel>
        <Textarea />
      </Field>
      <Textarea aria-label="Prompt" autoResize />
    </div>
  ));
  const notes = page.getByRole('textbox', { name: 'Notes' });
  await expect.element(notes).toHaveAttribute('rows', '3');
  await notes.click();
  await userEvent.keyboard('one{Enter}two');
  await expect.element(notes).toHaveValue('one\ntwo');

  const prompt = page.getByRole('textbox', { name: 'Prompt' });
  const before = prompt.element().getBoundingClientRect().height;
  await prompt.click();
  await userEvent.keyboard('1{Enter}2{Enter}3{Enter}4{Enter}5');
  await expect
    .poll(() => prompt.element().getBoundingClientRect().height)
    .toBeGreaterThan(before);
});
