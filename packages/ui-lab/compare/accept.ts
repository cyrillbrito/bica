// Differences every story may have, matched as parts.ts's `accept` is but
// never reported as stale. Two kinds belong here: what React Aria does that
// UI SDK doesn't, and the token-level departures in the kit's design.md
// ("Where Bica still differs"), matched by their exact values so any other
// change to the same property still shows. One component's departures go
// in its parts.ts.
const RADIUS =
  "design.md: radii come from the lint rule's set (4, 6, 8, 10, 16, 20px), so BoardUI's 14 and 24px round to the nearest.";

export const everywhere: Record<string, string> = {
  'aria - button "Dismiss"':
    "React Aria adds a visually hidden Dismiss button to popups for screen readers; UI SDK's close on Escape and give their own close parts a name.",
  'aria - img':
    'BoardUI leaves some decorative icons in the accessibility tree without a name; ours hides them.',
  '*.radius: ref 24px  ours 20px': RADIUS,
  '*.radius: ref 14px  ours 16px': RADIUS,
};
