export default {
  popover: {
    scope: { ref: 'body', ours: 'body' },
    item: { ref: '[data-trigger]', ours: '[data-slot=popover-content]' },
    parts: {
      dialog: { ref: '[role=dialog]', ours: '[data-slot=popover-body]' },
      header: {
        ref: '[role=dialog] > div:first-child',
        ours: '[data-slot=popover-body] > div:first-child',
      },
      title: { ref: 'h2', ours: 'h2' },
      description: { ref: 'p', ours: 'p' },
      footer: { ref: '.justify-end', ours: '.justify-end' },
      action: { ref: '.justify-end button', ours: '.justify-end button' },
      arrow: { ref: 'svg', ours: '[data-slot=popover-arrow] svg' },
      caret: { ref: 'svg path', ours: '[data-slot=popover-arrow] svg path' },
    },
    typed: ['title', 'description'],
  },
};
