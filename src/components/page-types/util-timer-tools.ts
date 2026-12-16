export type UtilTimerTool = { history: string; downloads: string[] };

export const UTIL_TIMER_TOOLS: Record<string, UtilTimerTool> = {
    'tz-world-clock': { history: 'Choose the zones', downloads: ['Zones (.csv)'] },
    'utility-countdown': { history: 'Set the target', downloads: ['Calendar event (.ics)'] },
    'time-stopwatch': { history: 'Start the stopwatch', downloads: ['Laps (.csv)'] },
    'media-workflow-metronome': { history: 'Set the tempo', downloads: ['Click track (.wav)'] },
};
