export default {
  alert: {
    item: {
      ref: '[role=status], [role=alert]',
      ours: '[role=status], [role=alert]',
    },
    parts: {
      visual: { ref: ':scope > span', ours: ':scope > span' },
      icon: { ref: ':scope > span svg', ours: ':scope > span svg' },
      content: { ref: ':scope > div', ours: ':scope > div' },
      title: { ref: 'p', ours: 'p' },
      timestamp: {
        ref: ':scope > div > div > span',
        ours: ':scope > div > div > span',
      },
      description: { ref: ':scope > div > p', ours: ':scope > div > p' },
      actions: {
        ref: ':scope > div > div:has(button)',
        ours: ':scope > div > div:has(button)',
      },
      action1: {
        ref: ':scope > div button:first-child',
        ours: ':scope > div button:first-child',
      },
      action2: {
        ref: ':scope > div button:nth-child(2)',
        ours: ':scope > div button:nth-child(2)',
      },
      close: { ref: ':scope > button', ours: ':scope > button' },
      closeGlyph: { ref: ':scope > button svg', ours: ':scope > button svg' },
    },
    typed: ['title', 'timestamp', 'description', 'action1', 'action2'],
  },
};
