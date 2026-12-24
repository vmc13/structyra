import { useSyncExternalStore } from 'react';

const subscribe = (onChange: () => void): (() => void) => {
  window.addEventListener('resize', onChange);
  return () => {
    window.removeEventListener('resize', onChange);
  };
};

/** Whether the panels must share a narrow screen. The same limit as `max-sm` in the styles. */
export const usePhone = (): boolean =>
  useSyncExternalStore(subscribe, () => window.innerWidth < 640);
