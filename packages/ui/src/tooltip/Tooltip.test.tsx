import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import {
  Tooltip,
  TooltipContent,
  TooltipShortcut,
  TooltipTrigger,
} from './Tooltip';
import { buttonClass } from '../button/Button';

const trigger = buttonClass({ size: 'small' });

test('opens on focus, describes or names its trigger, closes on Escape', async () => {
  mount(() => (
    <div class="flex gap-2">
      <Tooltip>
        <TooltipTrigger class={trigger}>Copy</TooltipTrigger>
        <TooltipContent>Copy the path</TooltipContent>
      </Tooltip>
      <Tooltip>
        <TooltipTrigger class={trigger} aria-label="Delete">
          ✕
        </TooltipTrigger>
        <TooltipContent>Delete</TooltipContent>
      </Tooltip>
    </div>
  ));
  // The first Tab is pressed on the test runner's page, outside this frame,
  // so the trigger can't tell it came from the keyboard. Tab on and back.
  await userEvent.tab();
  await userEvent.tab();
  await userEvent.tab({ shift: true });
  await expect
    .element(page.getByRole('tooltip', { name: 'Copy the path' }))
    .toBeVisible();
  await expect
    .element(page.getByRole('button', { name: 'Copy' }))
    .toHaveAccessibleDescription('Copy the path');
  // An icon-only trigger is named by its tooltip, not described.
  await userEvent.tab();
  await expect
    .element(page.getByRole('button', { name: 'Delete' }))
    .toHaveFocus();
  await userEvent.keyboard('{Escape}');
  await expect
    .element(page.getByRole('tooltip', { name: 'Delete' }))
    .not.toBeInTheDocument();
});

test('shows its shortcut as a key hint and on the trigger', async () => {
  mount(() => (
    <Tooltip defaultOpen shortcut="mod+e">
      <TooltipTrigger class={trigger}>Archive</TooltipTrigger>
      <TooltipContent>
        Archive session
        <TooltipShortcut />
      </TooltipContent>
    </Tooltip>
  ));
  const tip = page.getByRole('tooltip');
  await expect.element(tip).toBeVisible();
  expect(tip.element().querySelector('kbd')?.textContent).toMatch(/⌘E|Ctrl\+E/);
  await expect
    .element(page.getByRole('button', { name: 'Archive' }))
    .toHaveAttribute('aria-keyshortcuts', 'Meta+E');
});
