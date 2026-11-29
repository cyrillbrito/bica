import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { FileCopyIcon, AddIcon } from '../icons/icons';
import { Button, IconButton } from './Button';

test('presses with Enter and Space, names an icon button, skips a disabled one', async () => {
  mount(() => {
    const [count, setCount] = createSignal(0);
    return (
      <div class="flex gap-2">
        <Button icon={AddIcon} onClick={() => setCount((n) => n + 1)}>
          Add
        </Button>
        <Button disabled>Archive</Button>
        <IconButton icon={FileCopyIcon} aria-label="Copy" />
        <output>{count()}</output>
      </div>
    );
  });
  const add = page.getByRole('button', { name: 'Add' });
  await expect.element(add).toHaveAttribute('type', 'button');
  await userEvent.tab();
  await expect.element(add).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await userEvent.keyboard(' ');
  await expect.element(page.getByText('2')).toBeInTheDocument();
  // Tab skips the disabled button and lands on the icon button, which its
  // label names since the icon is hidden.
  await userEvent.tab();
  await expect
    .element(page.getByRole('button', { name: 'Copy' }))
    .toHaveFocus();
  await expect
    .element(page.getByRole('button', { name: 'Archive' }))
    .toBeDisabled();
});

test('stays busy while its action runs, shows the spinner, and ignores presses', async () => {
  let finish = () => {};
  let presses = 0;
  mount(() => (
    <Button
      icon={AddIcon}
      onClick={() => {
        presses++;
        return new Promise<void>((resolve) => (finish = resolve));
      }}
    >
      Save
    </Button>
  ));
  const save = page.getByRole('button', { name: 'Save' });
  await expect.element(save).not.toHaveAttribute('aria-busy');
  await save.click();
  await expect.element(save).toHaveAttribute('aria-busy', 'true');
  await expect.element(save).toHaveAttribute('aria-disabled', 'true');
  const spinner = save.element().querySelector('svg + span')!;
  expect(getComputedStyle(spinner).display).not.toBe('none');
  expect(getComputedStyle(save.element().querySelector('svg')!).display).toBe(
    'none',
  );
  // Playwright waits for an aria-disabled button to enable, so force it.
  await save.click({ force: true });
  expect(presses).toBe(1);
  finish();
  await expect.element(save).not.toHaveAttribute('aria-busy');
  expect(getComputedStyle(spinner).display).toBe('none');
});
