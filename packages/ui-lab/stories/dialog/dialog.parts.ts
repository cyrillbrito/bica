// The panel lives on <body> on both sides.
const panel = {
  item: {
    ref: '[role=dialog], [role=alertdialog]',
    ours: '[role=dialog], [role=alertdialog]',
  },
  scope: { ref: 'body', ours: 'body' },
  parts: {
    icon: { ref: 'span.rounded-full', ours: 'span.rounded-full' },
    title: { ref: 'h2', ours: 'h2' },
    description: { ref: 'h2 + p', ours: 'h2 + p' },
    close: {
      ref: 'button[aria-label=Close]',
      ours: 'button[aria-label=Close]',
    },
    body: { ref: '.overflow-y-auto', ours: '.overflow-y-auto' },
    footer: { ref: '.flex-col-reverse', ours: '.flex-col-reverse' },
    cancel: {
      ref: '.flex-col-reverse > :first-child',
      ours: '.flex-col-reverse > :first-child',
    },
  },
  typed: ['title', 'description', 'body'],
  accept: {
    'aria - button * [expanded]':
      "React Aria marks a dialog's trigger expanded while it's open; UI SDK doesn't, and WAI-ARIA's dialog pattern doesn't ask for it.",
    'aria + button *': 'The same trigger, without the expanded state.',
  },
};
export const panel_ = panel;
export default { dialog: panel };
