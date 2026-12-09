import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, syncAcrossTabs } from '@/lib/storage';

/**
 * How much search by meaning has helped, for Settings: counts and dates only, kept in this
 * browser. What was typed is never stored.
 */
interface Usage {
    /** ⌘K searches made while the model was ready (one per opening with something typed). */
    total: number;
    /** ⌘K searches no tool name matched, where "By meaning" showed tools. */
    searches: number;
    /** Tools opened from "By meaning". */
    opened: number;
    since?: number;
    lastUsed?: number;
}

const EMPTY: Usage = { total: 0, searches: 0, opened: 0 };

export const useModelUsage = create<
    Usage & { record: (kind: 'typed' | 'search' | 'open') => void; reset: () => void }
>()(
    persist(
        (set) => ({
            ...EMPTY,
            record: (kind) =>
                set((s) => ({
                    total: (s.total ?? 0) + (kind === 'typed' ? 1 : 0),
                    searches: s.searches + (kind === 'search' ? 1 : 0),
                    opened: s.opened + (kind === 'open' ? 1 : 0),
                    since: s.since ?? Date.now(),
                    lastUsed: Date.now(),
                })),
            reset: () => set({ ...EMPTY, since: undefined, lastUsed: undefined }),
        }),
        {
            name: 'search-model-usage',
            storage: deviceStorage<Usage>(),
            partialize: ({ total, searches, opened, since, lastUsed }) => ({
                total,
                searches,
                opened,
                since,
                lastUsed,
            }),
        },
    ),
);
syncAcrossTabs('search-model-usage', () => useModelUsage.persist.rehydrate());
