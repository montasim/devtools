import { useEffect } from 'react';

import { countVisit } from '@/server/visits.functions';

const KEY = 'devtools.counted';

const optedOut = () =>
    navigator.doNotTrack === '1' ||
    (navigator as { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

function firstThisVisit(toolId: string) {
    try {
        const seen = (sessionStorage.getItem(KEY) ?? '').split(' ');
        if (seen.includes(toolId)) return false;
        sessionStorage.setItem(KEY, [...seen, toolId].join(' ').trim());
        return true;
    } catch {
        return false;
    }
}

export function useVisitCount(toolId: string) {
    useEffect(() => {
        if (!import.meta.env.PROD || optedOut() || !firstThisVisit(toolId)) return;
        countVisit({ data: toolId }).catch(() => undefined);
    }, [toolId]);
}
