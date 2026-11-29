export default {
  checkbox: {
    item: { ref: 'label', ours: 'label' },
    parts: {
      box: { ref: 'span[aria-hidden]', ours: '[role=checkbox]' },
      glyph: {
        ref: 'span[aria-hidden] svg path',
        ours: '[role=checkbox] svg path',
      },
    },
  },
};
