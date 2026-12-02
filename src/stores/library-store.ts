import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import {
    LIBRARY_KEYS,
    type OwnedLink,
    RECENT_DAYS,
    RECENT_LIMIT,
    type RecentItem,
    type SavedItem,
} from '@/features/library/model';
import { deviceStorage, readLegacy, syncAcrossTabs } from '@/lib/storage';

type Next<T> = T | ((prev: T) => T);
const apply = <T>(next: Next<T>, prev: T) =>
    typeof next === 'function' ? (next as (p: T) => T)(prev) : next;

const newId = () =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : String(Date.now() + Math.random());

interface LibraryData {
    saved: SavedItem[];
    /** Stored recent work; readers drop items older than RECENT_DAYS. */
    recent: RecentItem[];
    /** Links you created (the links themselves live in Postgres). */
    links: OwnedLink[];
}

interface LibraryActions {
    setSaved: (next: Next<SavedItem[]>) => void;
    setRecent: (next: Next<RecentItem[]>) => void;
    setLinks: (next: Next<OwnedLink[]>) => void;
    save: (item: Omit<SavedItem, 'id' | 'createdAt'>) => SavedItem;
    /** Recent keeps the latest work per task; identical content isn't duplicated. */
    remember: (item: Omit<RecentItem, 'id' | 'createdAt'>) => void;
    addLink: (link: OwnedLink) => void;
}

/** The library before this store existed: one key per list. */
function migrate() {
    const saved = readLegacy<SavedItem[]>(LIBRARY_KEYS.saved);
    const recent = readLegacy<RecentItem[]>(LIBRARY_KEYS.recent);
    const links = readLegacy<OwnedLink[]>(LIBRARY_KEYS.links);
    if (!saved && !recent && !links) return null;
    return {
        state: { saved: saved ?? [], recent: recent ?? [], links: links ?? [] },
        keys: Object.values(LIBRARY_KEYS),
    };
}

/** The device-side library: saved items, recent work and the index of links you created. */
export const useLibraryStore = create<LibraryData & LibraryActions>()(
    persist(
        (set) => ({
            saved: [],
            recent: [],
            links: [],
            setSaved: (next) => set((s) => ({ saved: apply(next, s.saved) })),
            setRecent: (next) => set((s) => ({ recent: apply(next, s.recent) })),
            setLinks: (next) => set((s) => ({ links: apply(next, s.links) })),
            save: (item) => {
                const entry: SavedItem = { ...item, id: newId(), createdAt: Date.now() };
                set((s) => ({ saved: [entry, ...s.saved] }));
                return entry;
            },
            remember: (item) => {
                if (!item.content.trim()) return;
                const now = Date.now();
                set((s) => ({
                    recent: [
                        { ...item, id: newId(), createdAt: now },
                        ...s.recent.filter(
                            (r) =>
                                !(r.task === item.task && r.content === item.content) &&
                                r.createdAt >= now - RECENT_DAYS * 86_400_000,
                        ),
                    ].slice(0, RECENT_LIMIT),
                }));
            },
            addLink: (link) =>
                set((s) => ({ links: [link, ...s.links.filter((l) => l.code !== link.code)] })),
        }),
        {
            name: 'library',
            storage: deviceStorage<LibraryData>(migrate),
            partialize: ({ saved, recent, links }) => ({ saved, recent, links }),
        },
    ),
);

syncAcrossTabs('library', () => useLibraryStore.persist.rehydrate());
