import { storageKey, stored } from './stored';

export type Motion = 'system' | 'full' | 'reduced';

// Lets the browser animate even when macOS has reduced motion on (most
// browsers can't override it themselves).
const KEY = 'motion';

const [motion, save] = stored<Motion>(KEY, 'system', [
  'system',
  'full',
  'reduced',
]);
export { motion };

export function setMotion(m: Motion) {
  save(m);
  if (m === 'system') delete document.documentElement.dataset.motion;
  else document.documentElement.dataset.motion = m;
}

/** Runs inline in <head> before first paint. */
export const motionBootScript = `try{var m=localStorage.getItem('${storageKey(KEY)}');if(m==='full'||m==='reduced')document.documentElement.dataset.motion=m}catch(e){}`;
