export default {
  button: {
    item: { ref: 'button', ours: 'button' },
    parts: {
      icon: { ref: 'svg', ours: 'svg' },
      label: { ref: 'span', ours: 'span:not([aria-hidden])' },
    },
    typed: ['label'],
  },
};
