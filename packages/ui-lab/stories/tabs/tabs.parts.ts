export default {
  tabs: {
    item: { ref: '[role=group]', ours: '[role=tablist]' },
    parts: {
      thumb: {
        ref: ':scope > span[aria-hidden]',
        ours: '[data-slot=tabs-indicator]',
      },
      selected: {
        ref: '[data-pill-selected]',
        ours: '[role=tab][data-selected]',
      },
      idle: {
        ref: 'button:not([data-pill-selected])',
        ours: '[role=tab]:not([data-selected])',
      },
    },
    typed: ['selected', 'idle'],
    accept: {
      'aria + *':
        "UI SDK's tabs are a tablist of tabs, since they switch a panel.",
      'aria - *': "BoardUI's pill tabs are a group of pressed buttons.",
    },
  },
};
