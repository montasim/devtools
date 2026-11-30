import { useSyncExternalStore } from 'react';

import { storage } from '@/lib/storage';

/** Re-read whenever this app writes to storage (or another tab does). */
function subscribe(onChange: () => void) {
    window.addEventListener('devtools-storage', onChange);
    window.addEventListener('storage', onChange);
    return () => {
        window.removeEventListener('devtools-storage', onChange);
        window.removeEventListener('storage', onChange);
    };
}

/** Bytes this app keeps in localStorage, kept current as it changes (0 on the server). */
export function useStorageUsage(): number {
    return useSyncExternalStore(subscribe, storage.usage, () => 0);
}
