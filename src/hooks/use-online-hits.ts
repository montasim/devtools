import { useEffect, useState } from 'react';

import { findTool, type ToolHit } from '@/lib/catalog';
import { wantsMeaning } from '@/lib/meaning-search';
import { askOnline, modelReads, useOnlineAi, useOnlineOn } from '@/stores/online-ai';
import { useSearchMeaning } from '@/stores/search-meaning';

const PAUSE_MS = 700;

export function useOnlineHits(query: string): { waiting: boolean; hits: ToolHit[] } {
    const on = useOnlineOn();
    const check = useOnlineAi((state) => state.check);
    const [found, setFound] = useState<{ query: string; hits: ToolHit[] }>();
    useEffect(() => void check(), [check]);
    const typed = query.trim();
    const words = wantsMeaning(typed) || /\p{Lo}{4}/u.test(typed);
    const here = useSearchMeaning((state) => modelReads(state.status, typed));
    const asked = on && words && !here ? typed : '';
    useEffect(() => {
        if (!asked) return;
        let live = true;
        const timer = setTimeout(() => {
            void askOnline(asked).then((tools) => {
                if (!live) return;
                setFound({ query: asked, hits: (tools ?? []).flatMap((id) => findTool(id) ?? []) });
            });
        }, PAUSE_MS);
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [asked]);
    if (!asked) return { waiting: false, hits: [] };
    return found?.query === asked
        ? { waiting: false, hits: found.hits }
        : { waiting: true, hits: [] };
}
