import { lazy, Suspense, type ReactNode } from 'react';
import { useView } from '../store.js';
import { LanguageButton } from '../ui/language-button.js';

const Backdrop = lazy(() => import('../scene/backdrop.js'));

/** A panel of text over the empty valley, for every screen without a city. */
export function Screen({ children }: { children: ReactNode }) {
  // The scenery needs 3D as well.
  const hasScenery = useView((view) => view.mode === 'city');
  return (
    <div className="relative h-full">
      <div className="absolute inset-0">
        {hasScenery && (
          <Suspense fallback={null}>
            <Backdrop />
          </Suspense>
        )}
      </div>
      <main className="absolute inset-0 flex overflow-y-auto p-6">
        <div className="m-auto grid w-full max-w-lg gap-4">{children}</div>
      </main>
      <div className="absolute top-4 right-6">
        <LanguageButton />
      </div>
    </div>
  );
}
