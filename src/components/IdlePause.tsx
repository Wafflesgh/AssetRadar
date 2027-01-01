/**
 * IdlePause.tsx — "Paused" screen shown instead of the page after 10 minutes without input
 * (src/services/idle.ts). The page is unmounted so its own refresh timers stop too; any mouse
 * move, touch, scroll or key brings it back with fresh data.
 */
import { useSyncExternalStore } from 'react';
import { PauseCircle } from 'lucide-react';
import { isIdle, onIdleChange } from '../services/idle.ts';
import { useT } from '../i18n/index.ts';

const subscribe = (cb: () => void) => {
  const off = onIdleChange(() => cb());
  return () => {
    off();
  };
};

/** True while the app is timed out. */
export function useIdle(): boolean {
  return useSyncExternalStore(subscribe, isIdle, () => false);
}

export function IdlePause() {
  const t = useT();
  return (
    <section
      role="status"
      className="surface-card max-w-md mx-auto mt-10 p-6 text-center space-y-3"
      style={{ color: 'var(--text-primary)' }}
    >
      <PauseCircle className="w-10 h-10 mx-auto" style={{ color: 'var(--accent-radar)' }} aria-hidden="true" />
      <h2 className="text-lg font-bold">{t('idle.title')}</h2>
      <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>{t('idle.body')}</p>
      <button type="button" className="btn-accent">{t('idle.resume')}</button>
    </section>
  );
}
