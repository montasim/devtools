import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';
import type { SettingValue } from '@/stores/settings';

const NAME = 'devtools.settings-history';
const MAX_CHANGES = 100;
const PICKING_MS = 2000;

export type SettingChange = {
    id: string;
    key: string;
    from?: SettingValue;
    to?: SettingValue;
    at: number;
};

type SettingsHistoryState = {
    changes: SettingChange[];
    add: (change: Omit<SettingChange, 'id' | 'at'>) => void;
};

export function withChange(
    changes: SettingChange[],
    change: Omit<SettingChange, 'id' | 'at'>,
    at: number,
) {
    if (String(change.from) === String(change.to)) return changes;
    const [last, ...older] = changes;
    const picking =
        last?.key === change.key && at - last.at < PICKING_MS && String(change.to).startsWith('#');
    if (picking) return withChange(older, { ...change, from: last.from }, at);
    return [{ ...change, at, id: `${at}-${change.key}` }, ...changes].slice(0, MAX_CHANGES);
}

console.assert(
    withChange(
        withChange([], { key: 'a', from: '#1', to: '#2' }, 1),
        { key: 'a', from: '#2', to: '#3' },
        9,
    )
        .map((change) => `${String(change.from)}${String(change.to)}`)
        .join() === '#1#3',
    'dragging in a color picker is one change',
);

console.assert(
    withChange([], { key: 'a', from: 'x', to: 'x' }, 1).length === 0 &&
        withChange([], { key: 'a', from: true, to: false }, 1)[0]?.to === false,
    'only a real change of a setting is listed',
);

export const useSettingsHistoryStore = create<SettingsHistoryState>()(
    persist(
        (set) => ({
            changes: [],
            add: (change) =>
                set((state) => ({ changes: withChange(state.changes, change, Date.now()) })),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<SettingsHistoryState, 'changes'>>(),
            partialize: (state) => ({ changes: state.changes }),
        },
    ),
);

followOtherTabs(NAME, useSettingsHistoryStore.persist.rehydrate);

export function noteSettingChange(key: string, from?: SettingValue, to?: SettingValue) {
    useSettingsHistoryStore.getState().add({ key, from, to });
}
