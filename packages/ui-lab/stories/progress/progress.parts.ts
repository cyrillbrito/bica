export default {
  progress: {
    item: { ref: '[role=progressbar]', ours: '[role=progressbar]' },
    parts: {
      row: {
        ref: ':scope > div:not(.relative)',
        ours: ':scope > div:not(.relative)',
      },
      label: { ref: '[data-label]', ours: '[data-slot=progress-label]' },
      value: { ref: '.tabular-nums', ours: '.tabular-nums' },
      track: { ref: ':scope > div.relative', ours: ':scope > div.relative' },
      fill: {
        ref: 'div.relative > span > span',
        ours: 'div.relative > span > span',
      },
      sweep: { ref: 'div.relative .w-2\\/5', ours: 'div.relative .w-2\\/5' },
      description: { ref: ':scope > span', ours: ':scope > span' },
    },
    typed: ['label', 'value', 'description'],
    accept: {
      'aria - progressbar *':
        "BoardUI's progressbar repeats its label and percentage as text inside it; ours shows them beside the bar, hidden from screen readers, which read the name and value from the bar.",
      'aria + progressbar *': 'The same bar, with its name and value alone.',
    },
  },
};
