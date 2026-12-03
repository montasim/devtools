import { create } from 'zustand';

export type Theme = 'light' | 'dark';
/** Kept as a plain JSON string (not zustand's persist format) so the head script can read it before paint. */
export const THEME_KEY = 'devtools:theme';

/** Runs before paint (in <head>) so the page never flashes the wrong theme. Light unless dark was picked. */
export const themeScript = `(function(){try{document.documentElement.classList.toggle('dark',JSON.parse(localStorage.getItem('${THEME_KEY}'))==='dark')}catch(e){}})()`;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The browser's title bar (and an installed app's window) in the page's colour. */
const paintBar = (theme: Theme) =>
    document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', theme === 'dark' ? '#18181b' : '#ffffff');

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
        paintBar(next);
        set({ theme: next });
        try {
            localStorage.setItem(THEME_KEY, JSON.stringify(next));
        } catch {
            /* storage unavailable */
        }
    },
}));

/** Start mirroring the page's theme (call once in the browser). Returns the cleanup. */
export function connectTheme() {
    const theme = domTheme();
    paintBar(theme);
    useThemeStore.setState({ theme });
    return () => {};
}
