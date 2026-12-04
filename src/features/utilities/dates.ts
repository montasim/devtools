/**
 * Date calculator: differences between calendar days and adding to them. Everything works on whole
 * days (YYYY-MM-DD, counted in UTC), so time zones and daylight saving can't shift a result.
 */

const DAY = 86_400_000;
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Midnight UTC in ms; months and days overflow like Date.UTC, but years under 100 stay as given. */
const utc = (y: number, m: number, d: number) => new Date(0).setUTCFullYear(y, m, d);

/** Days since 1970-01-01 for a YYYY-MM-DD date, or null when it isn't a real date. */
export function dayOf(text: string): number | null {
    const m = ISO_DAY.exec(text.trim());
    if (!m) return null;
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const ms = utc(y, mo - 1, d);
    const back = new Date(ms);
    // 2025-02-30 rolls over to March: not a real date
    if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d)
        return null;
    return ms / DAY;
}

export const isoOf = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);
export const weekdayOf = (day: number) =>
    new Date(day * DAY).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
// 1970-01-01 was a Thursday
const isWeekend = (day: number) => [0, 6].includes((((day + 4) % 7) + 7) % 7);

export const dateError = (text: string, what = 'date') =>
    !text.trim()
        ? `Enter the ${what}`
        : dayOf(text) === null
          ? `Not a real ${what}: use YYYY-MM-DD, like 2025-03-31`
          : '';

