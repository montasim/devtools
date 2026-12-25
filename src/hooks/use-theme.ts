import { useEffect } from 'react';

import { noteSettingChange } from '@/stores/settings-history';
import { useThemeStore, type Theme } from '@/stores/theme';

export type { Theme };

const NEXT: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };

const LABELS: Record<Theme, string> = { system: 'System', light: 'Light', dark: 'Dark' };

function change(theme: Theme) {
    const before = useThemeStore.getState().theme;
    useThemeStore.getState().setTheme(theme);
    noteSettingChange('Appearance: Theme', LABELS[before], LABELS[theme]);
}

function apply(theme: Theme) {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = theme === 'system' ? (dark ? 'dark' : 'light') : theme;
}

export function useTheme() {
    const theme = useThemeStore((state) => state.theme);
    useEffect(() => {
        apply(useThemeStore.getState().theme);
        const media = window.matchMedia('(prefers-color-scheme: dark)');
        const follow = () => apply(useThemeStore.getState().theme);
        media.addEventListener('change', follow);
        return () => media.removeEventListener('change', follow);
    }, [theme]);
    return { theme, cycle: () => change(NEXT[useThemeStore.getState().theme]), set: change };
}
