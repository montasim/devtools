import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';

import { useNow } from '@/hooks/use-now';
import { useLibraryStore } from '@/stores/library-store';

import { RECENT_DAYS } from './model';

/** The device-side library (the library store), with Recent limited to the last 7 days. */
export function useLibrary() {
    const lib = useLibraryStore(
        useShallow((s) => ({
            saved: s.saved,
            storedRecent: s.recent,
            links: s.links,
            setSaved: s.setSaved,
            setRecent: s.setRecent,
            setLinks: s.setLinks,
            save: s.save,
            remember: s.remember,
            addLink: s.addLink,
        })),
    );
    const now = useNow();
    const { storedRecent, ...rest } = lib;
    const recent = useMemo(
        () =>
            now
                ? storedRecent.filter((r) => r.createdAt >= now - RECENT_DAYS * 86_400_000)
                : storedRecent,
        [storedRecent, now],
    );
    return { ...rest, recent };
}
