import { useEffect, useState } from 'react';

export const SKELETON_DELAY = 150;

export function useDelayed(active: boolean, delay = SKELETON_DELAY) {
    const [due, setDue] = useState<boolean | null>(null);
    useEffect(() => {
        if (!active) return;
        const timer = setTimeout(() => setDue(true), delay);
        return () => {
            clearTimeout(timer);
            setDue(null);
        };
    }, [active, delay]);
    return active && due === true;
}
