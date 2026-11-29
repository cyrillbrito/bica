// BoardUI's tooltips portal to <body>; ours render in place, inside the story.
export default {
  tooltip: {
    item: { ref: '[role=tooltip]', ours: '[role=tooltip]' },
    scope: { ref: 'body', ours: 'body' },
    parts: {
      arrow: {
        ref: '.react-aria-OverlayArrow',
        ours: '[data-slot=tooltip-arrow]',
      },
      caret: {
        ref: '.react-aria-OverlayArrow svg',
        ours: '[data-slot=tooltip-arrow] svg',
      },
      kbd: { ref: 'kbd', ours: 'kbd' },
    },
    typed: ['kbd'],
    accept: {
      'aria - tooltip *':
        "React Aria's tooltip lists its text as a child; UI SDK's is named by it alone. The shortcut stays out of our name, since the trigger carries it.",
      'aria - text: *': 'The text React Aria lists inside the tooltip.',
      'aria + tooltip *': 'The same tooltip, named by its text.',
    },
  },
};
