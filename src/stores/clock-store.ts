import { create } from 'zustand';

const MINUTE = 60_000;
/** The current time rounded to the minute. */
const read = () => Math.floor(Date.now() / MINUTE) * MINUTE;

/**
 * "Now" for date maths while rendering (expired?, this week?, "2 h ago"), to the minute. Reading
 * `Date.now()` during render would make renders impure; this store ticks instead. It is 0 ("unknown")
 * on the server and first paint, and the real time once startClock runs in the browser.
 */
export const useClockStore = create<{ now: number }>()(() => ({ now: 0 }));

/** Start ticking (call once in the browser). Returns the cleanup. */
export function startClock() {
    const tick = () => {
        const now = read();
        if (useClockStore.getState().now !== now) useClockStore.setState({ now });
    };
    tick();
    const handle = window.setInterval(tick, MINUTE / 4);
    return () => window.clearInterval(handle);
}
