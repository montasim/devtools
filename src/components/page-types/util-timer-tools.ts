export type UtilTimerTool = { downloads: string[] };

export const UTIL_TIMER_TOOLS: Record<string, UtilTimerTool> = {
    'world-clock': { downloads: ['Zones (.csv)'] },
    countdown: { downloads: ['Calendar event (.ics)'] },
    'countdown-timer': { downloads: ['Calendar event (.ics)'] },
    stopwatch: { downloads: ['Laps (.csv)'] },
    metronome: { downloads: ['Click track (.wav)'] },
};
