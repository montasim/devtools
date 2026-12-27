import { useEffect, useState } from 'react';

import { findTool, type ToolHit } from '@/lib/catalog';
import { askMeaning, wantsMeaning } from '@/lib/meaning-search';
import { useSearchMeaning } from '@/stores/search-meaning';

const NONE: ToolHit[] = [];

export function useMeaningHits(query: string, skip: ToolHit[] = NONE, limit = 5, place = 'Search') {
    const status = useSearchMeaning((state) => state.status);
    const check = useSearchMeaning((state) => state.check);
    const [found, setFound] = useState<{ query: string; hits: ToolHit[] }>({
        query: '',
        hits: NONE,
    });
    useEffect(() => check(), [check]);
    const asked = status === 'ready' && wantsMeaning(query) ? query.trim() : '';
    useEffect(() => {
        if (!asked) return;
        let live = true;
        const timer = setTimeout(() => {
            void askMeaning(asked, limit + 8, place).then((hits) => {
                if (!live) return;
                setFound({
                    query: asked,
                    hits: hits.flatMap((hit) => {
                        const tool = findTool(hit.id);
                        return tool ? [tool] : [];
                    }),
                });
            });
        }, 200);
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [asked, limit, place]);
    const seen = new Set(skip.map((hit) => hit.tool.id));
    return found.query === asked && asked
        ? found.hits.filter((hit) => !seen.has(hit.tool.id)).slice(0, limit)
        : NONE;
}
