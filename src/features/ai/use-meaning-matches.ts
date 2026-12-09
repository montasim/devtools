import { useEffect, useState } from 'react';

import {
    checkSearchModel,
    rankByMeaning,
    type SearchItem,
    useSearchModel,
} from './semantic-search';

const MIN = 0.3;
const SPREAD = 0.15;
const NONE = new Set<string>();

/**
 * Ids of the items close in meaning to the query, when the search model is on this device (it is
 * never downloaded from here). Empty while it isn't, or for queries shorter than 3 letters.
 */
export function useMeaningMatches(query: string, items: SearchItem[]): Set<string> {
    const status = useSearchModel((s) => s.status);
    const [found, setFound] = useState({ query: '', items, ids: NONE });
    useEffect(() => {
        void checkSearchModel({ warm: true });
    }, []);

    const text = query.trim();
    useEffect(() => {
        if (status !== 'ready' || text.length < 3 || !items.length) return;
        let live = true;
        const t = setTimeout(() => {
            void rankByMeaning(text, items).then((hits) => {
                if (!live) return;
                const best = Math.max(0, ...hits.map((h) => h.score));
                const floor = Math.max(MIN, best - SPREAD);
                setFound({
                    query: text,
                    items,
                    ids: new Set(hits.filter((h) => h.score >= floor).map((h) => h.id)),
                });
            });
        }, 250);
        return () => {
            live = false;
            clearTimeout(t);
        };
    }, [status, text, items]);

    return status === 'ready' && found.query === text && found.items === items ? found.ids : NONE;
}
