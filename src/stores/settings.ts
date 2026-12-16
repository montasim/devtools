import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.settings';

export type SettingValue = string | boolean | string[];

type SettingsState = {
    changes: Record<string, SettingValue>;
    patch: (changes: Record<string, SettingValue>) => void;
};

export const useSettingsStore = create<SettingsState>()(
    persist(
        (set) => ({
            changes: {},
            patch: (changes) => set((state) => ({ changes: { ...state.changes, ...changes } })),
        }),
        {
            name: NAME,
            storage: deviceStorage<Pick<SettingsState, 'changes'>>(),
            partialize: (state) => ({ changes: state.changes }),
        },
    ),
);

followOtherTabs(NAME, useSettingsStore.persist.rehydrate);
