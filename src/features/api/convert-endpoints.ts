import { z } from 'zod';

import {
    generatePaletteByMode,
    type ColorState,
    type PaletteMode,
} from '@legacy/color/utils/color-operations';
import {
    convertToAll,
    CSS_UNITS,
    DEFAULT_CONFIG,
    toPx,
} from '@legacy/css-unit/utils/css-unit-operations';
import { BIT_WIDTHS } from '@legacy/number-base/utils/number-base-operations';
import { parseInput } from '@legacy/timestamp/utils/timestamp-operations';
import {
    BINARY_UNITS,
    convertDataSize,
    convertTimeDuration,
    DECIMAL_UNITS,
    formatTimeInZone,
    getTimezoneOffsetLabel,
    POPULAR_TIMEZONES,
    TIME_UNITS,
    type UnitSystem,
} from '@legacy/unit/utils/unit-operations';
import type { TaskResult } from '@/features/json/tasks/run-task';
import {
    contrast,
    formatHsv,
    formats,
    parseColor,
} from '@/features/utilities/components/color-model';
import {
    dataRows,
    dataUnitIn,
    numberRows,
    RADIX_NAME,
    readable,
    readNumber,
    timeRows,
    timestampRows,
} from '@/features/utilities/convert';
import {
    addedRows,
    addTo,
    dayOf,
    difference,
    differenceRows,
    rowsText as datesText,
    type Unit,
    UNITS,
} from '@/features/utilities/dates';
import {
    clockAt,
    type Country,
    countryMatches,
    DEFAULT_CITIES,
    knownCountries,
    knownZone,
    offsetQueryOf,
    regionOf,
    timeOfDay,
    wallTimeIn,
    zoneAt,
} from '@/features/utilities/zones';

import { type Endpoint, type Ran } from './endpoint';

/**
 * The REST API of Convert & time (/api/v1/tools/<tool>/<slug>): Timestamp, Timezones, Units, CSS
 * units, Number base and Color. Each runs the page's own code (src/features/utilities/convert.ts,
 * zones.ts and the legacy engines), so the API and the pages always agree.
 */

/** A result for the shell, carrying what `shape` reads back (`copy` is what ?raw=1 sends). */
const carrying = <T>(copy: string, filename: string, data: T) =>
    ({
        view: { kind: 'code', text: copy, language: 'text', wrap: true },
        copy,
        filename,
        mime: 'text/plain',
        data,
    }) as TaskResult & { data: T };
const dataOf = <T>(r: Ran) => (r.result as TaskResult & { data: T }).data;
const asData = (r: Ran) => dataOf<object>(r);
/** Rows as the page's plain-text download: "label: value". */
const rowsText = (rows: { label: string; value: string }[]) =>
    rows.map((r) => `${r.label}: ${r.value}`).join('\n');

const zone = (fallback: string, about: string) =>
    z
        .string()
        .default(fallback)
        .refine(knownZone, 'Not a time zone: use an IANA name like Europe/London')
        .describe(`${about}: an IANA time zone like Europe/London or Asia/Tokyo`);
/** A moment: a Unix time or a date the Timestamp page reads; now when left out. */
const at = z
    .string()
    .optional()
    .describe(
        'The moment: Unix seconds or milliseconds, or a date like 2025-01-31T09:00:00Z (default: now)',
    );
function momentOf(value: unknown): Date {
    if (typeof value !== 'string' || !value.trim()) return new Date();
    const parsed = parseInput(value);
    if (!parsed.isValid) throw new Error(`“${value}” isn’t a Unix time or a date.`);
    return new Date(parsed.unixMs);
}

// ---------- Timestamp ----------

const stamp = (input: string, inZone: string) => {
    const parsed = parseInput(input);
    if (!parsed.isValid)
        throw new Error(
            `“${input.trim()}” isn’t a Unix time or a date. Try 1700000000, 1700000000000 or 2025-01-31T09:00:00Z.`,
        );
    const rows = timestampRows(parsed, inZone, 'en-US');
    const value = (label: string) => rows.find((r) => r.label === label)!.value;
    return carrying(rowsText(rows), 'timestamp.txt', {
        unix: parsed.unix,
        unixMs: parsed.unixMs,
        iso: parsed.iso,
        rfc2822: parsed.utcString,
        date: value('Date'),
        time: value('Time'),
        dayOfWeek: parsed.dayOfWeek,
        relative: parsed.relative,
        inZone: { zone: inZone, text: value('Your time') },
    });
};
const day = (about: string) =>
    z
        .string()
        .refine((v) => dayOf(v) !== null, 'Not a real date: use YYYY-MM-DD, like 2025-03-31')
        .describe(`${about}, YYYY-MM-DD`);
