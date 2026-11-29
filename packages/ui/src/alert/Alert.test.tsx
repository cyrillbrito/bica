import { expect, test } from 'vitest';
import { page } from 'vitest/browser';

import { mount } from '../../test/mount';
import { Alert } from './Alert';

test('an error is read out as an alert, the rest as a status, and actions run', async () => {
  let retried = 0;
  mount(() => (
    <div class="flex w-96 flex-col gap-2">
      <Alert
        status="error"
        title="Couldn't push"
        description="Pull first."
        actions={[
          { label: 'Details' },
          { label: 'Retry', onClick: () => retried++ },
        ]}
      />
      <Alert status="success" title="Pull request merged" />
    </div>
  ));
  const alert = page.getByRole('alert');
  await expect
    .element(alert)
    .toHaveTextContent("Couldn't pushPull first.DetailsRetry");
  expect(page.getByRole('alert').elements()).toHaveLength(1);
  await expect
    .element(page.getByRole('status'))
    .toHaveTextContent('Pull request merged');
  await alert.getByRole('button', { name: 'Retry' }).click();
  expect(retried).toBe(1);
});

test('a dismissible alert closes from its button and says so', async () => {
  let dismissed = 0;
  mount(() => (
    <Alert
      dismissible
      title="A new version is ready"
      onDismiss={() => dismissed++}
    />
  ));
  await page.getByRole('button', { name: 'Dismiss notification' }).click();
  await expect
    .element(page.getByText('A new version is ready'))
    .not.toBeInTheDocument();
  expect(dismissed).toBe(1);
});
