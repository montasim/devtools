import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs } from '@/stores/device-storage';

const NAME = 'devtools.settings';

export type SettingValue = string | boolean | string[];

type SettingsState = {
    changes: Record<string, SettingValue>;
    patch: (changes: Record<string, SettingValue>) => void;
};

const RENAMED: Record<string, string> = {
    'Appearance: Accent colour': 'Appearance: Accent color',
    'Appearance: Group colours': 'Appearance: Group colors',
};

const withNewNames = (changes: Record<string, SettingValue> = {}) =>
    Object.fromEntries(Object.entries(changes).map(([key, value]) => [RENAMED[key] ?? key, value]));

console.assert(
    withNewNames({ 'Appearance: Accent colour': '#3e63dd' })['Appearance: Accent color'] ===
        '#3e63dd',
    'a setting saved under its old label is kept',
);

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
            merge: (stored, state) => ({
                ...state,
                changes: withNewNames((stored as Partial<SettingsState> | undefined)?.changes),
            }),
        },
    ),
);

followOtherTabs(NAME, useSettingsStore.persist.rehydrate);

export function readSetting<T extends SettingValue>(key: string, fallback: T): T {
    const value = useSettingsStore.getState().changes[key];
    return (value ?? fallback) as T;
}

export const ASSISTANT_NAMES = ['ChatGPT', 'Claude', 'Gemini'];
export const WORK_WITH_KEY = 'AI workspace: Work with';

export const askBeforeDownload = () =>
    readSetting<SettingValue>('AI models: Ask before every download', true) !== false;

export function useSetting<T extends SettingValue>(key: string, fallback: T): T {
    return useSettingsStore((state) => (state.changes[key] ?? fallback) as T);
}
