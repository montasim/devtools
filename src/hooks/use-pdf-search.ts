import { useEffect, useState } from 'react';

import type { PdfDocument } from '@/lib/pdf-view';
import type { FoundArea } from '@/tools/pdf/find';

const NONE: FoundArea[][] = [];
const PAUSE_MS = 250;

export function usePdfSearch(doc: PdfDocument | undefined, query: string) {
    const [done, setDone] = useState<{
        doc: PdfDocument;
        query: string;
        found: FoundArea[][];
    }>();
    useEffect(() => {
        if (!doc || !query.trim()) return;
        const stop = new AbortController();
        const timer = setTimeout(() => {
            void import('@/tools/pdf/find')
                .then(({ findOnPages }) => findOnPages(doc, query, stop.signal))
                .then(
                    (found) => !stop.signal.aborted && setDone({ doc, query, found }),
                    () => undefined,
                );
        }, PAUSE_MS);
        return () => {
            clearTimeout(timer);
            stop.abort();
        };
    }, [doc, query]);
    const current = done && done.doc === doc && done.query === query;
    return { found: current && query.trim() ? done.found : NONE, searched: Boolean(current) };
}
