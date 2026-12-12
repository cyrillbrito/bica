import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import ContextMenu, { contextMenu } from './ContextMenu';

test('a right click opens the menu at the row, arrows move through it, and Enter runs the item', async () => {
  mount(() => {
    const [done, setDone] = createSignal('');
    return (
      <div>
        <ContextMenu />
        <div
          class="context-target"
          {...contextMenu(() => [
            { label: 'Rename', onSelect: () => setDone('Rename') },
            'separator',
            { label: 'Archive', onSelect: () => setDone('Archive') },
          ])}
        >
          A session
        </div>
        <output>{done()}</output>
      </div>
    );
  });
  // The event a right click sends, at a point on the row.
  page
    .getByText('A session')
    .element()
    .dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        clientX: 40,
        clientY: 40,
      }),
    );
  const menu = page.getByRole('menu', { includeHidden: true });
  await expect.element(menu).toBeInTheDocument();
  await userEvent.keyboard('{ArrowDown}');
  await expect
    .element(menu.getByRole('menuitem', { name: 'Rename' }))
    .toHaveFocus();
  // The separator is skipped. While the menu grows in it is still
  // transparent, so the locators include hidden elements.
  await userEvent.keyboard('{ArrowDown}');
  await expect
    .element(menu.getByRole('menuitem', { name: 'Archive' }))
    .toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('status')).toHaveTextContent('Archive');
  await expect.element(menu).not.toBeVisible();
});
