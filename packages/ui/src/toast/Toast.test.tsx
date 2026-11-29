import { onSettled } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { createToaster, Toaster } from './Toast';

test('shows a toast with its text, runs its action, and closes from its button', async () => {
  const toaster = createToaster({ duration: Infinity });
  let undone = 0;
  mount(() => {
    onSettled(() => () => toaster.dismiss());
    return (
      <div>
        <button
          type="button"
          onClick={() =>
            toaster('Session archived', {
              description: 'Bring it back from the archive.',
              action: {
                label: 'Undo',
                onAction: () => {
                  undone++;
                },
              },
            })
          }
        >
          Archive
        </button>
        <Toaster toaster={toaster} />
      </div>
    );
  });
  await page.getByRole('button', { name: 'Archive' }).click();
  const region = page.getByRole('region', { name: 'Notifications' });
  await expect.element(region.getByText('Session archived')).toBeVisible();
  await expect
    .element(region.getByText('Bring it back from the archive.'))
    .toBeVisible();
  await region.getByRole('button', { name: 'Undo' }).click();
  expect(undone).toBe(1);
  await expect
    .element(region.getByText('Session archived'))
    .not.toBeInTheDocument();

  toaster.error("Couldn't push");
  // The announcer repeats the text off screen, so look inside the region.
  await expect.element(region.getByText("Couldn't push")).toBeVisible();
  // F6 reaches the toasts from the page.
  await userEvent.keyboard('{F6}');
  await userEvent.tab();
  await expect
    .element(page.getByRole('button', { name: 'Dismiss notification' }))
    .toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect
    .element(region.getByText("Couldn't push"))
    .not.toBeInTheDocument();
});

test('a cancel button comes before the action and closes the toast; a timed toast shows its countdown', async () => {
  const toaster = createToaster({ duration: Infinity });
  let cancelled = 0;
  mount(() => {
    onSettled(() => () => toaster.dismiss());
    return <Toaster toaster={toaster} />;
  });
  toaster.warning('Context is almost full', {
    cancel: { label: 'Later', onCancel: () => cancelled++ },
    action: { label: 'Compact' },
  });
  const region = page.getByRole('region', { name: 'Notifications' });
  await expect
    .element(region.getByText('Context is almost full'))
    .toBeVisible();
  const names = region
    .getByRole('button')
    .elements()
    .map((button) => button.textContent || button.getAttribute('aria-label'));
  expect(names).toEqual(['Later', 'Compact', 'Dismiss notification']);
  await region.getByRole('button', { name: 'Later' }).click();
  expect(cancelled).toBe(1);
  await expect
    .element(region.getByText('Context is almost full'))
    .not.toBeInTheDocument();

  toaster.success('Changes saved', { duration: 60_000 });
  await expect.element(region.getByText('Changes saved')).toBeVisible();
  const bar = region
    .element()
    .querySelector<HTMLElement>(
      '[data-slot=toast] > span[aria-hidden]:last-child',
    );
  expect(bar?.style.animationDuration).toBe('60000ms');
});
