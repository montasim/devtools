import { useSyncExternalStore } from 'react';

/** Whether a media query matches now, following it as the window changes (false on the server). */
export function useMediaQuery(query: string): boolean {
    return useSyncExternalStore(
        (change) => {
            const list = window.matchMedia(query);
            list.addEventListener('change', change);
            return () => list.removeEventListener('change', change);
        },
        () => window.matchMedia(query).matches,
        () => false,
    );
}

/** The spec's three frames: phone below 768 px, tablet below 1024 px, desktop above. */
export const usePhone = () => useMediaQuery('(max-width: 47.99rem)');
export const useTablet = () => useMediaQuery('(min-width: 48rem) and (max-width: 63.99rem)');
