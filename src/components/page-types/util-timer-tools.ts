export type UtilTimerTool = { history: string; downloads: string[] };

export const UTIL_TIMER_TOOLS: Record<string, UtilTimerTool> = {
    'world-clock': { history: 'Choose the zones', downloads: ['Zones (.csv)'] },
    countdown: { history: 'Set the target', downloads: ['Calendar event (.ics)'] },
    'countdown-timer': { history: 'Set the duration', downloads: ['Calendar event (.ics)'] },
    stopwatch: { history: 'Start the stopwatch', downloads: ['Laps (.csv)'] },
    metronome: { history: 'Set the tempo', downloads: ['Click track (.wav)'] },
};
