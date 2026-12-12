// BoardUI's own text and fill pairs that miss WCAG AA, kept because the
// user chose BoardUI's colors over darker ones (the kit's design.md, Colors
// and contrast). Keyed `<text> on <fill>` as axe reports them; the stories
// suite skips these and fails on any other pair. Add one only when both
// colors are BoardUI's.
export const boarduiPairs: Record<string, string> = {
  '#737373 on #121212': 'muted text, neutral 500, on the dark canvas',
  '#737373 on #171717': 'muted text on a dark panel',
  '#737373 on #262626': 'muted text on a dark surface or field',
  '#737373 on #f7f7f7': 'muted text on a light panel or segmented track',
  '#737373 on #ebebeb': 'muted text on a light field or subtle kbd pill',
  '#737373 on #d4d4d4': 'kbd text on its light pill',
  '#a1a1a1 on #404040': 'kbd text on its dark pill',
  '#a1a1a1 on #ffffff':
    'faint text, neutral 400, such as a timestamp, in light',
  '#525252 on #262626': 'faint text, neutral 600, on a dark surface',
  '#fb2c36 on #ffffff': 'the error hint, red 500, in light',
  '#1447e6 on #8ec5ff':
    "the soft button's text on its forced pressed tint, in light",
  '#8ec5ff on #1447e6':
    "the soft button's text on its forced pressed tint, in dark",
  '#2b7fff on #eff6ff': "a blue pill tab's label on its tint, in light",
  '#2b7fff on #141d3b': "a blue pill tab's label on its tint, in dark",
  '#737373 on #2e2e2e': 'muted text under the dark hover wash',
  '#ffffff on #3392ff': "the primary counter's white count on blue 400",
};
