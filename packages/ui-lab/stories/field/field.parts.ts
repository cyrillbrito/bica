export default {
  field: {
    item: { ref: '[data-input-size]', ours: '[data-slot=field]' },
    parts: {
      label: { ref: ':scope > label', ours: ':scope > label' },
      asterisk: {
        ref: 'label span[aria-hidden]',
        ours: 'label span[aria-hidden]',
      },
      frame: {
        ref: '[role=presentation]',
        ours: '[data-slot=input-group], div:has(> textarea)',
      },
      hint: {
        ref: '[slot]',
        ours: '[data-slot=field-description], [data-slot=field-error]',
      },
    },
    typed: ['label', 'asterisk', 'hint'],
    accept: {
      'aria - text: *':
        "BoardUI's label and hint read as one run of text; ours keeps them apart, the hint a paragraph tied to the field by aria-describedby.",
      'aria + text: *': 'The label on its own.',
      'aria + paragraph: *': 'The hint on its own.',
    },
  },
};
