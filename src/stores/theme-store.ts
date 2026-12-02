import { create } from 'zustand';

export type Theme = 'light' | 'dark';
/** Kept as a plain JSON string (not zustand's persist format) so the head script can read it before paint. */
export const THEME_KEY = 'devtools:theme';

/** Runs before paint (in <head>) so the page never flashes the wrong theme. */
export const themeScript = `(function(){try{var t=JSON.parse(localStorage.getItem('${THEME_KEY}'));var d=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d)}catch(e){}})()`;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function storedTheme(): Theme | null {
    try {
        const v: unknown = JSON.parse(localStorage.getItem(THEME_KEY) ?? 'null');
        return v === 'dark' || v === 'light' ? v : null;
    } catch {
        return null;
    }
}

const domTheme = (): Theme =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light';

interface ThemeState {
    /** 'light' on the server and first paint; the real theme right after (see connectTheme). */
    theme: Theme;
    toggle: () => void;
}

/** The theme is the `dark` class on <html> (set before paint by themeScript); this store mirrors it. */
export const useThemeStore = create<ThemeState>()((set, get) => ({
    theme: 'light',
    toggle: () => {
        const next: Theme = get().theme === 'dark' ? 'light' : 'dark';
        const root = document.documentElement;
        // Cross-fade colours for a moment instead of snapping (skipped with reduced motion)
        if (!reducedMotion()) {
            root.classList.add('theme-fade');
            window.setTimeout(() => root.classList.remove('theme-fade'), 400);
        }
        root.classList.toggle('dark', next === 'dark');
        set({ theme: next });
        try {
            localStorage.setItem(THEME_KEY, JSON.stringify(next));
        } catch {
            /* storage unavailable */
        }
    },
}));

/**
 * Start mirroring the page's theme (call once in the browser): read it now, and until a theme is
 * picked follow the system setting. Returns the cleanup.
 */
export function connectTheme() {
    useThemeStore.setState({ theme: domTheme() });
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
        if (storedTheme()) return;
        document.documentElement.classList.toggle('dark', mq.matches);
        useThemeStore.setState({ theme: domTheme() });
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
}
