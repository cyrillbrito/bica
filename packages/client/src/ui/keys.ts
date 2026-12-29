export const MAC =
  typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);

/** The keys that send or submit, as every hint shows them. */
export const SEND_KEYS = MAC ? '⌘↵' : 'Ctrl↵';
