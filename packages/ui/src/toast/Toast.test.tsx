import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Toaster, toast } from './Toast';

test('shows a toast, updates it in place by id, and closes it from its button', async () => {
  mount(() => <Toaster />);
  const id = toast('Pushing to origin', { duration: Infinity });
  const region = page.getByRole('region', { name: 'Notifications' });
  await expect.element(region.getByText('Pushing to origin')).toBeVisible();
  toast('Pushed', { id, description: 'main is up to date' });
  await expect
    .element(region.getByText('Pushed', { exact: true }))
    .toBeVisible();
  await expect.element(region.getByText('main is up to date')).toBeVisible();
  await expect
    .element(region.getByText('Pushing to origin'))
    .not.toBeInTheDocument();
  await region.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect
    .element(region.getByText('Pushed', { exact: true }))
    .not.toBeInTheDocument();
});

test('a promise toast turns from loading into its result, and an action runs and closes it', async () => {
  mount(() => <Toaster />);
  let finish = (_: string) => {};
  void toast.promise(new Promise<string>((resolve) => (finish = resolve)), {
    loading: 'Committing',
    success: (sha) => `Committed ${sha}`,
    error: 'Commit failed',
  });
  const region = page.getByRole('region', { name: 'Notifications' });
  await expect.element(region.getByText('Committing')).toBeVisible();
  finish('a1b2c3');
  await expect.element(region.getByText('Committed a1b2c3')).toBeVisible();
  toast.dismiss();

  let undone = false;
  toast('Archived', {
    action: { label: 'Undo', onClick: () => (undone = true) },
  });
  await region.getByRole('button', { name: 'Undo' }).click();
  expect(undone).toBe(true);
  await expect.element(region.getByText('Archived')).not.toBeInTheDocument();
});
