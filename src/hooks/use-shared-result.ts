import { useEffect, useMemo, useState } from 'react';

import { sharedResult } from '@/lib/shared-view';
import type { SharedView } from '@/server/share.functions';

type OpenView = Extract<SharedView, { status: 'open' }>;

export function useSharedResult(view: OpenView | undefined) {
    const ran = useMemo(() => (view ? sharedResult(view) : undefined), [view]);
    const [settled, setSettled] = useState<{ from: Promise<string>; text: string }>();
    useEffect(() => {
        if (!(ran instanceof Promise)) return;
        let live = true;
        void ran.then((text) => {
            if (live) setSettled({ from: ran, text });
        });
        return () => {
            live = false;
        };
    }, [ran]);
    if (ran instanceof Promise) return settled?.from === ran ? settled.text : undefined;
    return ran;
}
