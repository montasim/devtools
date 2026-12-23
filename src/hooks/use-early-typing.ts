import { useEffect, useState } from 'react';

const typedSoFar = () =>
    typeof document === 'undefined'
        ? ''
        : (document.querySelector<HTMLInputElement>('input[data-slot=command-search]')?.value ??
          '');

export function useEarlyTyping(onText: (text: string) => void) {
    const [early] = useState(typedSoFar);
    useEffect(() => {
        if (early) onText(early);
    }, [early, onText]);
}
