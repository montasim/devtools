import { useEffect, useState } from 'react';

import { onModelsChanged, storageQuota, storedModels, type StoredModel } from '@/lib/model-storage';

type StoredState = { models: StoredModel[]; quota: number; loaded: boolean };

const NOTHING: StoredState = { models: [], quota: 0, loaded: false };

export function useStoredModels() {
    const [state, setState] = useState<StoredState>(NOTHING);
    useEffect(() => {
        let live = true;
        const load = () =>
            void Promise.all([storedModels(), storageQuota()]).then(
                ([models, quota]) => live && setState({ models, quota, loaded: true }),
                () => live && setState((last) => ({ ...last, loaded: true })),
            );
        load();
        const stop = onModelsChanged(load);
        return () => {
            live = false;
            stop();
        };
    }, []);
    return state;
}
