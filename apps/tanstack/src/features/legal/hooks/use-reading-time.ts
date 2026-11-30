import { useCallback, useState } from 'react';

const WORDS_PER_MINUTE = 220;

/**
 * Minutes to read an element's text at ~220 wpm (at least 1), like the prototype. Attach the returned
 * `measure` callback as (part of) the element's ref; minutes stay null until it has rendered.
 */
export function useReadingTime() {
    const [minutes, setMinutes] = useState<number | null>(null);
    const measure = useCallback((el: HTMLElement | null) => {
        const text = el?.textContent?.trim();
        if (text) setMinutes(Math.max(1, Math.round(text.split(/\s+/).length / WORDS_PER_MINUTE)));
    }, []);
    return { minutes, measure };
}
