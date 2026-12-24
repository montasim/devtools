import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs, legacyItem } from '@/stores/device-storage';

const NAME = 'devtools.shortcuts';

export type Overrides = Record<string, string[][]>;

type ShortcutsState = {
    overrides: Overrides;
    save: (label: string, keys: string[][]) => void;
    reset: (label: string) => void;
    resetAll: () => void;
};

export function parseOverrides(raw: string | null): Overrides {
    try {
        const value: unknown = JSON.parse(raw ?? '{}');
        if (!value || typeof value !== 'object') return {};
        return Object.fromEntries(
            Object.entries(value).filter(
                ([, groups]) =>
                    Array.isArray(groups) &&
                    groups.length &&
                    groups.every(
                        (keys) =>
                            Array.isArray(keys) &&
                            keys.length &&
                            keys.every((key) => typeof key === 'string' && key.length),
                    ),
            ),
        );
    } catch {
        return {};
    }
}

function legacyOverrides() {
    const raw = legacyItem('devtools.shortcut-bindings');
    return raw === null ? null : { overrides: parseOverrides(raw) };
}

export const useShortcutsStore = create<ShortcutsState>()(
    persist(
        (set) => ({
            overrides: {},
            save: (label, keys) =>
                set((state) => ({ overrides: { ...state.overrides, [label]: keys } })),
            reset: (label) =>
                set((state) => ({
                    overrides: Object.fromEntries(
                        Object.entries(state.overrides).filter(([name]) => name !== label),
                    ),
                })),
            resetAll: () => set({ overrides: {} }),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<ShortcutsState, 'overrides'>>(legacyOverrides),
            partialize: (state) => ({ overrides: state.overrides }),
            merge: (saved, current) => ({
                ...current,
                overrides: parseOverrides(
                    JSON.stringify((saved as Partial<ShortcutsState> | undefined)?.overrides ?? {}),
                ),
            }),
        },
    ),
);

followOtherTabs(NAME, useShortcutsStore.persist.rehydrate);

console.assert(parseOverrides('{"a":[["⌘","K"]],"b":[[]],"c":1}').a?.length === 1, 'keeps good');
console.assert(Object.keys(parseOverrides('{"b":[[]],"c":1}')).length === 0, 'drops bad bindings');
