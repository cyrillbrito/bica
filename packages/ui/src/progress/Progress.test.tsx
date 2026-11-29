import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Progress } from './Progress';

test('named by its label, says its value, fills to it, and is busy with none', async () => {
  mount(() => (
    <div class="flex w-80 flex-col gap-4">
      <Progress label="Uploading" value={64} description="12 MB of 19 MB" />
      <Progress label="Indexing" isIndeterminate />
      <Progress label="Exporting" value={null} />
    </div>
  ));
  const uploading = page.getByRole('progressbar', { name: 'Uploading' });
  await expect.element(uploading).toHaveAttribute('aria-valuenow', '64');
  await expect.element(page.getByText('64%')).toBeVisible();
  await expect.element(page.getByText('12 MB of 19 MB')).toBeVisible();
  const track = () =>
    uploading.element().querySelector('.relative')!.getBoundingClientRect();
  const fill = () =>
    uploading
      .element()
      .querySelector('.relative > span > span')!
      .getBoundingClientRect();
  await expect
    .poll(() => Math.round(fill().right - track().left))
    .toBe(Math.round(track().width * 0.64));
  for (const name of ['Indexing', 'Exporting']) {
    const bar = page.getByRole('progressbar', { name });
    await expect.element(bar).not.toHaveAttribute('aria-valuenow');
    expect(bar.element().textContent).toBe(name);
  }
});
