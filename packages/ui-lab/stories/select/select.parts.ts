import type { Page } from 'playwright';

const trigger = {
  ref: 'button[aria-haspopup]',
  ours: '[data-slot=select-trigger]',
};
const triggerParts = {
  value: { ref: ':scope > span', ours: '[data-slot=select-value]' },
  chevron: { ref: ':scope > svg', ours: ':scope > svg' },
};

// Opens the list with a click, then puts the pointer on its second row, so
// the panel shows a highlighted row and the selected one.
async function open(page: Page, side: 'ref' | 'ours') {
  const button = page.locator(trigger[side]).first();
  if ((await button.getAttribute('aria-expanded')) !== 'true')
    await button.click();
  await page.waitForTimeout(300);
  await page.locator('[role=option]').nth(1).hover();
}

const list = {
  // The trigger, the panel, then each row, in document order.
  item: {
    ref: `${trigger.ref}, [data-trigger=Select], [role=option]`,
    ours: `${trigger.ours}, [data-slot=select-content], [role=option]`,
  },
  scope: { ref: 'body', ours: 'body' },
  parts: {
    ...triggerParts,
    list: { ref: '[role=listbox]', ours: '[role=listbox]' },
  },
  typed: ['value'],
  act: open,
};

const accept = {
  'aria - button "*"*: *':
    "React Aria's select trigger is a button named by its value and label; UI SDK's follows WAI-ARIA's select-only combobox.",
  'aria + combobox *': 'The same trigger, as a combobox named by its label.',
};

export default {
  select: { item: trigger, parts: triggerParts, typed: ['value'], accept },
  'select-open': { ...list, accept },
  'select-comfortable': { ...list, accept },
  'select-small': { ...list, accept },
};
