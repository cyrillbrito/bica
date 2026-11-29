import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { SearchIcon } from '../icons/icons';
import { Input } from './Input';

test('reports each change, and its clear button empties it and hands focus back', async () => {
  mount(() => {
    const [value, setValue] = createSignal('');
    return (
      <div class="flex w-72 flex-col gap-2">
        <Input
          aria-label="Search"
          leadingIcon={SearchIcon}
          clearable
          clearLabel="Clear search"
          value={value()}
          onValueChange={setValue}
        />
        <output>[{value()}]</output>
      </div>
    );
  });
  const search = page.getByRole('textbox', { name: 'Search' });
  const clear = page.getByRole('button', { name: 'Clear search' });
  await expect.element(clear).not.toBeInTheDocument();
  await search.click();
  await userEvent.keyboard('toast');
  await expect.element(page.getByText('[toast]')).toBeInTheDocument();
  await clear.click();
  await expect.element(page.getByText('[]')).toBeInTheDocument();
  await expect.element(search).toHaveFocus();
  await expect.element(clear).not.toBeInTheDocument();
  // Escape empties a filled field too.
  await userEvent.keyboard('abc{Escape}');
  await expect.element(page.getByText('[]')).toBeInTheDocument();
});

test('clicking the frame around the text focuses it, and a disabled one is skipped', async () => {
  mount(() => (
    <div class="flex w-72 flex-col gap-2">
      <Input aria-label="Name" leadingIcon={SearchIcon} class="pe-20" />
      <Input aria-label="Branch" disabled />
    </div>
  ));
  const name = page.getByRole('textbox', { name: 'Name' });
  // The icon sits in the frame, outside the input.
  await page
    .elementLocator(name.element().parentElement!.querySelector('svg')!)
    .click();
  await expect.element(name).toHaveFocus();
  await userEvent.tab();
  await expect.element(name).not.toHaveFocus();
  await expect
    .element(page.getByRole('textbox', { name: 'Branch' }))
    .not.toHaveFocus();
});