const holidays = z
    .array(z.string().refine((v) => dayOf(v) !== null, 'Holidays are dates as YYYY-MM-DD'))
    .max(1000)
    .default([])
    .describe('Days off to skip as business days, YYYY-MM-DD');
const holidaySet = (list: string[]) => new Set(list.map((d) => dayOf(d)!));

const stampOptions = z.object({ zone: zone('UTC', 'Also write the moment in this zone') });
const STAMP_RESULT = {
    unix: 1700000000,
    unixMs: 1700000000000,
    iso: '2023-11-14T22:13:20.000Z',
    rfc2822: 'Tue, 14 Nov 2023 22:13:20 GMT',
    date: '2023-11-14',
    time: '22:13:20',
    dayOfWeek: 'Tuesday',
    relative: '3 years ago',
    inZone: {
        zone: 'Asia/Tokyo',
        text: 'Wednesday, November 15, 2023 at 7:13:20 AM GMT+9',
    },
};

export const TIMESTAMP_ENDPOINTS: Endpoint[] = [
    {
        slug: 'convert',
        task: 'timestamp-convert',
        summary: 'Convert',
        description:
            'A Unix time (seconds or milliseconds) or a date, in every way of writing it: Unix, ISO 8601, RFC 2822, the date and time in UTC, the weekday, how long ago, and in a zone you pick.',
        input: 'text',
        inputAbout: 'A Unix time (1700000000 or 1700000000000) or a date (2025-01-31T09:00:00Z)',
        options: stampOptions,
        run: (o, input) => stamp(input, o.zone as string),
        shape: asData,
        example: {
            body: { input: '1700000000', options: { zone: 'Asia/Tokyo' } },
            result: STAMP_RESULT,
            // "relative" moves with the clock
            varies: true,
        },
    },
    {
        slug: 'now',
        task: 'timestamp-convert',
        summary: 'Now',
        description: 'The time now, in every way the Convert endpoint writes a moment.',
        input: 'none',
        options: stampOptions,
        run: (o) => stamp(String(Date.now()), o.zone as string),
        shape: asData,
        example: {
            body: { options: { zone: 'Asia/Tokyo' } },
            result: STAMP_RESULT,
            varies: true,
        },
    },
    {
        slug: 'diff',
        task: 'timestamp-diff',
        summary: 'Date difference',
        description:
            'The time between two dates: years, months and days, total days, weeks, and business days (Monday to Friday, minus the holidays you send).',
        input: 'none',
        options: z.object({
            start: day('The start date'),
            end: day('The end date'),
            includeEnd: z
                .boolean()
                .default(false)
                .describe('Count the end date too (1st to 3rd is 3 days)'),
            holidays,
        }),
        run: (o) => {
            const d = difference(o.start as string, o.end as string, {
                includeEnd: o.includeEnd as boolean,
                holidays: holidaySet(o.holidays as string[]),
            });
            return carrying(datesText(differenceRows(d)), 'date-difference.txt', d);
        },
        shape: asData,
        example: {
            body: {
                options: {
                    start: '2025-12-22',
                    end: '2026-01-05',
                    holidays: ['2025-12-25', '2025-12-26', '2026-01-01'],
                },
            },
            result: {
                start: '2025-12-22',
                end: '2026-01-05',
                backwards: false,
                years: 0,
                months: 0,
                days: 14,
                text: '14 days',
                totalDays: 14,
                weeks: 2,
                weeksDays: 0,
                totalHours: 336,
                businessDays: 7,
                weekendDays: 4,
                holidays: 3,
            },
        },
    },
    {
        slug: 'add',
        task: 'timestamp-add',
        summary: 'Add to a date',
        description:
            'A date plus or minus days, weeks, months, years or business days. Months keep the day or fall back to the month’s last day (January 31 + 1 month is February 28); business days skip weekends and the holidays you send.',
        input: 'none',
        options: z.object({
            start: day('The start date'),
            amount: z
                .number()
                .int()
                .min(-100_000)
                .max(100_000)
                .describe('How many; negative to go back'),
            unit: z
                .enum(UNITS)
                .default('days')
                .describe(`One of: ${UNITS.join(', ')}`),
            holidays,
        }),
        run: (o) => {
            const a = addTo(
                o.start as string,
                o.amount as number,
                o.unit as Unit,
                holidaySet(o.holidays as string[]),
            );
            return carrying(datesText(addedRows(a)), 'date.txt', a);
        },
        shape: asData,
        example: {
            body: {
                options: {
                    start: '2025-12-23',
                    amount: 3,
                    unit: 'business days',
                    holidays: ['2025-12-25', '2025-12-26'],
                },
            },
            result: {
                start: '2025-12-23',
                result: '2025-12-30',
                weekday: 'Tuesday',
                calendarDays: 7,
            },
        },
    },
];

