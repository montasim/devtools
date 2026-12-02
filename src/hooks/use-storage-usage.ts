import { useSyncExternalStore } from 'react';

import { storageUsage } from '@/lib/storage';
import { useLibraryStore } from '@/stores/library-store';
import { useWorkspaceStore } from '@/stores/workspace-store';

/**
 * Re-measure when a saved store changes (or another tab writes). The stores save right after they
 * notify, so the measurement waits a moment for the write.
 */
function subscribe(onChange: () => void) {
    const later = () => queueMicrotask(onChange);
    const offWorkspace = useWorkspaceStore.subscribe(later);
    const offLibrary = useLibraryStore.subscribe(later);
    window.addEventListener('storage', onChange);
    return () => {
        offWorkspace();
        offLibrary();
        window.removeEventListener('storage', onChange);
    };
}

/** Bytes this app keeps in localStorage, kept current as it changes (0 on the server). */
export function useStorageUsage(): number {
    return useSyncExternalStore(subscribe, storageUsage, () => 0);
}
