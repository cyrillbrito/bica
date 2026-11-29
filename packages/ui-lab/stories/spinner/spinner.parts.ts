export default {
  spinner: {
    item: { ref: '[role=progressbar]', ours: '[role=progressbar]' },
    parts: {
      glyph: { ref: ':scope > span', ours: ':scope > span' },
      track: {
        ref: ':scope > span > span:first-child',
        ours: ':scope > span > span:first-child',
      },
      orbit: {
        ref: ':scope > span > span.animate-spin',
        ours: ':scope > span > span.animate-spin',
      },
      bloom: {
        ref: '.animate-spin > span:nth-child(1)',
        ours: '.animate-spin > span:nth-child(1)',
      },
      glow: {
        ref: '.animate-spin > span:nth-child(2)',
        ours: '.animate-spin > span:nth-child(2)',
      },
      core: {
        ref: '.animate-spin > span:nth-child(3)',
        ours: '.animate-spin > span:nth-child(3)',
      },
      head: {
        ref: '.animate-spin > span:nth-child(4)',
        ours: '.animate-spin > span:nth-child(4)',
      },
    },
  },
};
