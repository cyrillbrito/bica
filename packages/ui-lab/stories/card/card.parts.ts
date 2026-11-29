export default {
  card: {
    item: { ref: 'section', ours: 'section' },
    parts: {
      header: { ref: 'header', ours: 'header' },
      title: { ref: 'h3', ours: 'h3' },
      description: { ref: 'header p', ours: 'header p' },
      body: { ref: ':scope > p', ours: ':scope > p' },
      footer: { ref: 'footer', ours: 'footer' },
      reset: {
        ref: 'footer button:first-child',
        ours: 'footer button:first-child',
      },
      save: {
        ref: 'footer button:last-child',
        ours: 'footer button:last-child',
      },
    },
    typed: ['title', 'description', 'body'],
  },
};
