import { useEffect, useRef, useState } from 'react';

export function useInView<T extends Element>() {
    const ref = useRef<T>(null);
    const [seen, setSeen] = useState(false);
    useEffect(() => {
        const node = ref.current;
        if (!node || typeof IntersectionObserver === 'undefined') return;
        const watcher = new IntersectionObserver(
            ([entry]) => setSeen(Boolean(entry?.isIntersecting)),
            {
                threshold: 0.35,
            },
        );
        watcher.observe(node);
        return () => watcher.disconnect();
    }, []);
    return [ref, seen] as const;
}