/** Holidays from a list: one date per line, or separated by commas or spaces. */
export function holidaysOf(text: string): { days: Set<number>; bad: string[] } {
    const days = new Set<number>();
    const bad: string[] = [];
    for (const part of text.split(/[\s,;]+/).filter(Boolean)) {
        const d = dayOf(part);
        if (d === null) bad.push(part);
        else days.add(d);
    }
    return { days, bad };
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Add months to a calendar day, keeping the day of month or the month's last day (Jan 31 + 1 → Feb 28). */
function addMonths(day: number, months: number): number {
    const d = new Date(day * DAY);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + months;
    const last = new Date(utc(y, m + 1, 0)).getUTCDate();
    return utc(y, m, Math.min(d.getUTCDate(), last)) / DAY;
}

export interface Difference {
    start: string;
    end: string;
    /** True when the end is before the start; the numbers are then counted backwards. */
    backwards: boolean;
    years: number;
    months: number;
    days: number;
    /** "1 year, 2 months and 3 days". */
    text: string;
    totalDays: number;
    weeks: number;
    weeksDays: number;
    totalHours: number;
    /** Monday to Friday, minus holidays. */
    businessDays: number;
    weekendDays: number;
    holidays: number;
}

/**
 * From `start` to `end`. Days are counted up to the end date; `includeEnd` counts the end date too
 * (a booking from the 1st to the 3rd is 3 days). Business days skip weekends and the given holidays.
 */
export function difference(
    startText: string,
    endText: string,
    { includeEnd = false, holidays = new Set<number>() } = {},
): Difference {
    const a = dayOf(startText);
    const b = dayOf(endText);
    if (a === null) throw new Error(dateError(startText, 'start date'));
    if (b === null) throw new Error(dateError(endText, 'end date'));
    const backwards = b < a;
    const [from, to] = backwards ? [b, a] : [a, b];
    const last = to + (includeEnd ? 1 : 0);

    // Whole years, then whole months, then days, from the earlier date
    let years = 0;
    while (addMonths(from, (years + 1) * 12) <= last) years++;
    let months = 0;
    while (addMonths(from, years * 12 + months + 1) <= last) months++;
    const days = last - addMonths(from, years * 12 + months);

    let businessDays = 0;
    let weekendDays = 0;
    let holidayCount = 0;
    for (let d = from; d < last; d++) {
        if (isWeekend(d)) weekendDays++;
        else if (holidays.has(d)) holidayCount++;
        else businessDays++;
    }
    const parts = [
        years && plural(years, 'year'),
        months && plural(months, 'month'),
        (days || (!years && !months)) && plural(days, 'day'),
    ].filter(Boolean) as string[];
    const totalDays = last - from;
    return {
        start: isoOf(a),
        end: isoOf(b),
        backwards,
        years,
        months,
        days,
        text:
            parts.length > 1
                ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`
                : parts[0],
        totalDays,
        weeks: Math.floor(totalDays / 7),
        weeksDays: totalDays % 7,
        totalHours: totalDays * 24,
        businessDays,
        weekendDays,
        holidays: holidayCount,
    };
}

export const UNITS = ['days', 'weeks', 'months', 'years', 'business days'] as const;
export type Unit = (typeof UNITS)[number];

export interface Added {
    start: string;
    result: string;
    weekday: string;
    /** Calendar days from the start to the result (negative when subtracting). */
    calendarDays: number;
}

/** `start` plus (or minus) `amount` of `unit`. Business days skip weekends and the given holidays. */
export function addTo(
    startText: string,
    amount: number,
    unit: Unit,
    holidays = new Set<number>(),
): Added {
    const start = dayOf(startText);
    if (start === null) throw new Error(dateError(startText, 'start date'));
    if (!Number.isInteger(amount) || Math.abs(amount) > 100_000)
        throw new Error('The amount must be a whole number up to 100,000');
    let day: number;
    if (unit === 'days') day = start + amount;
    else if (unit === 'weeks') day = start + amount * 7;
    else if (unit === 'months') day = addMonths(start, amount);
    else if (unit === 'years') day = addMonths(start, amount * 12);
    else {
        // Step a day at a time, counting only working days
        const step = Math.sign(amount);
        let left = Math.abs(amount);
        day = start;
        while (left > 0) {
            day += step;
            if (!isWeekend(day) && !holidays.has(day)) left--;
        }
    }
    // Keep inside what Date can show (years 0–9999 in ISO form)
    if (day < dayOf('0001-01-01')! || day > dayOf('9999-12-31')!)
        throw new Error('The result falls outside the years 1 to 9999');
    return {
        start: isoOf(start),
        result: isoOf(day),
        weekday: weekdayOf(day),
        calendarDays: day - start,
    };
}

const n = (v: number) => v.toLocaleString('en-US');

/** What the page shows and the downloads hold, one row per figure. */
export function differenceRows(d: Difference): { label: string; value: string; detail?: string }[] {
    return [
        {
            label: 'Difference',
            value: d.text,
            detail: d.backwards ? 'The end is before the start' : undefined,
        },
        { label: 'Total days', value: n(d.totalDays) },
        {
            label: 'Weeks',
            value: d.weeksDays
                ? `${n(d.weeks)} weeks and ${plural(d.weeksDays, 'day')}`
                : `${n(d.weeks)} weeks`,
        },
        {
            label: 'Business days',
            value: n(d.businessDays),
            detail: 'Monday to Friday, minus holidays',
        },
        { label: 'Weekend days', value: n(d.weekendDays) },
        ...(d.holidays ? [{ label: 'Holidays', value: n(d.holidays), detail: 'On weekdays' }] : []),
        { label: 'Hours', value: n(d.totalHours) },
        { label: 'Start', value: d.start, detail: weekdayOf(dayOf(d.start)!) },
        { label: 'End', value: d.end, detail: weekdayOf(dayOf(d.end)!) },
    ];
}

export function addedRows(a: Added): { label: string; value: string; detail?: string }[] {
    return [
        { label: 'Date', value: a.result, detail: a.weekday },
        {
            label: 'Calendar days',
            value: n(a.calendarDays),
            detail: a.calendarDays < 0 ? 'Before the start' : 'After the start',
        },
        { label: 'Start', value: a.start, detail: weekdayOf(dayOf(a.start)!) },
    ];
}

export const rowsText = (rows: { label: string; value: string }[]) =>
    rows.map((r) => `${r.label}: ${r.value}`).join('\n');
