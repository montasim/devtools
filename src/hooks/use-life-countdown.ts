import { useEffect, useState } from 'react';

import { useNow } from '@/hooks/use-timer-view';
import type { ToolValue } from '@/hooks/use-tool-values';
import {
    isOwnEstimate,
    lifeCountdown,
    loadLifeTables,
    SAMPLE_TABLES,
    type LifeTables,
} from '@/lib/life-countdown';

const SAMPLE = { birth: '1990-01-01', asOf: '2026-01-01' };

export function useLifeCountdown(values: Record<string, ToolValue | undefined>) {
    const now = useNow(1000, 0);
    const [tables, setTables] = useState<LifeTables>();
    const [failed, setFailed] = useState(false);
    useEffect(() => {
        loadLifeTables().then(setTables, () => setFailed(true));
    }, []);
    const own = isOwnEstimate(values);
    if (failed && !own)
        return {
            result: {
                value: '—',
                detail: 'The life tables didn’t load. Check your connection and reload the page, or use your own estimate.',
            },
            waiting: false,
        };
    if (!now || !(own || tables)) return { ...lifeCountdown(SAMPLE, SAMPLE_TABLES), waiting: true };
    const wall = now - new Date(now).getTimezoneOffset() * 60_000;
    const live = !String(values.asOf ?? '').trim();
    return { ...lifeCountdown(values, tables ?? {}, live ? wall : undefined), waiting: false };
}
