import { Moon02Icon, Sun01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    createContext,
    type ReactNode,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useSyncExternalStore,
} from 'react';

import { Button } from '@/components/ui/button';

type Theme = 'light' | 'dark';
const KEY = 'devtools:theme';

/** Runs before paint (in <head>) so the page never flashes the wrong theme. */
export const themeScript = `(function(){try{var t=JSON.parse(localStorage.getItem('${KEY}'));var d=t?t==='dark':matchMedia('(prefers-color-scheme: dark)').matches;document.documentElement.classList.toggle('dark',d)}catch(e){}})()`;

const ThemeContext = createContext<{ theme: Theme; toggle: () => void } | null>(null);

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function storedTheme(): Theme | null {
    try {
        const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
        return v === 'dark' || v === 'light' ? v : null;
    } catch {
        return null;
    }
}

/** The theme is the `dark` class on <html> (set before paint by themeScript); watch it like a store. */
function subscribeToTheme(onChange: () => void) {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
}
const readTheme = (): Theme =>
    document.documentElement.classList.contains('dark') ? 'dark' : 'light';

export function ThemeProvider({ children }: { children: ReactNode }) {
    const theme = useSyncExternalStore(subscribeToTheme, readTheme, (): Theme => 'light');

    // Until a theme is picked, follow the system setting (prototype: 'system')
    useEffect(() => {
        const mq = matchMedia('(prefers-color-scheme: dark)');
        const onChange = () => {
            if (!storedTheme()) document.documentElement.classList.toggle('dark', mq.matches);
        };
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, []);

    const toggle = useCallback(() => {
        const next: Theme = theme === 'dark' ? 'light' : 'dark';
        const root = document.documentElement;
        // Cross-fade colours for a moment instead of snapping (skipped with reduced motion)
        if (!reducedMotion()) {
            root.classList.add('theme-fade');
            window.setTimeout(() => root.classList.remove('theme-fade'), 400);
        }
        root.classList.toggle('dark', next === 'dark');
        try {
            localStorage.setItem(KEY, JSON.stringify(next));
        } catch {
            /* storage unavailable */
        }
    }, [theme]);

    return <ThemeContext.Provider value={{ theme, toggle }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
    const ctx = useContext(ThemeContext);
    if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
    return ctx;
}

/** Header button: moon in light mode, sun in dark; the icon gives a quarter turn as it swaps. */
export function ThemeToggle() {
    const { theme, toggle } = useTheme();
    const iconRef = useRef<SVGSVGElement>(null);
    const turned = useRef(false);

    useEffect(() => {
        if (!turned.current) return;
        turned.current = false;
        if (reducedMotion()) return;
        iconRef.current?.animate(
            [
                { transform: 'rotate(-90deg) scale(.6)', opacity: 0 },
                { transform: 'none', opacity: 1 },
            ],
            {
                duration: 350,
                easing: 'cubic-bezier(.22,1,.36,1)',
            },
        );
    }, [theme]);

    return (
        <Button
            variant="ghost"
            size="icon"
            title="Switch theme"
            onClick={() => {
                turned.current = true;
                toggle();
            }}
        >
            <HugeiconsIcon
                ref={iconRef}
                icon={theme === 'dark' ? Sun01Icon : Moon02Icon}
                size={18}
                className="hint-scale"
            />
            <span className="sr-only">{theme === 'dark' ? 'Light mode' : 'Dark mode'}</span>
        </Button>
    );
}
