// Adapted from DevToolsApp by Ahmed Shamim (MIT). See LICENSE.
export interface StopwatchState {
    elapsed: number;
    startedAt: number | null;
    laps: number[];
}
export const emptyStopwatch = (): StopwatchState => ({
    elapsed: 0,
    startedAt: null,
    laps: [],
});
export const elapsedAt = (state: StopwatchState, now: number) =>
    state.elapsed + (state.startedAt === null ? 0 : Math.max(0, now - state.startedAt));
export function stopwatchAction(
    state: StopwatchState,
    action: 'start' | 'pause' | 'lap' | 'reset',
    now: number,
): StopwatchState {
    if (action === 'reset') return emptyStopwatch();
    if (action === 'start') return state.startedAt === null ? { ...state, startedAt: now } : state;
    const elapsed = elapsedAt(state, now);
    if (action === 'pause') return { ...state, elapsed, startedAt: null };
    return state.startedAt === null ? state : { ...state, laps: [...state.laps, elapsed] };
}
function formatClock(seconds: number): string {
    return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
        .map((part) => String(part).padStart(2, '0'))
        .join(':');
}

export function formatElapsed(ms: number): string {
    const centiseconds = Math.floor(ms / 10);
    return `${formatClock(Math.floor(ms / 1000))}.${String(centiseconds % 100).padStart(2, '0')}`;
}

export const formatRemaining = (ms: number) => formatClock(Math.ceil(ms / 1000));

export const timerPresets = [5, 10, 15, 20, 25, 30];

export function timerDuration(minutes: string, seconds: string): number {
    if (!/^\d*$/.test(minutes) || !/^\d*$/.test(seconds)) return 0;
    const mins = Number(minutes);
    const secs = Number(seconds);
    return mins <= 1439 && secs <= 59 ? (mins * 60 + secs) * 1000 : 0;
}
