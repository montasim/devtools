import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { parseList } from '@/lib/stored-list';
import { deviceStorage, followOtherTabs, legacyItem } from '@/stores/device-storage';

const NAME = 'devtools.lists';
const MAX = 50;
const LEGACY_KEYS = ['favourite-tools', 'pinned-chats'];

type Lists = Record<string, string[]>;

type ListsState = {
    lists: Lists;
    write: (key: string, ids: string[]) => void;
};

function legacyLists() {
    const lists: Lists = Object.fromEntries(
        LEGACY_KEYS.flatMap((key) => {
            const text = legacyItem(key);
            return text === null ? [] : [[key, parseList(text)]];
        }),
    );
    return Object.keys(lists).length ? { lists } : null;
}

export const useListsStore = create<ListsState>()(
    persist(
        (set) => ({
            lists: {},
            write: (key, ids) =>
                set((state) => ({ lists: { ...state.lists, [key]: ids.slice(-MAX) } })),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<ListsState, 'lists'>>(legacyLists),
            partialize: (state) => ({ lists: state.lists }),
        },
    ),
);

followOtherTabs(NAME, useListsStore.persist.rehydrate);
