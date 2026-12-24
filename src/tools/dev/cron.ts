import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const MONTH_NAMES =
    'January February March April May June July August September October November December'.split(
        ' ',
    );
const DAY_NAMES = 'Sunday Monday Tuesday Wednesday Thursday Friday Saturday'.split(' ');

const FIELDS = [
    { label: 'Minute', min: 0, max: 59, names: [] as string[], start: 0 },
    { label: 'Hour', min: 0, max: 23, names: [] as string[], start: 0 },
    { label: 'Day of month', min: 1, max: 31, names: [] as string[], start: 0 },
    { label: 'Month', min: 1, max: 12, names: MONTHS, start: 1 },
    { label: 'Day of week', min: 0, max: 7, names: DAYS, start: 0 },
];

const MACROS: Record<string, string> = {
    '@hourly': '0 * * * *',
    '@daily': '0 0 * * *',
    '@midnight': '0 0 * * *',
    '@weekly': '0 0 * * 0',
    '@monthly': '0 0 1 * *',
    '@yearly': '0 0 1 1 *',
    '@annually': '0 0 1 1 *',
};

export type Cron = { fields: string[]; sets: Set<number>[]; anyDate: boolean; anyDay: boolean };

function expand(text: string, index: number) {
    const field = FIELDS[index];
    if (!field) return new Set<number>();
    const wrong = (part: string) =>
        new ToolError(
            `Check the ${field.label.toLowerCase()}`,
            `“${part}” isn’t valid: use ${field.min}–${index === 4 ? 6 : field.max}, a list like 1,15, a range like 1-5, or a step like */15.`,
        );
    const read = (part: string) => {
        const named = field.names.indexOf(part.toLowerCase());
        const value =
            named >= 0 ? named + field.start : /^\d{1,2}$/.test(part) ? Number(part) : NaN;
        if (!(value >= field.min && value <= field.max)) throw wrong(part);
        return value;
    };
    const found = new Set<number>();
    for (const part of text.split(',')) {
        const match = /^(\*|\?|[\da-z]+)(?:-([\da-z]+))?(?:\/(\d+))?$/i.exec(part);
        if (!match) throw wrong(part);
        const [, from = '', to, step] = match;
        const all = from === '*' || from === '?';
        if (all && to) throw wrong(part);
        const start = all ? field.min : read(from);
        const end = all
            ? index === 4
                ? 6
                : field.max
            : to
              ? read(to)
              : step
                ? index === 4
                    ? 6
                    : field.max
                : start;
        const by = step ? Number(step) : 1;
        if (!by || end < start) throw wrong(part);
        for (let value = start; value <= end; value += by)
            found.add(index === 4 ? value % 7 : value);
    }
    return found;
}

export function parseCron(source: string): Cron {
    const typed = source.trim().replace(/\s+/g, ' ');
    if (!typed)
        throw new ToolError(
            'Type a schedule',
            'Five fields, such as 0 9 * * 1-5 for weekdays at 9.',
        );
    const fields = (MACROS[typed.toLowerCase()] ?? typed).split(' ');
    if (typed.startsWith('@') && !MACROS[typed.toLowerCase()])
        throw new ToolError('Unknown shortcut', `Use ${Object.keys(MACROS).join(', ')}.`);
    if (fields.length !== 5)
        throw new ToolError(
            'Five fields are needed',
            `This has ${fields.length}: a schedule is minute, hour, day of month, month and day of week.`,
        );
    return {
        fields,
        sets: fields.map(expand),
        anyDate: /^[*?]/.test(fields[2] ?? ''),
        anyDay: /^[*?]/.test(fields[4] ?? ''),
    };
}

export function dayField(days: number[]) {
    const from = [...new Set(days)].map((day) => day || 7).sort((a, b) => a - b);
    const first = from[0];
    const last = from.at(-1);
    if (first === undefined || last === undefined || from.length === 7) return '*';
    if (from.length > 2 && last - first === from.length - 1 && last < 7) return `${first}-${last}`;
    return from
        .map((day) => day % 7)
        .sort((a, b) => a - b)
        .join(',');
}

console.assert(
    dayField([1, 2, 3, 4, 5]) === '1-5' &&
        dayField([0, 6]) === '0,6' &&
        dayField([]) === '*' &&
        dayField([0, 1, 2, 3, 4, 5, 6]) === '*',
    'chosen days become the last cron field',
);

const listed = (words: string[]) =>
    words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

const spanned = (set: Set<number>, name: (value: number) => string) => {
    const values = [...set].sort((a, b) => a - b);
    const last = values.at(-1) ?? 0;
    const first = values[0] ?? 0;
    return values.length > 2 && last - first === values.length - 1
        ? `${name(first)} to ${name(last)}`
        : listed(values.map(name));
};

