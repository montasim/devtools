import { useEffect, useRef, useState } from 'react';

export function useNearView<T extends Element>(margin = '600px') {
    const ref = useRef<T>(null);
    const [near, setNear] = useState(false);
    useEffect(() => {
        const node = ref.current;
        if (!node || near) return;
        const watcher = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) setNear(true);
            },
            { rootMargin: margin, scrollMargin: margin } as IntersectionObserverInit,
        );
        watcher.observe(node);
        return () => watcher.disconnect();
    }, [near, margin]);
    return [ref, near] as const;
}
