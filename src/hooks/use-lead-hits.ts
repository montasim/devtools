import { useEffect, useMemo, useState } from 'react';

import { findTool, type ToolHit } from '@/lib/catalog';
import { meaningLeads } from '@/lib/lead-tools';
import { askMeaning } from '@/lib/meaning-search';
import { useSearchMeaning } from '@/stores/search-meaning';

const PAUSE_MS = 80;
const MOST = 5;

export function useMeaningLeads(query: string) {
    const ready = useSearchMeaning((state) => state.status === 'ready');
    return useMemo(() => ready && meaningLeads(query), [ready, query]);
}

export function useLeadHits(query: string): ToolHit[] {
    const check = useSearchMeaning((state) => state.check);
    const typed = query.trim();
    const asked = useMeaningLeads(typed) ? typed : '';
    const [hits, setHits] = useState<ToolHit[]>([]);
    useEffect(() => check(), [check]);
    useEffect(() => {
        if (!asked) return;
        let live = true;
        const timer = setTimeout(() => {
            void askMeaning(asked, MOST, 'Search').then((found) => {
                if (live) setHits(found.flatMap((hit) => findTool(hit.id) ?? []));
            });
        }, PAUSE_MS);
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [asked]);
    return asked ? hits : [];
}