export function describeCron(cron: Cron) {
    const [minute = '*', hour = '*'] = cron.fields;
    const [minutes, hours, dates, months, days] = cron.sets as [
        Set<number>,
        Set<number>,
        Set<number>,
        Set<number>,
        Set<number>,
    ];
    const two = (value: number) => String(value).padStart(2, '0');
    const step = (text: string) => /^\*\/(\d+)$/.exec(text)?.[1];
    const every = (text: string, unit: string, limit: number) => {
        const size = Number(step(text));
        return size === 1 ? `every ${unit}` : limit % size === 0 ? `every ${size} ${unit}s` : '';
    };
    let time: string;
    if (minutes.size * hours.size <= 6)
        time = `At ${listed(
            [...hours]
                .sort((a, b) => a - b)
                .flatMap((h) =>
                    [...minutes].sort((a, b) => a - b).map((m) => `${two(h)}:${two(m)}`),
                ),
        )}`;
    else {
        const past =
            minutes.size === 60
                ? 'Every minute'
                : (step(minute) && every(minute, 'minute', 60).replace(/^e/, 'E')) ||
                  `At minute ${spanned(minutes, String)}`;
        const during =
            hours.size === 24
                ? minutes.size === 60 || step(minute)
                    ? ''
                    : ' of every hour'
                : (step(hour) && every(hour, 'hour', 24) && ` past ${every(hour, 'hour', 24)}`) ||
                  ` past hour ${spanned(hours, String)}`;
        time = past + during;
    }
    const datePart =
        cron.anyDate && dates.size === 31 ? '' : `on day ${spanned(dates, String)} of the month`;
    const weekdays = [...days].map((value) => (value + 6) % 7);
    const dayPart =
        cron.anyDay && days.size === 7
            ? ''
            : `on ${spanned(new Set(weekdays), (value) => DAY_NAMES[(value + 1) % 7] ?? '')}`.replace(
                  /^on (\w+ to )/,
                  '$1',
              );
    const both = datePart && dayPart;
    const either = cron.anyDate || cron.anyDay ? ' that are ' : ' or ';
    const when = both
        ? either === ' or '
            ? `${datePart} or ${dayPart}`
            : `${datePart}, only ${dayPart}`
        : datePart || dayPart;
    const monthPart =
        months.size === 12 ? '' : `in ${spanned(months, (value) => MONTH_NAMES[value - 1] ?? '')}`;
    return [time, when, monthPart].filter(Boolean).join(', ');
}

type Wall = { year: number; month: number; day: number; hour: number; minute: number };

function clockIn(zone: string) {
    let format: Intl.DateTimeFormat;
    try {
        format = new Intl.DateTimeFormat('en-GB', {
            timeZone: zone,
            hourCycle: 'h23',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
        });
    } catch {
        throw new ToolError(
            'Unknown time zone',
            `“${zone}” isn’t one: use a name like Europe/Berlin.`,
        );
    }
    return (time: number): Wall => {
        const parts = Object.fromEntries(
            format.formatToParts(time).map((part) => [part.type, Number(part.value)]),
        );
        return {
            year: parts.year ?? 0,
            month: parts.month ?? 0,
            day: parts.day ?? 0,
            hour: parts.hour ?? 0,
            minute: parts.minute ?? 0,
        };
    };
}

const wallTime = (wall: Wall) =>
    Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute);

export function nextRuns(cron: Cron, count: number, zone: string, after: number) {
    const clock = clockIn(zone);
    const [minutes, hours, dates, months, days] = cron.sets.map((set) =>
        [...set].sort((a, b) => a - b),
    ) as [number[], number[], number[], number[], number[]];
    const found: { time: number; wall: Wall }[] = [];
    const first = clock(after);
    const start = Date.UTC(first.year, first.month - 1, first.day);
    for (let offset = 0; offset < 366 * 8 + 1 && found.length < count; offset += 1) {
        const date = new Date(start + offset * 86_400_000);
        if (!months.includes(date.getUTCMonth() + 1)) continue;
        const dateOk = dates.includes(date.getUTCDate());
        const dayOk = days.includes(date.getUTCDay());
        if (cron.anyDate || cron.anyDay ? !(dateOk && dayOk) : !(dateOk || dayOk)) continue;
        for (const hour of hours)
            for (const minute of minutes) {
                if (found.length >= count) break;
                const wall = {
                    year: date.getUTCFullYear(),
                    month: date.getUTCMonth() + 1,
                    day: date.getUTCDate(),
                    hour,
                    minute,
                };
                const wanted = wallTime(wall);
                let time = wanted - (wallTime(clock(wanted)) - wanted);
                time += wanted - wallTime(clock(time));
                if (wallTime(clock(time)) !== wanted || time <= after) continue;
                found.push({ time, wall });
            }
    }
    return found;
}

