import { Moon02Icon, Sun01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { useThemeStore } from '@/stores/theme-store';

export { themeScript } from '@/stores/theme-store';

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Header button: moon in light mode, sun in dark; the icon gives a quarter turn as it swaps. */
export function ThemeToggle() {
    const theme = useThemeStore((s) => s.theme);
    const toggle = useThemeStore((s) => s.toggle);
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
