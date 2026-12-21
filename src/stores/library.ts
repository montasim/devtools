import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { RECENT_ITEMS, SAVED_ITEMS, type LibraryItem } from '@/components/app-pages/library-data';
import { deviceStorage, followOtherTabs } from '@/stores/device-storage';
import { useSettingsStore } from '@/stores/settings';

const NAME = 'devtools.library';
const MAX_ITEMS = 200;
const CLEARED = 'Storage: Library';

type Items = LibraryItem[] | ((items: LibraryItem[]) => LibraryItem[]);

type LibraryState = {
    saved: LibraryItem[];
    recent: LibraryItem[];
    setSaved: (next: Items) => void;
    setRecent: (next: Items) => void;
    save: (item: LibraryItem) => void;
    remember: (item: LibraryItem) => void;
    addAll: (items: LibraryItem[]) => number;
    clear: () => void;
};

const apply = (next: Items, items: LibraryItem[]) =>
    (typeof next === 'function' ? next(items) : next).slice(0, MAX_ITEMS);

function forgetCleared() {
    const { changes } = useSettingsStore.getState();
    if (!(CLEARED in changes)) return;
    useSettingsStore.setState({
        changes: Object.fromEntries(Object.entries(changes).filter(([key]) => key !== CLEARED)),
    });
}

export function isLibraryItem(value: unknown): value is LibraryItem {
    if (!value || typeof value !== 'object') return false;
    const item = value as Record<string, unknown>;
    return (
        ['title', 'tool', 'detail', 'day', 'time', 'size', 'kind'].every(
            (key) => typeof item[key] === 'string',
        ) &&
        Array.isArray(item.preview) &&
        item.preview.every((line) => typeof line === 'string')
    );
}

console.assert(isLibraryItem(SAVED_ITEMS[0]), 'a sample item is a Library item');
console.assert(!isLibraryItem({ title: 'x' }), 'a partial item is not');

const SAMPLES = new Set([...SAVED_ITEMS, ...RECENT_ITEMS].map((item) => JSON.stringify(item)));

const real = (items: LibraryItem[] = []) =>
    items.filter((item) => !SAMPLES.has(JSON.stringify(item)));

function withoutSamples(stored: Pick<LibraryState, 'saved' | 'recent'>) {
    return { saved: real(stored.saved), recent: real(stored.recent) };
}

console.assert(
    withoutSamples({ saved: [...SAVED_ITEMS], recent: [...RECENT_ITEMS] }).saved.length === 0,
    'the old sample items are cleared from a stored Library',
);

const workOf = (item: LibraryItem) => item.reopen?.toolId ?? item.tool;

export const useLibraryStore = create<LibraryState>()(
    persist(
        (set, get) => ({
            saved: [],
            recent: [],
            setSaved: (next) => set((state) => ({ saved: apply(next, state.saved) })),
            setRecent: (next) => set((state) => ({ recent: apply(next, state.recent) })),
            save: (item) => {
                forgetCleared();
                set((state) => ({
                    saved: [item, ...state.saved.filter((one) => one.title !== item.title)].slice(
                        0,
                        MAX_ITEMS,
                    ),
                }));
            },
            remember: (item) =>
                set((state) => ({
                    recent: [
                        item,
                        ...state.recent.filter((one) => workOf(one) !== workOf(item)),
                    ].slice(0, MAX_ITEMS),
                })),
            addAll: (items) => {
                const known = new Set(get().saved.map((one) => one.title));
                const fresh = items.filter((one) => !known.has(one.title));
                if (fresh.length) forgetCleared();
                set((state) => ({ saved: [...fresh, ...state.saved].slice(0, MAX_ITEMS) }));
                return fresh.length;
            },
            clear: () => set({ saved: [], recent: [] }),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<LibraryState, 'saved' | 'recent'>>(),
            partialize: (state) => ({ saved: state.saved, recent: state.recent }),
            version: 1,
            migrate: (stored) => withoutSamples(stored as Pick<LibraryState, 'saved' | 'recent'>),
        },
    ),
);

followOtherTabs(NAME, useLibraryStore.persist.rehydrate);
