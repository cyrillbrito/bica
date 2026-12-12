/**
 * For JS animations; CSS uses the `motion-safe` / `motion-reduce` variants.
 * The app may override the system's setting with `data-motion` on <html>,
 * `full` or `reduced`, so this reads that first.
 */
export function reducedMotion() {
  const m = document.documentElement.dataset.motion;
  if (m === 'full' || m === 'reduced') return m === 'reduced';
  return matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** `--ease-out` from the theme, for WAAPI, which can't read a CSS variable. */
export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
