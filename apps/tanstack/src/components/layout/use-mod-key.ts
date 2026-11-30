import { useSyncExternalStore } from 'react';

const noop = () => () => {};
const isApple = () => /Mac|iPhone|iPad/.test(navigator.platform);

/** The modifier key label for this platform: ⌘ on Mac/iPhone/iPad, Ctrl elsewhere (prototype `data-mod`). */
export function useModKey(): string {
    // The platform never changes, so there is nothing to subscribe to; the server renders "Ctrl"
    return useSyncExternalStore(noop, isApple, () => false) ? '⌘' : 'Ctrl';
}
