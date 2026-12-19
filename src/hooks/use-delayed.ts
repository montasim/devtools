import { useEffect, useState } from 'react';

export const SKELETON_DELAY = 150;

export function useDelayed(active: boolean, delay = SKELETON_DELAY) {
    const [due, setDue] = useState(active);
    useEffect(() => {
        const timer = setTimeout(() => setDue(active), active ? delay : 0);
        return () => clearTimeout(timer);
    }, [active, delay]);
    return active && due;
}
