import { useEffect, useState } from 'react';

import { onRunsChanged, runsOf, type ModelRuns } from '@/lib/model-runs';

export function useModelRuns(model: string) {
    const [state, setState] = useState<{ rows?: ModelRuns[]; at: number }>({ at: 0 });
    useEffect(() => {
        let live = true;
        const load = () =>
            void runsOf(model)
                .catch(() => [])
                .then((rows) => live && setState({ rows, at: Date.now() }));
        load();
        const stop = onRunsChanged(load);
        window.addEventListener('focus', load);
        return () => {
            live = false;
            stop();
            window.removeEventListener('focus', load);
        };
    }, [model]);
    return state;
}