// ---------- Timezones ----------

const place = (where: string, moment: Date, label?: string) => {
    const p = clockAt(moment, where);
    return {
        zone: where,
        ...(label && { label }),
        time: p.time,
        date: p.date,
        offset: p.offset,
        partOfDay: timeOfDay(p.hour).name,
    };
};

type Countries = Country[];
let countries: Countries | undefined;
const loadCountries = async () => {
    countries ??= knownCountries(
        (await import('@legacy/timezones/data/countries.json')).default as Countries,
    );
};
const REGIONS = [
    'Africa',
    'America',
    'Antarctica',
    'Arctic',
    'Asia',
    'Atlantic',
    'Australia',
    'Europe',
    'Indian',
    'Pacific',
] as const;

export const TIMEZONES_ENDPOINTS: Endpoint[] = [
    {
        slug: 'clock',
        task: 'tz-world-clock',
        summary: 'World clock',
        description:
            'The time in each place you list: time, date, UTC offset and part of the day. Leave zones out for the world clock’s own places.',
        input: 'none',
        options: z.object({
            zones: z
                .array(z.string().refine(knownZone, 'Not a time zone: use an IANA name'))
                .min(1)
                .max(50)
                .default(DEFAULT_CITIES.map((c) => c.zone))
                .describe('IANA time zones, like ["Europe/London", "Asia/Tokyo"] (up to 50)'),
            at,
        }),
        run: (o) => {
            const moment = momentOf(o.at);
            const label = (zoneId: string) => DEFAULT_CITIES.find((c) => c.zone === zoneId)?.label;
            const list = (o.zones as string[]).map((zoneId) =>
                place(zoneId, moment, label(zoneId)),
            );
            return carrying(
                list
                    .map((p) => `${p.label ?? p.zone}: ${p.time} · ${p.date} · ${p.offset}`)
                    .join('\n'),
                'world-clock.txt',
                { at: moment.toISOString(), places: list },
            );
        },
        shape: asData,
        example: {
            body: {
                options: { zones: ['Europe/London', 'Asia/Dhaka'], at: '2025-06-01T12:00:00Z' },
            },
            result: {
                at: '2025-06-01T12:00:00.000Z',
                places: [
                    {
                        zone: 'Europe/London',
                        label: 'London',
                        time: '13:00:00',
                        date: 'Sun, Jun 1',
                        offset: 'GMT+1',
                        partOfDay: 'Day',
                    },
                    {
                        zone: 'Asia/Dhaka',
                        label: 'Dhaka',
                        time: '18:00:00',
                        date: 'Sun, Jun 1',
                        offset: 'GMT+6',
                        partOfDay: 'Evening',
                    },
                ],
            },
        },
    },
    {
        slug: 'countries',
        task: 'tz-browse',
        summary: 'By country',
        description:
            'Countries and their time zones, with the time and UTC offset of each. Search a name, a country code, a zone or an offset (+5:30, utc-3); leave input out for every country.',
        input: 'text',
        inputAbout: 'What to find: a country, a code (JP), a zone (Kolkata) or an offset (+5:30)',
        optionalInput: true,
        options: z.object({
            region: z
                .enum(['all', ...REGIONS])
                .default('all')
                .describe(`Only this region: all, ${REGIONS.join(', ')}`),
            at,
        }),
        ready: loadCountries,
        run: (o, input) => {
            if (!countries) throw new Error('The country list is still loading; try again.');
            const moment = momentOf(o.at);
            const query = input.trim().toLowerCase();
            const offsetQuery = offsetQueryOf(query);
            const list = countries
                .map((c) => ({
                    c,
                    zones: c.timezones.map((zoneId) => ({
                        zone: zoneId,
                        ...zoneAt(zoneId, moment),
                    })),
                }))
                .filter(({ c, zones }) => countryMatches(c, zones, query, offsetQuery))
                .filter(({ c }) => o.region === 'all' || regionOf(c) === o.region)
                .map(({ c, zones }) => ({
                    code: c.code,
                    name: c.name,
                    region: regionOf(c),
                    zones: zones.map((zz) => ({
                        zone: zz.zone,
                        time: zz.time,
                        weekday: zz.weekday,
                        offset: zz.offset,
                    })),
                }));
            return carrying(
                list
                    .map(
                        (c) =>
                            `${c.name} (${c.code})\n${c.zones.map((zz) => `  ${zz.zone}  ${zz.offset}  ${zz.weekday} ${zz.time}`).join('\n')}`,
                    )
                    .join('\n'),
                'time-zones.txt',
                { at: moment.toISOString(), list },
            );
        },
        shape: (r) => {
            const { at: when, list } = dataOf<{ at: string; list: object[] }>(r);
            return { at: when, count: list.length, countries: list };
        },
        example: {
            body: { input: 'japan', options: { at: '2025-06-01T12:00:00Z' } },
            result: {
                at: '2025-06-01T12:00:00.000Z',
                count: 1,
                countries: [
                    {
                        code: 'JP',
                        name: 'Japan',
                        region: 'Asia',
                        zones: [
                            { zone: 'Asia/Tokyo', time: '21:00', weekday: 'Sun', offset: 'UTC+9' },
                        ],
                    },
                ],
            },
        },
    },
];

