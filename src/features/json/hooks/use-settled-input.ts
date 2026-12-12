import { useCallback, useDeferredValue, useEffect, useState } from 'react';

import { useSetting } from '@/features/settings/app-settings';

const PAUSE_MS = 600;

/**
 * Settings → General → Update results: the input the result is worked out from. As you type
 * follows every key (deferred, so typing stays instant); After a pause waits for a quiet moment;
 * On Run waits for `run()` (the Run button or Ctrl/⌘ + Enter).
 */
export function useSettledInput(a: string, b: string) {
    const [mode] = useSetting('update-results');
    const deferredA = useDeferredValue(a);
    const deferredB = useDeferredValue(b);
    const [settled, setSettled] = useState({ a, b });
    const run = useCallback(() => setSettled({ a, b }), [a, b]);
    useEffect(() => {
        if (mode !== 'pause') return;
        const t = window.setTimeout(run, PAUSE_MS);
        return () => window.clearTimeout(t);
    }, [mode, run]);
    // An empty input clears the result at once, whatever the mode
    if (mode === 'type' || (!a && !b)) return { a: deferredA, b: deferredB, stale: false, run };
    return { ...settled, stale: settled.a !== a || settled.b !== b, run };
}
