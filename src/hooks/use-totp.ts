import { useEffect, useState } from 'react';

import { base32Bytes, totp } from '@/lib/key-pairs';

export function useTotp(secret: string, digits: number, period: number, algorithm: string) {
    const [now, setNow] = useState(0);
    const [code, setCode] = useState<string>();
    useEffect(() => {
        const tick = () => setNow(Date.now());
        const first = setTimeout(tick, 0);
        const timer = setInterval(tick, 1000);
        return () => {
            clearTimeout(first);
            clearInterval(timer);
        };
    }, []);
    const step = now ? Math.floor(now / 1000 / period) : 0;
    const key = base32Bytes(secret);
    const valid = Boolean(key?.length);
    useEffect(() => {
        const bytes = base32Bytes(secret);
        if (!bytes?.length || !step) return;
        let live = true;
        totp(bytes, step * period * 1000, digits, period, algorithm)
            .then((next) => {
                if (live) setCode(next);
            })
            .catch(() => undefined);
        return () => {
            live = false;
        };
    }, [secret, step, digits, period, algorithm]);
    const left = now ? period - (Math.floor(now / 1000) % period) : period;
    return { code: valid ? code : undefined, valid, left };
}
