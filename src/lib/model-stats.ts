import type { ModelRuns } from '@/lib/model-runs';

export const PERIODS = { '7 days': 7, '30 days': 30, 'All time': 0 } as const;
export type Period = keyof typeof PERIODS;

const MOST_PLACES = 5;
const MOST_POINTS = 30;
const OTHER = 'Other tools';

const dayAt = (at: number, move = 0) => {
    const day = new Date(at);
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() + move);
    return day.getTime();
};

const daysApart = (from: number, to: number) => Math.round((dayAt(to) - dayAt(from)) / 86_400_000);

type Amount = 'runs' | 'tokens' | 'ms';

const sum = (rows: ModelRuns[], amount: Amount) =>
    rows.reduce((total, row) => total + row[amount], 0);

function trend(
    rows: ModelRuns[],
    from: number,
    days: number,
    valueOf: (rows: ModelRuns[]) => number,
) {
    const points = Math.min(MOST_POINTS, Math.max(2, days));
    const slots = Array.from({ length: points }, (): ModelRuns[] => []);
    for (const row of rows)
        slots[Math.min(points - 1, Math.floor((daysApart(from, row.hour) * points) / days))]?.push(
            row,
        );
    return slots.map(valueOf);
}

const average = (rows: ModelRuns[]) => {
    const runs = sum(rows, 'runs');
    return runs ? sum(rows, 'ms') / runs : 0;
};

function placesOf(rows: ModelRuns[]) {
    const totals = new Map<string, number>();
    for (const { place, runs } of rows) totals.set(place, (totals.get(place) ?? 0) + runs);
    const sorted = [...totals].sort((a, b) => b[1] - a[1]);
    const shown = sorted.length > MOST_PLACES ? sorted.slice(0, MOST_PLACES - 1) : sorted;
    const rest = sorted.slice(shown.length).reduce((total, [, runs]) => total + runs, 0);
    const all = sum(rows, 'runs');
    return [...shown, ...(rest ? [[OTHER, rest] as [string, number]] : [])].map(
        ([place, runs]) => ({ place, runs, share: Math.round((runs / all) * 100) }),
    );
}

function hoursOf(rows: ModelRuns[]) {
    const week = Array.from({ length: 7 }, () => Array.from({ length: 24 }, () => 0));
    for (const { hour, runs } of rows) {
        const at = new Date(hour);
        const day = week[(at.getDay() + 6) % 7] ?? [];
        day[at.getHours()] = (day[at.getHours()] ?? 0) + runs;
    }
    const most = Math.max(...week.flat());
    const busiest = week.flat().indexOf(most);
    return {
        week,
        most,
        busiest: most ? { day: Math.floor(busiest / 24), hour: busiest % 24 } : undefined,
    };
}

export function modelStats(all: ModelRuns[], period: Period, now: number) {
    const first = all.reduce((least, row) => Math.min(least, row.hour), now);
    const length = PERIODS[period] || daysApart(first, now) + 1;
    const from = dayAt(now, 1 - length);
    const rows = all.filter((row) => row.hour >= from);
    const runs = sum(rows, 'runs');
    const before = PERIODS[period]
        ? sum(
              all.filter((row) => row.hour >= dayAt(from, -length) && row.hour < from),
              'runs',
          )
        : undefined;
    return {
        first,
        runs,
        before,
        change: before ? Math.round(((runs - before) / before) * 100) : undefined,
        tokens: sum(rows, 'tokens'),
        ms: sum(rows, 'ms'),
        average: average(rows),
        fastest: Math.min(...rows.map((row) => row.fastest)),
        slowest: Math.max(...rows.map((row) => row.slowest)),
        trends: {
            runs: trend(rows, from, length, (some) => sum(some, 'runs')),
            tokens: trend(rows, from, length, (some) => sum(some, 'tokens')),
            ms: trend(rows, from, length, (some) => sum(some, 'ms')),
            average: trend(rows, from, length, average),
        },
        places: placesOf(rows),
        hours: hoursOf(rows),
    };
}

export function runsByDay(all: ModelRuns[], weeks: number, now: number) {
    const monday = dayAt(now, -((new Date(now).getDay() + 6) % 7));
    const start = dayAt(monday, (1 - weeks) * 7);
    const days = Array.from({ length: daysApart(start, now) + 1 }, () => 0);
    for (const { hour, runs } of all) {
        const at = daysApart(start, hour);
        if (at in days) days[at] = (days[at] ?? 0) + runs;
    }
    return days;
}

const tidy = (value: number) => (value < 10 ? Number(value.toFixed(1)) : Math.round(value));

export function lengthText(ms: number) {
    if (ms < 999.5) return `${ms < 1 && ms > 0 ? '<1' : Math.round(ms)} ms`;
    if (ms < 59_500) return `${tidy(ms / 1000)} s`;
    if (ms < 3_570_000) return `${tidy(ms / 60_000)} min`;
    return `${tidy(ms / 3_600_000).toLocaleString('en-GB')} h`;
}

export const amountText = (value: number) =>
    value < 10_000
        ? value.toLocaleString('en-GB')
        : value < 999_500
          ? `${tidy(value / 1000)}k`
          : `${tidy(value / 1_000_000)}M`;

const NOW = new Date(2026, 11, 23, 15).getTime();
const run = (day: number, hour: number, runs: number, place: string): ModelRuns => ({
    model: 'a',
    hour: new Date(2026, 11, day, hour).getTime(),
    place,
    runs,
    tokens: runs * 10,
    ms: runs * 20,
    fastest: 10,
    slowest: 30,
});
const SAMPLE = [run(22, 10, 3, 'Search'), run(23, 9, 1, 'translator'), run(16, 9, 2, 'Search')];
const week = modelStats(SAMPLE, '7 days', NOW);
console.assert(
    week.runs === 4 &&
        week.before === 2 &&
        week.change === 100 &&
        week.tokens === 40 &&
        week.average === 20 &&
        week.trends.runs.join() === '0,0,0,0,0,3,1',
    'a week counts seven days with today, and is compared with the seven before',
);
console.assert(
    week.places.map((one) => `${one.place} ${one.share}`).join() === 'Search 75,translator 25' &&
        week.hours.busiest?.day === 1 &&
        week.hours.busiest.hour === 10,
    'places are shares of the runs, and the busiest hour is Tuesday 10:00',
);
console.assert(
    modelStats(SAMPLE, 'All time', NOW).runs === 6 &&
        runsByDay(SAMPLE, 2, NOW).join() === '0,0,2,0,0,0,0,0,3,1',
    'all time counts everything, and the calendar starts on a Monday and ends today',
);
console.assert(
    [
        lengthText(32),
        lengthText(4210),
        lengthText(720_000),
        amountText(9600),
        amountText(12_400),
    ].join() === '32 ms,4.2 s,12 min,9,600,12k',
    'lengths and amounts read in the largest fitting unit',
);
