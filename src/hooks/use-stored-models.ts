import { useEffect, useState } from 'react';

import {
    modelUses,
    onModelsChanged,
    storageEstimate,
    storedModels,
    type StoredModel,
} from '@/lib/model-storage';

type StoredState = {
    models: StoredModel[];
    quota: number;
    usage: number;
    uses: Record<string, number>;
    loaded: boolean;
};

const NOTHING: StoredState = { models: [], quota: 0, usage: 0, uses: {}, loaded: false };

export function useStoredModels() {
    const [state, setState] = useState<StoredState>(NOTHING);
    useEffect(() => {
        let live = true;
        const load = () =>
            void Promise.all([storedModels(), storageEstimate()]).then(
                ([models, { quota, usage }]) =>
                    live && setState({ models, quota, usage, uses: modelUses(), loaded: true }),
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
