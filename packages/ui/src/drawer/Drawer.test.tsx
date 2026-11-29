import { checkPattern } from '@ui-sdk/core/testing';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { buttonClass } from '../button/Button';
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTrigger,
} from './Drawer';

test('slides in from the right as a modal named by its title, and closes with its button and Escape', async () => {
  mount(() => (
    <Drawer>
      <DrawerTrigger class={buttonClass()}>Filters</DrawerTrigger>
      <DrawerContent>
        <DrawerHeader title="Filter sessions" closeLabel="Close filters" />
        <DrawerBody>Nothing to filter yet.</DrawerBody>
      </DrawerContent>
    </Drawer>
  ));
  const trigger = page.getByRole('button', { name: 'Filters' });
  const drawer = page.getByRole('dialog', { name: 'Filter sessions' });
  await trigger.click();
  await expect.element(drawer).toHaveAttribute('data-side', 'right');
  await expect.element(drawer).toHaveAttribute('aria-modal', 'true');
  await page.getByRole('button', { name: 'Close filters' }).click();
  await expect.element(drawer).not.toBeInTheDocument();
  await expect.element(trigger).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(drawer).toBeVisible();
  await userEvent.keyboard('{Escape}');
  await expect.element(drawer).not.toBeInTheDocument();
  await trigger.click();
  await checkPattern(drawer.element(), 'dialog');
});
