import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Spinner, SpinnerGlyph } from './Spinner';

test('is a busy progress bar named Loading, or what it is told, and the glyph alone is hidden', async () => {
  mount(() => (
    <div class="flex gap-2">
      <Spinner />
      <Spinner aria-label="Uploading" />
      <Spinner aria-hidden />
      <SpinnerGlyph />
    </div>
  ));
  const loading = page.getByRole('progressbar', { name: 'Loading' });
  await expect.element(loading).toBeVisible();
  await expect.element(loading).not.toHaveAttribute('aria-valuenow');
  await expect
    .element(page.getByRole('progressbar', { name: 'Uploading' }))
    .toBeVisible();
  expect(page.getByRole('progressbar').elements()).toHaveLength(2);
});
