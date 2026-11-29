import { checkPattern } from '@ui-sdk/core/testing';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { buttonClass } from '../button/Button';
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTrigger,
} from './Dialog';

function Example(props: { onOpenChange?: (open: boolean) => void }) {
  return (
    <Dialog onOpenChange={props.onOpenChange}>
      <DialogTrigger class={buttonClass()}>Delete</DialogTrigger>
      <DialogContent>
        <DialogHeader
          title="Delete this worktree?"
          description="It can't be undone."
        />
        <DialogBody>Its branch goes too.</DialogBody>
        <DialogFooter>
          <DialogClose class={buttonClass()}>Cancel</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

test('a modal named by its title, closed by its close button, Cancel, and Escape, each handing focus back', async () => {
  mount(() => <Example />);
  const trigger = page.getByRole('button', { name: 'Delete' });
  const dialog = page.getByRole('dialog', { name: 'Delete this worktree?' });
  await trigger.click();
  await expect.element(dialog).toHaveAttribute('aria-modal', 'true');
  await expect
    .element(dialog)
    .toHaveAccessibleDescription("It can't be undone.");
  await page.getByRole('button', { name: 'Close' }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(trigger).toHaveFocus();

  await trigger.click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(trigger).toHaveFocus();

  await userEvent.keyboard('{Enter}');
  await expect.element(dialog).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(trigger).toHaveFocus();

  await trigger.click();
  await checkPattern(dialog.element(), 'dialog');
});
