import { useSyncExternalStore } from 'react';

const MINUTE = 60_000;

/** The current time rounded to the minute: stable between reads, so React can compare snapshots. */
const read = () => Math.floor(Date.now() / MINUTE) * MINUTE;

function subscribe(onChange: () => void) {
    const handle = setInterval(onChange, MINUTE / 4);
    return () => clearInterval(handle);
}

/**
 * "Now" for date maths while rendering (expired?, this week?, "2 h ago"), to the minute. Reading
 * `Date.now()` directly during render would make renders impure; this re-renders once a minute instead.
 * The server renders with 0 ("unknown"); the browser fills in the real time right after hydration.
 */
export function useNow(): number {
    return useSyncExternalStore(subscribe, read, () => 0);
}
