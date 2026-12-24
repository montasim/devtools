import { useEffect, useState } from 'react';

import { keyTreatment, recordOf, type KeyRecord } from '@/lib/key-events';

const KEPT = 50;

export function useKeyEvents(enabled: boolean) {
    const [records, setRecords] = useState<KeyRecord[]>([]);
    useEffect(() => {
        if (!enabled) return;
        const listen = (event: KeyboardEvent) => {
            const treatment = keyTreatment(event);
            if (treatment === 'ignore') return;
            if (treatment === 'hold') {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
            setRecords((last) =>
                [recordOf(event, (last[0]?.number ?? 0) + 1), ...last].slice(0, KEPT),
            );
        };
        window.addEventListener('keydown', listen, true);
        window.addEventListener('keyup', listen, true);
        return () => {
            window.removeEventListener('keydown', listen, true);
            window.removeEventListener('keyup', listen, true);
        };
    }, [enabled]);
    return { records, clear: () => setRecords([]) };
}
