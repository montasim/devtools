import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage, followOtherTabs, legacyItem } from '@/stores/device-storage';

export type Theme = 'system' | 'light' | 'dark';

export const THEME_STORE = 'devtools.theme';

type ThemeState = { theme: Theme; setTheme: (theme: Theme) => void };

function legacyTheme(): { theme: Theme } | null {
    const saved = legacyItem('theme');
    return saved === 'light' || saved === 'dark' ? { theme: saved } : null;
}

export const useThemeStore = create<ThemeState>()(
    persist(
        (set) => ({
            theme: 'system',
            setTheme: (theme) => set({ theme }),
        }),
        {
            name: THEME_STORE,
            storage: deviceStorage<Pick<ThemeState, 'theme'>>(legacyTheme),
            partialize: (state) => ({ theme: state.theme }),
        },
    ),
);

followOtherTabs(THEME_STORE, useThemeStore.persist.rehydrate);
