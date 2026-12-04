import { useEffect, useState } from 'react';

import { loadTerser, terserReady } from '../engine/javascript';
import type { InputKind } from '../tasks/registry';

/**
 * Engines that load on demand (terser for JavaScript Validate and Minify). Returns a number that
 * changes once the engine for `kind` is in: put it in the deps of whatever reads or runs the task.
 */
export function useEngineReady(kind: InputKind): number {
    const needs = kind === 'js-strict';
    const [loaded, setLoaded] = useState(0);
    useEffect(() => {
        if (!needs || terserReady()) return;
        let live = true;
        void loadTerser().then(() => live && setLoaded((n) => n + 1));
        return () => {
            live = false;
        };
    }, [needs]);
    return loaded;
}
