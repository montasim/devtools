import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.tool-history';
const LEGACY_PREFIX = 'tool-history:';

type ToolHistoryState = {
    texts: Record<string, string>;
    write: (key: string, text: string) => void;
};

function legacyHistories() {
    try {
        const texts = Object.fromEntries(
            Object.keys(localStorage).flatMap((name) => {
                const text = name.startsWith(LEGACY_PREFIX) ? localStorage.getItem(name) : null;
                return text === null ? [] : [[name.slice(LEGACY_PREFIX.length), text]];
            }),
        );
        return Object.keys(texts).length ? { texts } : null;
    } catch {
        return null;
    }
}

export const useToolHistoryStore = create<ToolHistoryState>()(
    persist(
        (set) => ({
            texts: {},
            write: (key, text) => set((state) => ({ texts: { ...state.texts, [key]: text } })),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<ToolHistoryState, 'texts'>>(legacyHistories),
            partialize: (state) => ({ texts: state.texts }),
        },
    ),
);

followOtherTabs(NAME, useToolHistoryStore.persist.rehydrate);
