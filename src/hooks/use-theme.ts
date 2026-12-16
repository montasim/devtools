import { useEffect } from 'react';

import { useThemeStore, type Theme } from '@/stores/theme';

export type { Theme };

const NEXT: Record<Theme, Theme> = { system: 'light', light: 'dark', dark: 'system' };

function apply(theme: Theme) {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = theme === 'system' ? (dark ? 'dark' : 'light') : theme;
}

export function useTheme() {
    const theme = useThemeStore((state) => state.theme);
    const set = useThemeStore((state) => state.setTheme);
    useEffect(() => {
        apply(useThemeStore.getState().theme);
        const media = window.matchMedia('(prefers-color-scheme: dark)');
        const follow = () => apply(useThemeStore.getState().theme);
        media.addEventListener('change', follow);
        return () => media.removeEventListener('change', follow);
    }, [theme]);
    return { theme, cycle: () => set(NEXT[useThemeStore.getState().theme]), set };
}
