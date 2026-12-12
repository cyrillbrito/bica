import { For, createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { createActiveOption } from '../option/listKeys';
import { OptionList, optionClass } from '../option/Option';
import { MenuPopover, MenuPopoverSearch } from './MenuPopover';

const FRUITS = ['Apple', 'Banana', 'Cherry'];

test('opens from its button, and the search field moves the highlight and picks with Enter', async () => {
  mount(() => {
    const [picked, setPicked] = createSignal('');
    const keys = createActiveOption({
      id: 'fruit',
      count: () => FRUITS.length,
      choose: (i) => setPicked(FRUITS[i]!),
    });
    return (
      <div>
        <button
          type="button"
          popovertarget="fruits"
          style={{ 'anchor-name': '--fruits' }}
        >
          Fruit
        </button>
        <MenuPopover id="fruits" label="Fruits">
          <MenuPopoverSearch
            label="Search fruits"
            controls="fruit-list"
            activeId={keys.activeId()}
            onInput={() => keys.reset()}
            onKeyDown={keys.onKeyDown}
          />
          <OptionList id="fruit-list" role="listbox">
            <For each={FRUITS}>
              {(f, i) => (
                <div
                  id={keys.optionId(i())}
                  role="option"
                  aria-selected={keys.active() === i() ? 'true' : 'false'}
                  class={optionClass}
                >
                  {f}
                </div>
              )}
            </For>
          </OptionList>
        </MenuPopover>
        <output>{picked()}</output>
      </div>
    );
  });
  await page.getByRole('button', { name: 'Fruit' }).click();
  const search = page.getByRole('combobox', { name: 'Search fruits' });
  await search.click();
  await expect
    .element(search)
    .toHaveAttribute('aria-activedescendant', 'fruit-opt-0');
  await userEvent.keyboard('{ArrowDown}');
  await expect
    .element(search)
    .toHaveAttribute('aria-activedescendant', 'fruit-opt-1');
  // Up from the first row wraps to the last.
  await userEvent.keyboard('{ArrowUp}{ArrowUp}');
  await expect
    .element(search)
    .toHaveAttribute('aria-activedescendant', 'fruit-opt-2');
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('status')).toHaveTextContent('Cherry');
});