// ---------- Units ----------

const SYSTEMS = ['decimal', 'binary'] as const;
const DATA_IDS = [...new Set([...DECIMAL_UNITS, ...BINARY_UNITS].map((u) => u.id))] as [
    string,
    ...string[],
];
const TIME_IDS = TIME_UNITS.map((u) => u.id) as [string, ...string[]];
const amount = z.number().finite().default(1).describe('The amount to convert');
/** Each unit: its id (what "unit" takes), symbol, name, the amount, and as the page writes it. */
const unitList = (
    units: { id: string; shortLabel: string; label: string }[],
    rows: { value: string }[],
    amountIn: (u: { id: string }) => number,
) =>
    units.map((u, i) => ({
        unit: u.id,
        symbol: u.shortLabel,
        name: u.label,
        value: amountIn(u),
        text: rows[i].value,
    }));

/** "2025-03-30T09:00" (a wall-clock time, no zone). */
const WALL = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
const zoneTime = (zoneId: string, moment: Date) => ({
    zone: zoneId,
    time: formatTimeInZone(moment, zoneId),
    offset: getTimezoneOffsetLabel(zoneId, moment),
});

export const UNITS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'data',
        task: 'unit-data',
        summary: 'Data size',
        description:
            'A data size in every unit, decimal (1 KB = 1,000 bytes) or binary (1 KiB = 1,024 bytes).',
        input: 'none',
        options: z.object({
            value: amount,
            unit: z
                .enum(DATA_IDS)
                .default('gb')
                .describe(`The unit it is in: ${DATA_IDS.join(', ')}`),
            system: z
                .enum(SYSTEMS)
                .default('decimal')
                .describe('"decimal" (KB, MB…) or "binary" (KiB, MiB…)'),
        }),
        run: (o) => {
            const system = o.system as UnitSystem;
            const unit = dataUnitIn(o.unit as string, system);
            const value = o.value as number;
            const rows = dataRows(value, unit.id, system);
            const units = system === 'binary' ? BINARY_UNITS : DECIMAL_UNITS;
            return carrying(rowsText(rows), 'data-sizes.txt', {
                value,
                unit: unit.id,
                system,
                sizes: unitList(units, rows, (u) => convertDataSize(value, unit.id, u.id, system)),
            });
        },
        shape: asData,
        example: {
            body: { options: { value: 1.5, unit: 'gb' } },
            result: {
                value: 1.5,
                unit: 'gb',
                system: 'decimal',
                sizes: [
                    {
                        unit: 'b',
                        symbol: 'B',
                        name: 'Bytes',
                        value: 1500000000,
                        text: '1,500,000,000 B',
                    },
                    {
                        unit: 'kb',
                        symbol: 'KB',
                        name: 'Kilobytes',
                        value: 1500000,
                        text: '1,500,000 KB',
                    },
                    { unit: 'mb', symbol: 'MB', name: 'Megabytes', value: 1500, text: '1,500 MB' },
                    { unit: 'gb', symbol: 'GB', name: 'Gigabytes', value: 1.5, text: '1.5 GB' },
                    {
                        unit: 'tb',
                        symbol: 'TB',
                        name: 'Terabytes',
                        value: 0.0015,
                        text: '0.0015 TB',
                    },
                    {
                        unit: 'pb',
                        symbol: 'PB',
                        name: 'Petabytes',
                        value: 0.0000015,
                        text: '0.0000015 PB',
                    },
                    {
                        unit: 'eb',
                        symbol: 'EB',
                        name: 'Exabytes',
                        value: 1.5e-9,
                        text: '1.5e-9 EB',
                    },
                ],
            },
        },
    },
    {
        slug: 'time',
        task: 'unit-time',
        summary: 'Time unit',
        description:
            'A duration in every unit from nanoseconds to years (months count as 30 days, years as 365), and readable (“1 d, 2 h”).',
        input: 'none',
        options: z.object({
            value: amount,
            unit: z
                .enum(TIME_IDS)
                .default('h')
                .describe(`The unit it is in: ${TIME_IDS.join(', ')}`),
        }),
        run: (o) => {
            const value = o.value as number;
            const unit = TIME_UNITS.find((u) => u.id === o.unit)!;
            const rows = timeRows(value, unit.id);
            const seconds = value * unit.seconds;
            return carrying(`${rowsText(rows)}\nReadable: ${readable(seconds)}`, 'durations.txt', {
                value,
                unit: unit.id,
                readable: readable(seconds),
                durations: unitList(TIME_UNITS, rows, (u) =>
                    convertTimeDuration(value, unit.id, u.id),
                ),
            });
        },
        shape: asData,
        example: {
            body: { options: { value: 90, unit: 'min' } },
            result: {
                value: 90,
                unit: 'min',
                readable: '1 h, 30 min',
                durations: [
                    {
                        unit: 'ns',
                        symbol: 'ns',
                        name: 'Nanoseconds',
                        value: 5400000000000,
                        text: '5,400,000,000,000 ns',
                    },
                    {
                        unit: 'us',
                        symbol: 'μs',
                        name: 'Microseconds',
                        value: 5400000000,
                        text: '5,400,000,000 μs',
                    },
                    {
                        unit: 'ms',
                        symbol: 'ms',
                        name: 'Milliseconds',
                        value: 5400000,
                        text: '5,400,000 ms',
                    },
                    { unit: 's', symbol: 's', name: 'Seconds', value: 5400, text: '5,400 s' },
                    { unit: 'min', symbol: 'min', name: 'Minutes', value: 90, text: '90 min' },
                    { unit: 'h', symbol: 'h', name: 'Hours', value: 1.5, text: '1.5 h' },
                    { unit: 'd', symbol: 'd', name: 'Days', value: 0.0625, text: '0.0625 d' },
                    {
                        unit: 'wk',
                        symbol: 'wk',
                        name: 'Weeks',
                        value: 0.008928571428571428,
                        text: '0.008928571429 wk',
                    },
                    {
                        unit: 'mo',
                        symbol: 'mo',
                        name: 'Months (30d)',
                        value: 0.0020833333333333333,
                        text: '0.002083333333 mo',
                    },
                    {
                        unit: 'yr',
                        symbol: 'yr',
                        name: 'Years (365d)',
                        value: 0.00017123287671232877,
                        text: '0.0001712328767 yr',
                    },
                ],
            },
        },
    },
    {
        slug: 'timezone',
        task: 'unit-timezone',
        summary: 'Timezone',
        description:
            'A date and time in one zone, in another (and in the popular zones), with the day it is there.',
        input: 'none',
        options: z.object({
            time: z
                .string()
                .regex(WALL, 'Write it as 2025-03-30T09:00')
                .describe('The wall-clock date and time, like 2025-03-30T09:00'),
            from: zone('UTC', 'The zone it is in'),
            to: zone('America/New_York', 'The zone to convert it to'),
        }),
        run: (o) => {
            const moment = wallTimeIn(o.time as string, o.from as string);
            if (!moment) throw new Error('Write the time as 2025-03-30T09:00.');
            const from = o.from as string;
            const to = o.to as string;
            const DAY = (id: string) =>
                new Intl.DateTimeFormat('en-CA', { timeZone: id }).format(moment);
            const shift =
                DAY(to) === DAY(from)
                    ? 'same day'
                    : DAY(to) > DAY(from)
                      ? 'next day'
                      : 'previous day';
            const world = POPULAR_TIMEZONES.filter((zz) => zz.id !== from && zz.id !== to).map(
                (zz) => ({ ...zoneTime(zz.id, moment), label: zz.label }),
            );
            const data = {
                at: moment.toISOString(),
                from: zoneTime(from, moment),
                to: { ...zoneTime(to, moment), day: shift },
                world,
            };
            return carrying(
                [data.from, data.to, ...world]
                    .map((p) => `${p.zone}: ${p.time} (${p.offset})`)
                    .join('\n'),
                'timezones.txt',
                data,
            );
        },
        shape: asData,
        example: {
            body: {
                options: { time: '2025-03-30T09:00', from: 'Europe/Berlin', to: 'Asia/Tokyo' },
            },
            result: {
                at: '2025-03-30T07:00:00.000Z',
                from: { zone: 'Europe/Berlin', time: 'Mar 30, 2025, 09:00:00 AM', offset: 'GMT+2' },
                to: {
                    zone: 'Asia/Tokyo',
                    time: 'Mar 30, 2025, 04:00:00 PM',
                    offset: 'GMT+9',
                    day: 'same day',
                },
                world: [
                    {
                        zone: 'UTC',
                        time: 'Mar 30, 2025, 07:00:00 AM',
                        offset: 'GMT+0',
                        label: 'UTC',
                    },
                    {
                        zone: 'America/New_York',
                        time: 'Mar 30, 2025, 03:00:00 AM',
                        offset: 'GMT-4',
                        label: 'New York',
                    },
                    {
                        zone: 'America/Chicago',
                        time: 'Mar 30, 2025, 02:00:00 AM',
                        offset: 'GMT-5',
                        label: 'Chicago',
                    },
                    {
                        zone: 'America/Denver',
                        time: 'Mar 30, 2025, 01:00:00 AM',
                        offset: 'GMT-6',
                        label: 'Denver',
                    },
                    {
                        zone: 'America/Los_Angeles',
                        time: 'Mar 30, 2025, 12:00:00 AM',
                        offset: 'GMT-7',
                        label: 'Los Angeles',
                    },
                    {
                        zone: 'America/Sao_Paulo',
                        time: 'Mar 30, 2025, 04:00:00 AM',
                        offset: 'GMT-3',
                        label: 'São Paulo',
                    },
                    {
                        zone: 'Europe/London',
                        time: 'Mar 30, 2025, 08:00:00 AM',
                        offset: 'GMT+1',
                        label: 'London',
                    },
                    {
                        zone: 'Europe/Paris',
                        time: 'Mar 30, 2025, 09:00:00 AM',
                        offset: 'GMT+2',
                        label: 'Paris',
                    },
                    {
                        zone: 'Europe/Moscow',
                        time: 'Mar 30, 2025, 10:00:00 AM',
                        offset: 'GMT+3',
                        label: 'Moscow',
                    },
                    {
                        zone: 'Asia/Dubai',
                        time: 'Mar 30, 2025, 11:00:00 AM',
                        offset: 'GMT+4',
                        label: 'Dubai',
                    },
                    {
                        zone: 'Asia/Kolkata',
                        time: 'Mar 30, 2025, 12:30:00 PM',
                        offset: 'GMT+5:30',
                        label: 'Kolkata',
                    },
                    {
                        zone: 'Asia/Shanghai',
                        time: 'Mar 30, 2025, 03:00:00 PM',
                        offset: 'GMT+8',
                        label: 'Shanghai',
                    },
                    {
                        zone: 'Asia/Seoul',
                        time: 'Mar 30, 2025, 04:00:00 PM',
                        offset: 'GMT+9',
                        label: 'Seoul',
                    },
                    {
                        zone: 'Australia/Sydney',
                        time: 'Mar 30, 2025, 06:00:00 PM',
                        offset: 'GMT+11',
                        label: 'Sydney',
                    },
                    {
                        zone: 'Pacific/Auckland',
                        time: 'Mar 30, 2025, 08:00:00 PM',
                        offset: 'GMT+13',
                        label: 'Auckland',
                    },
                ],
            },
        },
    },
];

