import { useEffect, useState } from 'react';

import { askToKeep, keptState, type Kept } from '@/lib/persist-storage';

export function useKeptStorage() {
    const [kept, setKept] = useState<Kept>('unknown');
    useEffect(() => {
        let live = true;
        void keptState().then((state) => live && setKept(state));
        return () => {
            live = false;
        };
    }, []);
    return { kept, request: () => void askToKeep().then(setKept) };
}
