export default {
  textarea: {
    item: {
      ref: '[data-input-size] > [role=presentation]',
      ours: 'div:has(> textarea)',
    },
    parts: {
      textarea: { ref: 'textarea', ours: 'textarea' },
    },
    typed: ['textarea'],
  },
};