// ---------- CSS units ----------

const CSS_IDS = CSS_UNITS.map((u) => u.id) as [string, ...string[]];
const size = (fallback: number, about: string) =>
    z.number().positive().default(fallback).describe(`${about} in px (default ${fallback})`);
const num = (n: number) => String(parseFloat(n.toFixed(4)));

export const CSS_UNITS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'convert',
        task: 'css-unit-convert',
        summary: 'Convert',
        description:
            'A CSS length in every unit: px, pt, cm, mm, in, rem, em, %, vw, vh, vmin and vmax, for a root font size and a viewport you set.',
        input: 'none',
        options: z.object({
            value: z.number().finite().default(16).describe('The length to convert'),
            unit: z
                .enum(CSS_IDS)
                .default('px')
                .describe(`The unit it is in: ${CSS_IDS.join(', ')}`),
            rootFontSize: size(DEFAULT_CONFIG.rootFontSize, 'The root font size'),
            viewportWidth: size(DEFAULT_CONFIG.viewportWidth, 'The viewport width'),
            viewportHeight: size(DEFAULT_CONFIG.viewportHeight, 'The viewport height'),
        }),
        run: (o) => {
            const config = {
                rootFontSize: o.rootFontSize as number,
                viewportWidth: o.viewportWidth as number,
                viewportHeight: o.viewportHeight as number,
            };
            const value = o.value as number;
            const unit = o.unit as string;
            const all = convertToAll(value, unit, config);
            const px = toPx(value, unit, config);
            const units = all.map((r) => ({
                unit: r.unit.id,
                name: r.unit.label,
                group: r.unit.group,
                value: r.value,
                text: r.formatted,
            }));
            return carrying(
                all.map((r) => `${r.unit.shortLabel}: ${r.formatted}`).join('\n'),
                'css-units.txt',
                {
                    px: Number(num(px)),
                    fontSize: `font-size: ${num(px / config.rootFontSize)}rem;`,
                    units,
                },
            );
        },
        shape: asData,
        example: {
            body: { options: { value: 24, unit: 'px' } },
            result: {
                px: 24,
                fontSize: 'font-size: 1.5rem;',
                units: [
                    { unit: 'px', name: 'Pixels', group: 'absolute', value: 24, text: '24px' },
                    { unit: 'pt', name: 'Points', group: 'absolute', value: 18, text: '18pt' },
                    {
                        unit: 'cm',
                        name: 'Centimeters',
                        group: 'absolute',
                        value: 0.635,
                        text: '0.635cm',
                    },
                    {
                        unit: 'mm',
                        name: 'Millimeters',
                        group: 'absolute',
                        value: 6.35,
                        text: '6.35mm',
                    },
                    { unit: 'in', name: 'Inches', group: 'absolute', value: 0.25, text: '0.25in' },
                    {
                        unit: 'rem',
                        name: 'Root em',
                        group: 'relative-font',
                        value: 1.5,
                        text: '1.5rem',
                    },
                    { unit: 'em', name: 'Em', group: 'relative-font', value: 1.5, text: '1.5em' },
                    {
                        unit: 'vw',
                        name: 'Viewport Width',
                        group: 'relative-viewport',
                        value: 1.25,
                        text: '1.25vw',
                    },
                    {
                        unit: 'vh',
                        name: 'Viewport Height',
                        group: 'relative-viewport',
                        value: 2.2222222222222223,
                        text: '2.2222vh',
                    },
                    {
                        unit: 'vmin',
                        name: 'Viewport Min',
                        group: 'relative-viewport',
                        value: 2.2222222222222223,
                        text: '2.2222vmin',
                    },
                    {
                        unit: 'vmax',
                        name: 'Viewport Max',
                        group: 'relative-viewport',
                        value: 1.25,
                        text: '1.25vmax',
                    },
                    {
                        unit: '%',
                        name: 'Percent (root font)',
                        group: 'relative-font',
                        value: 150,
                        text: '150%',
                    },
                ],
            },
        },
    },
];

