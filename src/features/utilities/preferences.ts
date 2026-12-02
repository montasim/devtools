import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, syncAcrossTabs } from '@/lib/storage';

/**
 * Settings of the generator, converter and reference pages (a page's options, a world clock's
 * cities…), kept on this device and in step across tabs. One store, a key per page.
 */
interface Store {
    values: Record<string, unknown>;
    set: (key: string, value: unknown) => void;
}

export const useUtilityPreferences = create<Store>()(
    persist(
        (set) => ({
            values: {},
            set: (key, value) => set((s) => ({ values: { ...s.values, [key]: value } })),
        }),
        {
            name: 'utility-preferences',
            storage: deviceStorage<{ values: Record<string, unknown> }>(),
            partialize: ({ values }) => ({ values }),
        },
    ),
);
syncAcrossTabs('utility-preferences', () => useUtilityPreferences.persist.rehydrate());

/** A page setting: its saved value (or the default), and a setter. */
export function usePreference<T>(key: string, fallback: T): [T, (value: T) => void] {
    const value = useUtilityPreferences((s) => s.values[key]) as T | undefined;
    const set = useUtilityPreferences((s) => s.set);
    return [value ?? fallback, (next: T) => set(key, next)];
}
