import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Button } from '../button/Button';
import { Input } from '../input/Input';
import { Field, FieldDescription, FieldError, FieldLabel } from './Field';

test('names and describes its input, and shows an error on submit until it is fixed', async () => {
  mount(() => (
    <form
      class="flex w-72 flex-col gap-3"
      onSubmit={(event) => event.preventDefault()}
    >
      <Field>
        <FieldLabel>Email</FieldLabel>
        <Input type="email" required />
        <FieldDescription>Where replies go.</FieldDescription>
        <FieldError match="valueMissing">Enter your email.</FieldError>
      </Field>
      <Button type="submit">Save</Button>
    </form>
  ));
  const email = page.getByRole('textbox', { name: 'Email' });
  await expect.element(email).toHaveAccessibleDescription('Where replies go.');
  // A required field's label shows the asterisk, outside its name.
  await expect.element(page.getByText('*')).toBeVisible();
  await expect
    .element(page.getByText('Enter your email.'))
    .not.toBeInTheDocument();

  await page.getByRole('button', { name: 'Save' }).click();
  await expect.element(email).toHaveFocus();
  await expect.element(email).toHaveAttribute('aria-invalid', 'true');
  await expect.element(email).toHaveAccessibleDescription(/Enter your email\./);
  await userEvent.keyboard('ada@example.com');
  await expect.element(email).not.toHaveAttribute('aria-invalid', 'true');
  await expect
    .element(page.getByText('Enter your email.'))
    .not.toBeInTheDocument();
});

test('clicking the label focuses the input, and a disabled field disables it', async () => {
  mount(() => (
    <div class="flex w-72 flex-col gap-3">
      <Field>
        <FieldLabel>Name</FieldLabel>
        <Input />
      </Field>
      <Field disabled>
        <FieldLabel>Branch</FieldLabel>
        <Input defaultValue="main" />
      </Field>
    </div>
  ));
  await page.getByText('Name').click();
  await expect
    .element(page.getByRole('textbox', { name: 'Name' }))
    .toHaveFocus();
  await expect
    .element(page.getByRole('textbox', { name: 'Branch' }))
    .toBeDisabled();
});
