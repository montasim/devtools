import { useServerFn } from '@tanstack/react-start';
import { useEffect, useState } from 'react';

import { getLinkStats } from '@/features/share/share.functions';

export interface LinkStat {
    code: string;
    views: number;
    /** Opens on each of the last 7 days, oldest first. */
    days?: number[];
    state: 'live' | 'expired' | 'revoked';
    expiresAt: string | null;
}

const EMPTY = new Map<string, LinkStat>();

/** Live views/state for the links you created, fetched once per change in the list of codes. */
export function useLinkStats(codes: string[]) {
    const fetchStats = useServerFn(getLinkStats);
    const [stats, setStats] = useState<Map<string, LinkStat> | null>(null);
    const key = codes.join(',');

    useEffect(() => {
        if (!key) return;
        let alive = true;
        fetchStats({ data: { codes: key.split(',') } })
            .then((rows) => alive && setStats(new Map(rows.map((r) => [r.code, r as LinkStat]))))
            .catch(() => alive && setStats(new Map()));
        return () => {
            alive = false;
        };
    }, [key, fetchStats]);

    return key ? stats : EMPTY;
}
