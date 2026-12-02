import { useClockStore } from '@/stores/clock-store';

/**
 * "Now" for date maths while rendering, to the minute (0 on the server and first paint).
 * Backed by the clock store, which AppShell starts in the browser.
 */
export const useNow = (): number => useClockStore((s) => s.now);
