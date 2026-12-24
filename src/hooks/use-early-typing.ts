import { useEffect, useState } from 'react';

const started = new Set<string>();

const typedSoFar = (box: string) =>
    typeof document === 'undefined' || started.has(box)
        ? ''
        : (document.querySelector<HTMLInputElement>(box)?.value ?? '');

export function useEarlyTyping(
    onText: (text: string) => void,
    box = 'input[data-slot=command-search]',
) {
    const [early] = useState(() => typedSoFar(box));
    useEffect(() => {
        started.add(box);
        if (early) onText(early);
    }, [box, early, onText]);
}
