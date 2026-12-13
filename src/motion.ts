import { useSyncExternalStore } from 'react';

const media = matchMedia('(prefers-reduced-motion: reduce)');
const key = 'pipescope-motion';
let choice: string | null = null;
try { choice = localStorage.getItem(key); } catch { /* Private browsing */ }
const listeners = new Set<() => void>();
const enabled = () => choice === 'full' || (choice !== 'reduced' && !media.matches);

function apply() {
  document.documentElement.dataset.motion = enabled() ? 'full' : 'reduced';
  listeners.forEach(notify => notify());
}
media.addEventListener('change', apply);
apply();

export function toggleMotion() {
  choice = enabled() ? 'reduced' : 'full';
  try { localStorage.setItem(key, choice); } catch { /* Keep the session preference */ }
  apply();
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => { listeners.delete(notify); };
}
export const useMotion = () => useSyncExternalStore(subscribe, enabled);