const runText = ({ wall }: { wall: Wall }) => {
    const day = new Date(wallTime(wall)).getUTCDay();
    const two = (value: number) => String(value).padStart(2, '0');
    return `${DAY_NAMES[day]?.slice(0, 3)} ${wall.day} ${MONTH_NAMES[wall.month - 1]?.slice(0, 3)} ${wall.year} ${two(wall.hour)}:${two(wall.minute)}`;
};

export function systemdLine(cron: Cron) {
    if (!cron.anyDate && !cron.anyDay)
        throw new ToolError(
            'systemd can’t say this',
            'Cron runs when either the date or the weekday matches; systemd needs both. Use two timers.',
        );
    const part = (index: number, full: number, width = 2) => {
        const text = cron.fields[index] ?? '*';
        const set = [...(cron.sets[index] ?? [])].sort((a, b) => a - b);
        if (set.length === full) return '*';
        const step = /^\*\/(\d+)$/.exec(text)?.[1];
        const two = (value: number) => String(value).padStart(width, '0');
        if (step) return `${two(set[0] ?? 0)}/${step}`;
        const last = set.at(-1) ?? 0;
        return set.length > 2 && last - (set[0] ?? 0) === set.length - 1
            ? `${two(set[0] ?? 0)}..${two(last)}`
            : set.map(two).join(',');
    };
    const days = [...(cron.sets[4] ?? [])].map((value) => (value + 6) % 7).sort((a, b) => a - b);
    const name = (value = 0) => DAY_NAMES[(value + 1) % 7]?.slice(0, 3) ?? '';
    const week =
        days.length === 7
            ? ''
            : days.length > 2 && (days.at(-1) ?? 0) - (days[0] ?? 0) === days.length - 1
              ? `${name(days[0])}..${name(days.at(-1))} `
              : `${days.map(name).join(',')} `;
    return `OnCalendar=${week}*-${part(3, 12)}-${part(2, 31)} ${part(1, 24)}:${part(0, 60)}:00`;
}

export function cronLines(cron: Cron, format: string) {
    const line = cron.fields.join(' ').replace(/\?/g, '*');
    if (format === 'systemd') return ['[Timer]', systemdLine(cron), 'Persistent=true'];
    if (format === 'GitHub Actions') return ['on:', '  schedule:', `    - cron: '${line}'`];
    return [line];
}

export const localZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

export function cronReport(
    expression: string,
    settings: { runs: number; zone: string; after: string },
) {
    const cron = parseCron(expression);
    const zone = settings.zone.trim() || localZone();
    const after = settings.after.trim() ? Date.parse(settings.after.trim()) : Date.now();
    if (Number.isNaN(after))
        throw new ToolError('Check “Runs after”', 'Write a date such as 2026-12-15T09:00Z.');
    const runs = nextRuns(cron, settings.runs, zone, after);
    return { cron, zone, words: describeCron(cron), runs: runs.map(runText), next: runs[0]?.time };
}

const options = z.object({
    expression: z
        .string()
        .default('')
        .describe('Five cron fields such as 0 9 * * 1-5, or a shortcut such as @daily'),
    format: z
        .enum(['cron', 'systemd', 'GitHub Actions'])
        .default('cron')
        .describe('How the schedule is written'),
    runs: z.number().int().min(1).max(20).default(6).describe('How many next runs to list'),
    zone: z
        .string()
        .default('')
        .describe('Time zone, such as Europe/Berlin; your own when left empty'),
    after: z.string().default('').describe('List runs after this date and time; now when empty'),
});

export const cronHelper = defineTool<typeof options, unknown, string>({
    id: 'cron-expression-helper',
    description:
        'Explain a cron expression in words, list its next runs, and write it for cron, systemd or GitHub Actions.',
    input: 'none',
    output: 'text',
    options,
    run: (_input, settings) => {
        const report = cronReport(settings.expression, settings);
        return [
            ...cronLines(report.cron, settings.format),
            '',
            report.words,
            '',
            ...(report.runs.length
                ? [`Next runs, ${report.zone}`, ...report.runs]
                : ['It never runs in the next 8 years']),
        ].join('\n');
    },
    summary: (_result, settings) => {
        const report = cronReport(settings.expression, settings);
        return [report.words, countOf(report.runs.length, 'next run')];
    },
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    varies: true,
    api: { group: 'cron', slug: 'explain' },
    examples: [
        {
            input: null,
            options: {
                expression: '0 9 * * 1-5',
                runs: 2,
                zone: 'UTC',
                after: '2026-12-18T10:00:00Z',
            },
            result: '0 9 * * 1-5\n\nAt 09:00, Monday to Friday\n\nNext runs, UTC\nMon 21 Dec 2026 09:00\nTue 22 Dec 2026 09:00',
        },
    ],
});
