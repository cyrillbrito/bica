// Bica's spinner is eight rays in an SVG, where BoardUI's is an orbiting
// arc of spans, so only the glyph's box is compared.
export default {
  spinner: {
    item: { ref: '[role=progressbar]', ours: '[role=progressbar]' },
    parts: {
      glyph: { ref: ':scope > span', ours: ':scope > svg' },
    },
  },
};
