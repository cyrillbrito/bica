import type { Page } from 'playwright';

import type { Side } from '../../compare/types.ts';

// Each card of the stack, fanned open, against BoardUI's column of them.
export default {
  toast: {
    item: {
      ref: '[role=region] > * > [role]',
      ours: '[aria-label=Notifications] li > div > div',
    },
    scope: { ref: 'body', ours: 'body' },
    parts: {
      visual: { ref: ':scope > span', ours: 'span:has(> svg)' },
      icon: { ref: ':scope > span svg', ours: 'span > svg' },
      content: { ref: ':scope > div', ours: 'span + div' },
      title: { ref: 'p', ours: 'span + div > :first-child' },
      description: {
        ref: ':scope > div > p',
        ours: 'span + div > :nth-child(2)',
      },
      action: { ref: ':scope > div button', ours: 'span + div button' },
      close: { ref: ':scope > button', ours: ':scope > button' },
      closeGlyph: { ref: ':scope > button svg', ours: ':scope > button svg' },
    },
    typed: ['title', 'description', 'action'],
    accept: {
      'item.padding':
        'Ours pads a box inside the card, so the ones behind can fade their content; every part is measured in the same place.',
      'item.gap': 'The same inner box holds the gap.',
      'title.w':
        "Ours fills the line, since it has no timestamp beside it as BoardUI's can.",
      'aria *':
        "Ours lists the toasts and announces the newest through one status and one alert region; BoardUI makes each toast a status or alert. Both say every toast's text and name every button.",
    },
    act: async (page: Page, side: Side) => {
      if (side === 'ours') await page.locator('li').first().hover();
    },
  },
};
