const parts = {
  item: { ref: 'label', ours: 'label' },
  parts: {
    track: { ref: 'span[aria-hidden]', ours: '[role=switch]' },
    thumb: { ref: 'span[aria-hidden] > span', ours: '[role=switch] > span' },
    chip: {
      ref: 'span[aria-hidden] > span > span',
      ours: '[role=switch] > span > span',
    },
    label: {
      ref: ':scope > span:last-child',
      ours: ':scope > span:last-child',
    },
  },
  typed: ['label'],
};

export default {
  switch: parts,
  'switch-rectangle': {
    ...parts,
    accept: {
      '*.radius':
        "design.md: the rectangle switch's small corners (0.5 to 4.5px) round to the lint rule's set.",
    },
  },
};
