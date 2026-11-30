import { useCallback, useEffect, useRef, useState } from 'react';

import { storage } from '@/lib/storage';

/**
 * useState that persists to localStorage. Renders `initial` on the server and first client paint
 * (no hydration mismatch), then loads the stored value. Other tabs/components stay in sync.
 */
export function useStoredState<T>(key: string, initial: T) {
    const [value, setValue] = useState<T>(initial);
    const loaded = useRef(false);

    useEffect(() => {
        setValue(storage.get(key, initial));
        loaded.current = true;
        const sync = (e: Event) => {
            if ((e as CustomEvent<string>).detail === key) setValue(storage.get(key, initial));
        };
        window.addEventListener('devtools-storage', sync);
        return () => window.removeEventListener('devtools-storage', sync);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- `initial` is only the fallback
    }, [key]);

    // Latest value, so updates can be computed and persisted outside React's (pure) state updater
    const current = useRef(value);
    current.current = value;

    const update = useCallback(
        (next: T | ((prev: T) => T)) => {
            const v = typeof next === 'function' ? (next as (p: T) => T)(current.current) : next;
            current.current = v;
            setValue(v);
            // Persisting notifies other components; doing it here (not inside setState) keeps renders pure
            storage.set(key, v);
        },
        [key],
    );

    return [value, update, loaded] as const;
}
