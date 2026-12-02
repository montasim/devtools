import { useSyncExternalStore } from 'react';

const noop = () => () => {};
const readHost = () => window.location.host;

/**
 * This site's host (e.g. "devtools.example.com"). The server renders '' and the browser fills it in
 * right after hydration — without the mismatch a `typeof window` check while rendering would cause.
 */
export function useHost(): string {
    return useSyncExternalStore(noop, readHost, () => '');
}
