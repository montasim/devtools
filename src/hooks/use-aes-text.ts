import { useEffect, useState } from 'react';

import type { Conversion } from '@/lib/data-convert';
import { decryptText, encryptText } from '@/lib/aes-text';

type Secret = NonNullable<Conversion['secret']>;

export function useAesText(secret: Secret) {
    const { mode, text, password, cipher } = secret;
    const key = [mode, text, password, cipher].join('\u0000');
    const [done, setDone] = useState<{ key: string; lines: string[] }>();
    useEffect(() => {
        let live = true;
        const job =
            mode === 'encrypt' ? encryptText(text, password, cipher) : decryptText(text, password);
        job.then(
            (out) => live && setDone({ key, lines: out.split('\n') }),
            () =>
                live &&
                setDone({
                    key,
                    lines: ['Wrong password or damaged text: the text could not be decrypted.'],
                }),
        );
        return () => {
            live = false;
        };
    }, [key, mode, text, password, cipher]);
    return done?.key === key ? done.lines : undefined;
}
