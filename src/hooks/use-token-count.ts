import { useEffect, useState } from 'react';

import { countTokens } from '@/tools/text/token-counter';

export function useTokenCount(text: string) {
    const [counted, setCounted] = useState<{ text: string; count: number } | null>(null);
    useEffect(() => {
        if (!text) return;
        let live = true;
        void countTokens(text).then((count) => {
            if (live) setCounted({ text, count });
        });
        return () => {
            live = false;
        };
    }, [text]);
    return counted?.text === text ? counted.count : null;
}

export const tokenLabel = (count: number | null) =>
    count === null ? '' : ` · ${count.toLocaleString()} ${count === 1 ? 'token' : 'tokens'}`;

console.assert(tokenLabel(1) === ' · 1 token' && tokenLabel(null) === '', 'tokenLabel');
