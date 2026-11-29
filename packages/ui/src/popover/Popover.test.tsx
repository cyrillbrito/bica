import { checkPattern } from '@ui-sdk/core/testing';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { buttonClass } from '../button/Button';
import {
  Popover,
  PopoverClose,
  PopoverContent,
  PopoverFooter,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from './Popover';

test('opens from its trigger as a dialog named by its title, and Escape hands focus back', async () => {
  // A button after it, for Tab to land on once it leaves the popover.
  mount(() => (
    <div class="flex gap-2">
      <Popover>
        <PopoverTrigger class={buttonClass()}>Share</PopoverTrigger>
        <PopoverContent showArrow>
          <PopoverHeader
            title="Share this session"
            description="Anyone on your tailnet can open it."
          />
          <PopoverFooter>
            <PopoverClose class={buttonClass()}>Done</PopoverClose>
          </PopoverFooter>
        </PopoverContent>
      </Popover>
      <button type="button">Next</button>
    </div>
  ));
  const trigger = page.getByRole('button', { name: 'Share' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Share this session' });
  await expect.element(dialog).toBeVisible();
  await expect
    .element(dialog)
    .toHaveAccessibleDescription('Anyone on your tailnet can open it.');
  await expect.element(trigger).toHaveAttribute('aria-expanded', 'true');
  await userEvent.keyboard('{Escape}');
  await expect.element(dialog).not.toBeInTheDocument();
  await expect.element(trigger).toHaveFocus();
  await trigger.click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect.element(dialog).not.toBeInTheDocument();
});

// checkPattern's dialog check wants focus back on the trigger after Tab
// leaves, which a non-modal popover doesn't do, so it runs on a modal one.
test('a modal popover passes the dialog pattern', async () => {
  mount(() => (
    <Popover modal>
      <PopoverTrigger class={buttonClass()}>Share</PopoverTrigger>
      <PopoverContent>
        <PopoverTitle>Share this session</PopoverTitle>
        <PopoverClose class={buttonClass()}>Done</PopoverClose>
      </PopoverContent>
    </Popover>
  ));
  const trigger = page.getByRole('button', { name: 'Share' });
  await trigger.click();
  await checkPattern(trigger.element(), 'dialog');
});