// ---------- Number base ----------

const BASES = { binary: 2, octal: 8, decimal: 10, hex: 16 } as const;
type BaseName = keyof typeof BASES;

export const NUMBER_BASE_ENDPOINTS: Endpoint[] = [
    {
        slug: 'convert',
        task: 'number-base-convert',
        summary: 'Convert',
        description:
            'A whole number in binary, octal, decimal and hex, plus another base (2–36), its bits at a width, and its ASCII character. A 0x, 0b or 0o prefix picks the base; underscores are ignored.',
        input: 'text',
        inputAbout: 'The number: 255, 0xff, 0b1111_1111 or 0o377',
        options: z.object({
            readAs: z
                .enum(Object.keys(BASES) as [BaseName, ...BaseName[]])
                .default('decimal')
                .describe(
                    'The base to read it in when it has no prefix: binary, octal, decimal, hex',
                ),
            bits: z
                .union(BIT_WIDTHS.map((w) => z.literal(w)) as unknown as [z.ZodLiteral<number>])
                .default(32)
                .describe('Bit width: 8, 16, 32 or 64'),
            signed: z
                .boolean()
                .default(false)
                .describe('Read it as a signed (two’s complement) number'),
            alsoBase: z
                .number()
                .int()
                .min(2)
                .max(36)
                .default(36)
                .describe('Also write it in this base (2–36)'),
        }),
        run: (o, input) => {
            const read = readNumber(input, BASES[o.readAs as BaseName]);
            if (!read.valid)
                throw new Error(
                    `“${input.trim()}” has digits a ${RADIX_NAME[read.radix]} number can’t have. Set readAs to another base, or check the digits.`,
                );
            const rows = numberRows(
                read.value,
                read.radix,
                o.bits as 8 | 16 | 32 | 64,
                o.signed as boolean,
                o.alsoBase as number,
            );
            const get = (label: string) => rows.find((r) => r.label === label)?.value;
            const custom = rows.find((r) => r.detail === 'Custom base');
            const ascii = get('ASCII');
            return carrying(rowsText(rows), 'number-bases.txt', {
                readAs: RADIX_NAME[read.radix],
                binary: get('Binary'),
                octal: get('Octal'),
                decimal: get('Decimal'),
                hex: get('Hex'),
                ...(custom && { [`base${o.alsoBase as number}`]: custom.value }),
                ...(get('Bits') && { bits: get('Bits') }),
                ...(ascii && { ascii }),
            });
        },
        shape: asData,
        example: {
            body: { input: '0xff', options: { bits: 16 } },
            result: {
                readAs: 'hex',
                binary: '0b1111 1111',
                octal: '0o377',
                decimal: '255',
                hex: '0xFF',
                base36: '73',
                bits: '0000 0000 1111 1111',
            },
        },
    },
];

