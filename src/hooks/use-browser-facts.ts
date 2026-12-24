import { useEffect, useState } from 'react';

import { browserEntries } from '@/lib/browser-facts';
import type { RefEntry } from '@/tools/dev-ref/reference';

const WINDOW_EVENTS = ['resize', 'online', 'offline', 'languagechange'];
const MEDIA = [
    '(prefers-color-scheme: dark)',
    '(prefers-reduced-motion: reduce)',
    '(prefers-contrast: more)',
    '(pointer: coarse)',
    '(orientation: portrait)',
];

export function useBrowserFacts(enabled: boolean) {
    const [facts, setFacts] = useState<RefEntry[]>();
    useEffect(() => {
        if (!enabled) return;
        let latest = 0;
        let timer = 0;
        const read = () => {
            const turn = (latest += 1);
            void browserEntries().then((entries) => {
                if (turn === latest) setFacts(entries);
            });
        };
        const soon = () => {
            window.clearTimeout(timer);
            timer = window.setTimeout(read, 150);
        };
        const queries = MEDIA.map((query) => window.matchMedia(query));
        read();
        WINDOW_EVENTS.forEach((name) => window.addEventListener(name, soon));
        queries.forEach((query) => query.addEventListener('change', soon));
        return () => {
            latest = -1;
            window.clearTimeout(timer);
            WINDOW_EVENTS.forEach((name) => window.removeEventListener(name, soon));
            queries.forEach((query) => query.removeEventListener('change', soon));
        };
    }, [enabled]);
    return facts;
}
