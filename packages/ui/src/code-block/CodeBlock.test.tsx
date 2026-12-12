import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../../test/mount';
import { CodeBlock } from './CodeBlock';

test('its label and actions sit over the code', async () => {
  mount(() => (
    <CodeBlock
      label="Output"
      actions={<button type="button">Copy output</button>}
    >
      <pre>bun test</pre>
    </CodeBlock>
  ));
  await expect.element(page.getByText('Output')).toBeVisible();
  await expect
    .element(page.getByRole('button', { name: 'Copy output' }))
    .toBeVisible();
  await expect.element(page.getByText('bun test')).toBeVisible();
});

test('without a label or actions it is only the card', async () => {
  mount(() => (
    <CodeBlock>
      <pre>ls</pre>
    </CodeBlock>
  ));
  await expect.element(page.getByText('ls')).toBeVisible();
  expect(document.querySelector('.code-tray')?.children.length).toBe(1);
});
