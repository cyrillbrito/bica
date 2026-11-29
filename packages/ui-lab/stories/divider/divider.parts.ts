export default {
  divider: {
    item: { ref: '[data-variant]', ours: '[data-variant]' },
    parts: {
      lead: {
        ref: ':scope > span:first-child',
        ours: ':scope > span:first-child',
      },
      content: { ref: ':scope > div', ours: ':scope > div' },
      trail: {
        ref: ':scope > span:last-child',
        ours: ':scope > span:last-child',
      },
    },
    typed: ['content'],
  },
};
