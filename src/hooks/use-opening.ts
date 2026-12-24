import { useEffect, useState } from 'react';

const SKELETON_MS = 350;

export function useOpening(hydrated: boolean) {
    const [opening, setOpening] = useState(hydrated);
    useEffect(() => {
        if (!opening) return;
        const timer = setTimeout(() => setOpening(false), SKELETON_MS);
        return () => clearTimeout(timer);
    }, [opening]);
    return opening;
}
