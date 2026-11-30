import { useCallback, useMemo } from 'react';

import { useNow } from '@/hooks/use-now';
import { useStoredState } from '@/hooks/use-stored-state';

import {
    LIBRARY_KEYS,
    type OwnedLink,
    RECENT_DAYS,
    RECENT_LIMIT,
    type RecentItem,
    type SavedItem,
} from './model';

const newId = () =>
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : String(Date.now() + Math.random());

/** The device-side library: saved items, recent work and the index of links you created. */
export function useLibrary() {
    const [saved, setSaved] = useStoredState<SavedItem[]>(LIBRARY_KEYS.saved, []);
    const [storedRecent, setRecent] = useStoredState<RecentItem[]>(LIBRARY_KEYS.recent, []);
    // Recent work is kept for 7 days
    const now = useNow();
    const recent = useMemo(
        () =>
            now
                ? storedRecent.filter((r) => r.createdAt >= now - RECENT_DAYS * 86_400_000)
                : storedRecent,
        [storedRecent, now],
    );
    const [links, setLinks] = useStoredState<OwnedLink[]>(LIBRARY_KEYS.links, []);

    const save = useCallback(
        (item: Omit<SavedItem, 'id' | 'createdAt'>) => {
            const entry: SavedItem = { ...item, id: newId(), createdAt: Date.now() };
            setSaved((list) => [entry, ...list]);
            return entry;
        },
        [setSaved],
    );

    /** Recent keeps the latest work per task; identical content isn't duplicated. */
    const remember = useCallback(
        (item: Omit<RecentItem, 'id' | 'createdAt'>) => {
            if (!item.content.trim()) return;
            setRecent((list) =>
                [
                    { ...item, id: newId(), createdAt: Date.now() },
                    ...list.filter(
                        (r) =>
                            !(r.task === item.task && r.content === item.content) &&
                            r.createdAt >= Date.now() - RECENT_DAYS * 86_400_000,
                    ),
                ].slice(0, RECENT_LIMIT),
            );
        },
        [setRecent],
    );

    const addLink = useCallback(
        (link: OwnedLink) =>
            setLinks((list) => [link, ...list.filter((l) => l.code !== link.code)]),
        [setLinks],
    );

    return { saved, setSaved, recent, setRecent, links, setLinks, save, remember, addLink };
}
