export default {
  input: {
    item: {
      ref: '[data-input-size] > [role=presentation]',
      ours: '[data-slot=input-group]',
    },
    parts: {
      content: { ref: ':scope > div', ours: ':scope > div' },
      input: { ref: 'input', ours: 'input' },
      icon: { ref: 'svg', ours: 'svg' },
    },
    typed: ['input'],
  },
};
