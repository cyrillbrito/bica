// Ours lists the newest toast first and shows it last, BoardUI lists and
// shows it last, so the k-th card on screen is nth-child(k) there and
// nth-child(5 - k) here.
const parts: Record<string, { ref: string; ours: string }> = {};
for (let k = 1; k <= 4; k++) {
  const ref = `[role=region] > :nth-child(${k}) > [role]`;
  const ours = `[data-slot=toast]:nth-child(${5 - k})`;
  parts[`card${k}`] = { ref, ours };
  parts[`visual${k}`] = { ref: `${ref} > span`, ours: `${ours} > span` };
  parts[`icon${k}`] = { ref: `${ref} > span svg`, ours: `${ours} > span svg` };
  parts[`content${k}`] = { ref: `${ref} > div`, ours: `${ours} > div` };
  parts[`title${k}`] = {
    ref: `${ref} > div > div > :first-child`,
    ours: `${ours} > div > div > :first-child`,
  };
  parts[`description${k}`] = {
    ref: `${ref} > div > p`,
    ours: `${ours} > div > :nth-child(2):not(:has(button))`,
  };
  parts[`action${k}`] = {
    ref: `${ref} > div button`,
    ours: `${ours} > div button`,
  };
  parts[`close${k}`] = { ref: `${ref} > button`, ours: `${ours} > button` };
}
export default {
  toast: {
    item: {
      ref: '[role=region][aria-label=Notifications]',
      ours: '[data-slot=toast-region]',
    },
    scope: { ref: 'body', ours: 'body' },
    parts,
    typed: [
      'title1',
      'title2',
      'title3',
      'title4',
      'description1',
      'description3',
      'description4',
      'action1',
    ],
    accept: {
      'aria *':
        "UI SDK lists toasts as list items and announces them through its own status and alert regions; React Aria makes each toast a status or alert. Both say every toast's text and name every button.",
      'item.gap':
        'Ours spaces the cards inside its list rather than on the region; each card is measured on its own above, in the same place.',
      'text.*':
        "Ours keeps the newest toast first in the DOM, so the region's first line of text belongs to another card.",
    },
  },
};
