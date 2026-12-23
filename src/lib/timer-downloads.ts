import { clickTrack } from '@/lib/signal';
import { csvFromRows, wav } from '@/lib/file-formats';
import { clockText, parseMoment, pomodoroPhase, timerLength, type Run } from '@/lib/timers';

type Values = Record<string, string | number | boolean | undefined>;

const NOT_STARTED = { startedAt: null, carried: 0, laps: [] };

export type TimerFile = { label: string; name: string; make: () => Blob };

const utc = (date: Date) => date.toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

export const calendarEvent = (target: Date, made: Date) =>
    [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//DevTools//Countdown//EN',
        'BEGIN:VEVENT',
        `UID:${target.getTime()}-${made.getTime()}@devtools`,
        `DTSTAMP:${utc(made)}`,
        `DTSTART:${utc(target)}`,
        'SUMMARY:Countdown ends',
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        'DESCRIPTION:Countdown ends',
        'TRIGGER:PT0M',
        'END:VALARM',
        'END:VEVENT',
        'END:VCALENDAR',
        '',
    ].join('\r\n');

export function planRows(values: Values) {
    const rounds = Math.max(1, Math.round(Number(values.rounds) || 4));
    const phases = Array.from({ length: rounds * 2 }, (_, step) => pomodoroPhase(values, step));
    return phases.map((phase, index) => [
        phase.name,
        String(phase.round),
        clockText(phases.slice(0, index).reduce((sum, one) => sum + one.ms, 0)),
        String(phase.ms / 60_000),
    ]);
}

export const lapRows = (laps: number[]) =>
    laps.map((total, index) => [
        String(index + 1),
        clockText(total - (laps[index - 1] ?? 0), true),
        clockText(total, true),
    ]);

export function timerFile(
    id: string,
    values: Values,
    { startedAt, carried, laps }: Pick<Run, 'startedAt' | 'carried' | 'laps'> = NOT_STARTED,
): TimerFile | undefined {
    if (id === 'countdown' || id === 'countdown-timer') {
        const target =
            id === 'countdown'
                ? parseMoment(values.target)
                : startedAt === null
                  ? undefined
                  : new Date(startedAt - carried + timerLength(values));
        return target
            ? {
                  label: 'Calendar event (.ics)',
                  name: `${id}.ics`,
                  make: () =>
                      new Blob([calendarEvent(target, new Date())], { type: 'text/calendar' }),
              }
            : undefined;
    }
    if (id === 'metronome')
        return {
            label: 'Click track (.wav)',
            name: `metronome-${Number(values.bpm) || 120}-bpm.wav`,
            make: () => wav(clickTrack(values), 48_000),
        };
    if (id === 'pomodoro-timer')
        return {
            label: 'Session plan (.csv)',
            name: 'pomodoro-plan.csv',
            make: () =>
                new Blob(
                    [
                        `${csvFromRows([['Phase', 'Round', 'Starts after', 'Minutes'], ...planRows(values)])}\n`,
                    ],
                    { type: 'text/csv' },
                ),
        };
    if (id === 'stopwatch' && laps.length)
        return {
            label: 'Laps (.csv)',
            name: 'laps.csv',
            make: () =>
                new Blob([`${csvFromRows([['Lap', 'Split', 'Total'], ...lapRows(laps)])}\n`], {
                    type: 'text/csv',
                }),
        };
    return undefined;
}

console.assert(
    lapRows([1000, 2500])[1]?.join() === '2,00:01.50,00:02.50',
    'a lap’s split is the time since the one before',
);
console.assert(
    calendarEvent(new Date('2026-12-31T23:59:00Z'), new Date(0)).includes(
        'DTSTART:20261231T235900Z',
    ),
    'a calendar event starts at the target in UTC',
);
console.assert(
    planRows({ rounds: 2 })
        .map((row) => row[2])
        .join() === '00:00,25:00,30:00,55:00',
    'a plan lists when every phase starts',
);
