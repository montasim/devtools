import { useEffect, useState } from 'react';

import { makeKeyMaterial, type KeyMaterial } from '@/lib/key-pairs';

export function useKeyMaterial(choice: string, round: number) {
    const [material, setMaterial] = useState<KeyMaterial>();
    useEffect(() => {
        if (!choice) return;
        let live = true;
        makeKeyMaterial(choice)
            .then((next) => {
                if (live && next) setMaterial(next);
            })
            .catch(() => undefined);
        return () => {
            live = false;
        };
    }, [choice, round]);
    return material;
}
