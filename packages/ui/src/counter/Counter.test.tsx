import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Counter } from './Counter';

test("shows its count in BoardUI's pill, grey unless primary", async () => {
  mount(() => (
    <div class="flex gap-2">
      <Counter title="4 to review">4</Counter>
      <Counter color="primary">152</Counter>
    </div>
  ));
  const grey = page.getByText('4', { exact: true });
  const blue = page.getByText('152');
  await expect.element(grey).toHaveAttribute('title', '4 to review');
  const style = getComputedStyle(grey.element());
  expect(style.fontSize).toBe('12px');
  expect(style.fontWeight).toBe('600');
  expect(style.borderTopLeftRadius).toBe('4px');
  expect(getComputedStyle(blue.element()).color).toBe('rgb(255, 255, 255)');
  expect(getComputedStyle(blue.element()).backgroundColor).not.toBe(
    style.backgroundColor,
  );
});
