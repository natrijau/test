import { useEffect, useState } from 'react';

/**
 * Hook sous-jacent réutilisable pour observer une media query.
 * SSR-safe : retourne `false` côté serveur, se synchronise au montage.
 */
export function useMediaQuery(query: string): boolean {
  const get = () =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false;

  const [matches, setMatches] = useState<boolean>(get);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia(query);
    const handler = (e: MediaQueryListEvent | MediaQueryList) => setMatches(e.matches);
    handler(mql);
    // Safari < 14 fallback
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', handler as (e: MediaQueryListEvent) => void);
      return () => mql.removeEventListener('change', handler as (e: MediaQueryListEvent) => void);
    } else {
      // @ts-expect-error legacy API
      mql.addListener(handler);
      // @ts-expect-error legacy API
      return () => mql.removeListener(handler);
    }
  }, [query]);

  return matches;
}

/** Largeur jusqu'à 760px : tablette et mobile. */
export function useIsMobile(): boolean {
  return useMediaQuery('(max-width: 760px)');
}

/** Téléphone strict (≤ 480px). */
export function useIsPhone(): boolean {
  return useMediaQuery('(max-width: 480px)');
}

/** Appareil à pointage fin (souris) ? Pratique pour désactiver des hovers au touch. */
export function useHasHover(): boolean {
  return useMediaQuery('(hover: hover) and (pointer: fine)');
}
