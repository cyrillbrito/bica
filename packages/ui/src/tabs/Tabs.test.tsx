import { checkPattern } from '@ui-sdk/core/testing';
import { createSignal } from 'solid-js';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';

import { mount } from '../../test/mount';
import { CommitIcon, FilesIcon } from '../icons/icons';
import { Tabs, TabsList, TabsPanel, TabsTab } from './Tabs';

test('picks with the arrows and a click, shows its panel, and the thumb follows', async () => {
  mount(() => {
    const [value, setValue] = createSignal<string | null>('changes');
    return (
      <div class="flex flex-col items-start gap-2">
        <Tabs value={value()} onValueChange={setValue}>
          <TabsList aria-label="Side panel" variant="gray">
            <TabsTab value="changes" icon={CommitIcon}>
              Changes
            </TabsTab>
            <TabsTab value="files" icon={FilesIcon}>
              Files
            </TabsTab>
            <TabsTab value="tests" disabled>
              Tests
            </TabsTab>
          </TabsList>
          <TabsPanel value="changes">Three changed files</TabsPanel>
          <TabsPanel value="files">The whole tree</TabsPanel>
          <TabsPanel value="tests">Nothing yet</TabsPanel>
        </Tabs>
        <output>{value()}</output>
      </div>
    );
  });
  const list = page.getByRole('tablist', { name: 'Side panel' });
  const changes = page.getByRole('tab', { name: 'Changes' });
  const files = page.getByRole('tab', { name: 'Files' });
  await expect.element(changes).toHaveAttribute('aria-selected', 'true');
  await expect
    .element(page.getByRole('tabpanel', { name: 'Changes' }))
    .toHaveTextContent('Three changed files');
  const thumb = list.element().querySelector('[data-slot="tabs-indicator"]')!;
  const at = () => Math.round(thumb.getBoundingClientRect().left);
  await expect
    .poll(at)
    .toBe(Math.round(changes.element().getBoundingClientRect().left));

  await files.click();
  await expect.element(page.getByText('files', { exact: true })).toBeVisible();
  await expect
    .element(page.getByRole('tabpanel', { name: 'Files' }))
    .toHaveTextContent('The whole tree');
  await expect
    .poll(at)
    .toBe(Math.round(files.element().getBoundingClientRect().left));

  // Tests is disabled: the arrow reaches it but can't pick it, and the
  // next one wraps to Changes.
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(page.getByRole('tab', { name: 'Tests' })).toHaveFocus();
  await expect.element(files).toHaveAttribute('aria-selected', 'true');
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(changes).toHaveFocus();
  await expect
    .element(page.getByText('changes', { exact: true }))
    .toBeVisible();
  // BoardUI's quiet style: the picked label is the text color, the rest muted.
  const label = (tab: typeof changes) =>
    getComputedStyle(tab.element().querySelector('span:last-child')!).color;
  expect(label(changes)).not.toBe(label(files));
  await checkPattern(list.element().parentElement!, 'tabs');
});
