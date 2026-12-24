import { useMemo } from 'react';

import { useListsStore } from '@/stores/lists';

export function useStoredList(key: string, fallback: string[] = []) {
    const saved = useListsStore((state) => state.lists[key]);
    const write = useListsStore((state) => state.write);
    const fallbackKey = fallback.join('\n');
    const ids = useMemo(
        () => saved ?? (fallbackKey ? fallbackKey.split('\n') : []),
        [saved, fallbackKey],
    );
    return {
        ids,
        has: (id: string) => ids.includes(id),
        toggle: (id: string) =>
            write(key, ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]),
        set: (next: string[]) => write(key, next),
    };
}
