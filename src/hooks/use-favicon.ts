import { useEffect } from 'react';

import { motionAllowed } from '@/lib/appearance';
import { faviconFrame } from '@/lib/favicon';

const BLINK_MS = 500;

export function useFavicon() {
    useEffect(() => {
        const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
        if (!link) return;
        const original = link.getAttribute('href') ?? '';
        let cursor = true;
        let shown = '';
        const tick = () => {
            cursor = motionAllowed() ? !cursor : true;
            const accent = document.documentElement.style.getPropertyValue('--accent-colour');
            const frame = faviconFrame(accent, cursor);
            if (frame !== shown) link.href = shown = frame;
        };
        tick();
        const timer = window.setInterval(tick, BLINK_MS);
        return () => {
            window.clearInterval(timer);
            link.setAttribute('href', original);
        };
    }, []);
}