// ---------- Color ----------

const MODES = [
    'shades',
    'tints',
    'darker',
    'analogous',
    'complementary',
    'triadic',
    'split-complementary',
    'tetradic',
] as const satisfies readonly PaletteMode[];
const colorIn = (input: string) => {
    const c = parseColor(input);
    if (!c)
        throw new Error(
            `“${input.trim()}” isn’t a color. Use #6366f1, rgb(99 102 241), hsl(239 84% 67%) or oklch(0.55 0.2 278).`,
        );
    return c;
};
const COLOR_ABOUT = 'A color in HEX, RGB, HSL, HSV or OKLCH';

export const COLOR_ENDPOINTS: Endpoint[] = [
    {
        slug: 'convert',
        task: 'color-picker',
        summary: 'Convert',
        description:
            'A color in HEX, RGB, HSL, HSV and OKLCH, as a CSS variable, and its contrast on white and on black.',
        input: 'text',
        inputAbout: COLOR_ABOUT,
        options: z.object({}).strict(),
        run: (_o, input) => {
            const c: ColorState = colorIn(input);
            const f = formats(c);
            const data = {
                ...f,
                hsv: formatHsv(c),
                css: `--color: ${f.hex};`,
                alpha: c.alpha,
                contrast: { onWhite: contrast(c, 'white'), onBlack: contrast(c, 'black') },
            };
            return carrying(
                `HEX: ${f.hex}\nRGB: ${f.rgb}\nHSL: ${f.hsl}\nHSV: ${data.hsv}\nOKLCH: ${f.oklch}\nCSS variable: ${data.css}\nOn white: ${data.contrast.onWhite}\nOn black: ${data.contrast.onBlack}`,
                'color.txt',
                data,
            );
        },
        shape: asData,
        example: {
            body: { input: 'rgb(99 102 241)' },
            result: {
                hex: '#6366f1',
                rgb: 'rgb(99, 102, 241)',
                hsl: 'hsl(239, 84%, 67%)',
                hsv: 'hsv(239, 58.92%, 94.51%)',
                oklch: 'oklch(0.585 0.204 277.1)',
                css: '--color: #6366f1;',
                alpha: 1,
                contrast: { onWhite: '4.47 : 1 · AA large text only', onBlack: '4.70 : 1 · AA' },
            },
        },
    },
    {
        slug: 'palette',
        task: 'color-palette',
        summary: 'Palette',
        description:
            'A palette from a base color: full lightness scale, tints, darker shades or a color harmony.',
        input: 'text',
        inputAbout: COLOR_ABOUT,
        options: z.object({
            mode: z
                .enum(MODES)
                .default('shades')
                .describe(`The harmony: ${MODES.join(', ')}`),
        }),
        run: (o, input) => {
            const base = colorIn(input);
            const colors = generatePaletteByMode(base.hsl, o.mode as PaletteMode).map((c) => {
                const f = formats(c);
                return { hex: f.hex, rgb: f.rgb, hsl: f.hsl };
            });
            return carrying(colors.map((c) => c.hex).join('\n'), 'palette.txt', {
                base: formats(base).hex,
                mode: o.mode,
                colors,
            });
        },
        shape: asData,
        example: {
            body: { input: '#6366f1', options: { mode: 'triadic' } },
            result: {
                base: '#6366f1',
                mode: 'triadic',
                colors: [
                    { hex: '#6467f2', rgb: 'rgb(100, 103, 242)', hsl: 'hsl(239, 84%, 67%)' },
                    { hex: '#f26467', rgb: 'rgb(242, 100, 103)', hsl: 'hsl(359, 84%, 67%)' },
                    { hex: '#67f264', rgb: 'rgb(103, 242, 100)', hsl: 'hsl(119, 84%, 67%)' },
                ],
            },
        },
    },
];
