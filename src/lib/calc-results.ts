import { americanUnit } from '@/lib/american-units';
import { evaluate, notedNumber, type Notation } from '@/lib/calculator';
import { DEV_CALCS, type DevCalcResult } from '@/lib/dev-calc';
import { GROWTH_CALCS, subscriptionForecast } from '@/lib/growth-calc';
import { below, fromPool } from '@/lib/sec-gen';
import { STARTUP_CALCS } from '@/lib/startup-calc';
import { fieldShown, type SettingField } from '@/lib/tool-settings';

type Value = string | number | boolean;
type Values = Record<string, Value | undefined>;
export type CalcTable = { columns: string[]; rows: string[][] };
export type CalcChart = {
    title: string;
    across: string;
    up: string;
    points: (readonly [string, number])[];
};
export type CalcResult = DevCalcResult & { table?: CalcTable; chart?: CalcChart };

const n = (v: Value | undefined) => {
    const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, ''));
    return Number.isFinite(x) ? x : NaN;
};
const s = (v: Value | undefined) => String(v ?? '');
export const fmt = (x: number, digits = 2) =>
    Number.isFinite(x) ? x.toLocaleString('en-GB', { maximumFractionDigits: digits }) : '—';
const money = (x: number) =>
    Number.isFinite(x)
        ? x.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : '—';
export const short = (x: number) =>
    !Number.isFinite(x)
        ? '—'
        : x && (Math.abs(x) < 1 || Math.abs(x) >= 1e15)
          ? Math.abs(x) < 1e-6 || Math.abs(x) >= 1e15
              ? x
                    .toPrecision(6)
                    .replace(/\.?0+(?=e)/, '')
                    .replace('e', ' × 10^')
                    .replace('^+', '^')
              : x.toLocaleString('en-GB', { maximumSignificantDigits: 5 })
          : fmt(x, 4);
const powerOfTen = (x: bigint) =>
    x
        .toLocaleString('en-GB', {
            notation: 'scientific',
            maximumFractionDigits: 6,
        })
        .replace('E', ' × 10^');
export const plural = (count: number, one: string, many = `${one}s`) =>
    `${fmt(count)} ${Math.abs(count) === 1 ? one : many}`;
const ordinal = (x: number) => {
    const last = Math.abs(x) % 100;
    const end = last > 10 && last < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][last % 10] ?? 'th');
    return `${fmt(x)}${end}`;
};
const GROUPED = /^[^\d,]*\d{1,3}(?:,\d{3})+(?:\.\d+)?[^\d,]*$/;
export const partsOf = (v: Value | undefined) =>
    s(v)
        .split(/,(?=\s|$)|[\s;]+/)
        .flatMap((text, _at, all) =>
            GROUPED.test(text) && (all.length > 1 || !/^[\d,.]+$/.test(text))
                ? [text]
                : text.split(','),
        )
        .filter(Boolean);
const numberOf = (text: string) => Number(text.replace(/,/g, ''));
const nums = (v: Value | undefined) =>
    partsOf(v)
        .map(numberOf)
        .filter((x) => Number.isFinite(x));
const left = (v: Value | undefined) => {
    const bad = partsOf(v).filter((text) => !Number.isFinite(numberOf(text)));
    return bad.length
        ? ` · left out ${bad
              .slice(0, 3)
              .map((text) => `“${text}”`)
              .join(', ')}${bad.length > 3 ? ` and ${bad.length - 3} more` : ''}`
        : '';
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const places = (x: number) => {
    const [digits = '', power = '0'] = x.toExponential().split('e');
    return Math.max(0, (digits.split('.')[1] ?? '').length - Number(power));
};
const ratio = (a: number, b: number) => {
    const scale = 10 ** Math.max(places(a), places(b));
    const x = Math.round(a * scale);
    const y = Math.round(b * scale);
    const g = gcd(x, y) * (x < 0 && y < 0 ? -1 : 1);
    return g ? `${x / g} : ${y / g}` : '—';
};
export const problem = (detail: string): CalcResult => ({ value: '—', detail });
const whole = (v: Value | undefined) => {
    const text = s(v)
        .trim()
        .replace(/[,_\s]/g, '');
    return /^[+-]?\d+$/.test(text) ? BigInt(text) : undefined;
};
const bigGcd = (a: bigint, b: bigint): bigint => (b ? bigGcd(b, a % b) : a < 0n ? -a : a);
const seconds = (text: string) => {
    const typed = text.trim();
    const sign = /^[-−]/.test(typed) ? -1 : 1;
    const t = typed.replace(/^[-−+]\s*/, '');
    const iso = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(t);
    if (iso && iso.slice(1).some(Boolean))
        return (
            sign *
            (+(iso[1] ?? 0) * 86_400 + +(iso[2] ?? 0) * 3600 + +(iso[3] ?? 0) * 60 + +(iso[4] ?? 0))
        );
    const units =
        /^(?:(\d+(?:\.\d+)?)\s*d[a-z]*)?\s*(?:(\d+(?:\.\d+)?)\s*h[a-z]*)?\s*(?:(\d+(?:\.\d+)?)\s*m[a-z]*)?\s*(?:(\d+(?:\.\d+)?)\s*s[a-z]*)?$/i.exec(
            t,
        );
    if (t && units)
        return (
            sign *
            (+(units[1] ?? 0) * 86_400 +
                +(units[2] ?? 0) * 3600 +
                +(units[3] ?? 0) * 60 +
                +(units[4] ?? 0))
        );
    if (!/^\d+(:\d{1,2}){0,2}(\.\d+)?$/.test(t)) return NaN;
    return sign * t.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
};
const TIME_HINT = 'write a time like 01:30:00, 1h 30m or 90m';
const clock = (total: number) => {
    if (!Number.isFinite(total)) return '—';
    const sign = total < 0 ? '−' : '';
    const t = Math.abs(Math.round(total));
    const pad = (x: number) => String(x).padStart(2, '0');
    return `${sign}${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`;
};
const day = 86_400_000;
const zoned = (d: Date, zone: string) => {
    try {
        return `${d.toLocaleString('en-GB', { timeZone: zone, dateStyle: 'full', timeStyle: 'long' })}`;
    } catch {
        return `“${zone}” isn’t a time zone · use a name like Europe/Berlin or UTC`;
    }
};
const DATE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2})?)?$/;
export const date = (v: Value | undefined) => {
    const text = s(v).trim().replace(' ', 'T');
    if (!DATE.test(text)) return new Date(NaN);
    const read = new Date(`${text.length > 10 ? text : `${text}T00:00`}Z`);
    return !Number.isNaN(read.getTime()) && read.toISOString().startsWith(text.slice(0, 10))
        ? read
        : new Date(NaN);
};
const today = () => {
    const now = new Date();
    return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString();
};
export const orNow = (v: Value | undefined, length: number) =>
    s(v).trim() || today().slice(0, length);
const weekday = (d: Date) => d.getUTCDay() % 6 !== 0;
export const addMonths = (d: Date, months: number) => {
    const to = new Date(d);
    to.setUTCDate(1);
    to.setUTCMonth(to.getUTCMonth() + months);
    const last = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 0)).getUTCDate();
    to.setUTCDate(Math.min(d.getUTCDate(), last));
    return to;
};
const workdays = (from: Date, to: Date, off: Set<string>) => {
    let working = 0;
    let skipped = 0;
    for (let at = Math.floor(from.getTime() / day) * day; at < to.getTime(); at += day) {
        const d = new Date(at);
        if (!weekday(d)) continue;
        if (off.has(isoDay(d))) skipped++;
        else working++;
    }
    return { working, skipped };
};
const dateList = (v: Value | undefined) => {
    const raw = s(v).trim();
    let list: unknown = undefined;
    try {
        list = JSON.parse(raw);
    } catch {
        list = raw.split(/[\n,]+/);
    }
    const items = (Array.isArray(list) ? list : [raw]).map((x) => String(x).trim()).filter(Boolean);
    return {
        days: new Set(items.filter((x) => DATE.test(x)).map((x) => x.slice(0, 10))),
        bad: items.filter((x) => !DATE.test(x)),
    };
};
export const checkDates = (v: Values, labels: Record<string, string>, holidays?: string) => {
    const bad = Object.entries(labels)
        .filter(([key]) => Number.isNaN(date(v[key]).getTime()))
        .map(([, label]) => label);
    const wrong = holidays ? dateList(v[holidays]).bad : [];
    if (wrong.length) bad.push(`holiday “${wrong.join('”, “')}”`);
    return bad.length
        ? { value: '—', detail: `Check ${bad.join(', ')}: use a date like 2026-01-31` }
        : undefined;
};
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const dateText = (d: Date) =>
    Number.isNaN(d.getTime())
        ? '—'
        : d.toLocaleDateString('en-GB', {
              weekday: 'short',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
              timeZone: 'UTC',
          });
const zoneOffset = (zone: string, at: number) => {
    const part = Object.fromEntries(
        new Intl.DateTimeFormat('en-US', {
            timeZone: zone,
            hourCycle: 'h23',
            year: 'numeric',
            month: 'numeric',
            day: 'numeric',
            hour: 'numeric',
            minute: 'numeric',
            second: 'numeric',
        })
            .formatToParts(at)
            .map(({ type, value }) => [type, Number(value)]),
    );
    return (
        Date.UTC(
            part.year ?? 0,
            (part.month ?? 1) - 1,
            part.day,
            part.hour,
            part.minute,
            part.second,
        ) - at
    );
};
const zoneOk = (zone: string) => {
    try {
        new Intl.DateTimeFormat('en', { timeZone: zone });
        return true;
    } catch {
        return false;
    }
};
const instantIn = (zone: string, wall: number) =>
    wall - zoneOffset(zone, wall - zoneOffset(zone, wall));
const pad = (x: number, length = 2) => String(x).padStart(length, '0');
const weekOf = (d: Date) => {
    const t = new Date(d);
    t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
    const year = t.getUTCFullYear();
    const start = new Date(0).setUTCFullYear(year, 0, 1);
    const week = Math.floor((t.getTime() - start) / day / 7) + 1;
    return { week, text: `${pad(year, 4)}-W${pad(week)}-${d.getUTCDay() || 7}` };
};
const dayOfYear = (d: Date) =>
    Math.floor((d.getTime() - new Date(0).setUTCFullYear(d.getUTCFullYear(), 0, 1)) / day) + 1;
const isoTime = (d: Date) => d.toISOString().replace('.000', '');
const isoIn = (d: Date, zone: string) => {
    const offset = Math.round(zoneOffset(zone, d.getTime()) / 60_000);
    const size = Math.abs(offset);
    const wall = isoTime(new Date(d.getTime() + offset * 60_000)).slice(0, -1);
    return `${wall}${offset < 0 ? '-' : '+'}${pad(Math.floor(size / 60))}:${pad(size % 60)}`;
};
const MONTH_NAME =
    '(?<![a-z])(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?![a-z])';
const WRITTEN_DATE = new RegExp(
    [
        String.raw`^[+-]?\d{4,6}[-/]\d{1,2}`,
        String.raw`^\d{4}([. ])\d{1,2}\1\d{1,2}(?!\d)`,
        String.raw`^(?=.*(?<!\d)\d{4}(?!\d)).*${MONTH_NAME}`,
        String.raw`(?<!\d)\d{1,2}[ -]${MONTH_NAME}[ -]\d{2}(?!\d)`,
    ].join('|'),
    'i',
);
const readStamp = (typed: string, unitName: string) => {
    const input = typed.trim();
    const numericText = /^[+-]?\d+(?:\.\d+)?$/.test(input);
    const size = Math.abs(n(input));
    const read =
        unitName !== 'Auto'
            ? unitName
            : size < 1e11
              ? 'Seconds'
              : size < 1e14
                ? 'Milliseconds'
                : size < 1e17
                  ? 'Microseconds'
                  : 'Nanoseconds';
    const scale =
        { Seconds: 1000, Milliseconds: 1, Microseconds: 1e-3, Nanoseconds: 1e-6 }[read] ?? 1000;
    const d = new Date(
        numericText
            ? n(input) * scale
            : WRITTEN_DATE.test(input) && !/[\r\n]/.test(input)
              ? Date.parse(input)
              : NaN,
    );
    return { d, read: numericText ? read : undefined };
};
const CITIES = [
    ['New York', 'America/New_York'],
    ['London', 'Europe/London'],
    ['Dhaka', 'Asia/Dhaka'],
    ['Tokyo', 'Asia/Tokyo'],
] as const;
const scientific = (v: Values): CalcResult => {
    const outcome = evaluate(s(v.expression), {
        degrees: !['Radians', 'Gradians'].includes(s(v.angle)),
        gradians: s(v.angle) === 'Gradians',
        ans: n(v.answer) || 0,
        mem: n(v.memory) || 0,
    });
    if (!outcome) return { value: '—', detail: 'Type an expression or use the keypad' };
    return outcome.error === undefined
        ? {
              value: notedNumber(
                  outcome.value,
                  (s(v.notation) || 'Normal') as Notation,
                  n(v.digits ?? 4),
              ),
              detail: s(v.expression),
          }
        : { value: '—', detail: outcome.error };
};
const payment = (principal: number, yearly: number, months: number) => {
    const r = yearly / 1200;
    return r ? (principal * r) / (1 - (1 + r) ** -months) : principal / months;
};

const PERIODS = { month: 'Month', year: 'Year' };
const STANDARD_RATIOS: [number, number][] = [
    [1, 1],
    [5, 4],
    [4, 3],
    [3, 2],
    [16, 10],
    [16, 9],
    [2, 1],
    [21, 9],
    [4, 5],
    [3, 4],
    [2, 3],
    [10, 16],
    [9, 16],
];
const MM = 25.4;
const PAPERS: [string, number, number][] = [
    ['A6', 105 / MM, 148 / MM],
    ['A5', 148 / MM, 210 / MM],
    ['A4', 210 / MM, 297 / MM],
    ['A3', 297 / MM, 420 / MM],
    ['US Letter', 8.5, 11],
    ['4 × 6 in photo', 4, 6],
    ['5 × 7 in photo', 5, 7],
    ['8 × 10 in photo', 8, 10],
];
const RACES: [string, number][] = [
    ['5K', 5],
    ['10K', 10],
    ['Half marathon', 21.0975],
    ['Marathon', 42.195],
];
function payoff(principal: number, yearly: number, months: number, extra: number) {
    const due = payment(principal, yearly, months) + extra;
    let balance = principal;
    let interest = 0;
    let month = 0;
    while (balance > 0.005 && month < 1200) {
        const charge = (balance * yearly) / 1200;
        interest += charge;
        balance += charge - due;
        month++;
    }
    return { months: month, interest };
}
function loanDetail(principal: number, yearly: number, months: number, extra: number) {
    const usual = payment(principal, yearly, months) * months - principal;
    const early = payoff(principal, yearly, months, extra);
    return `Paid off in ${plural(early.months, 'month')} instead of ${plural(months, 'month')} · ${money(early.interest)} interest, ${money(Math.max(0, usual - early.interest))} less`;
}
function loanTable(
    principal: number,
    yearly: number,
    term: number,
    extra = 0,
): CalcTable | undefined {
    const months = extra > 0 ? payoff(principal, yearly, term, extra).months : term;
    const count = Math.ceil(months);
    if (!(principal > 0) || !(count > 0) || count > 1200) return undefined;
    const due = payment(principal, yearly, term) + extra;
    const by = count <= 24 ? 1 : 12;
    const rows: string[][] = [];
    let balance = principal;
    let paid = 0;
    let interest = 0;
    for (let month = 1; month <= count; month++) {
        const charge = (balance * yearly) / 1200;
        const part = month === count ? balance : Math.min(due - charge, balance);
        balance -= part;
        paid += part;
        interest += charge;
        if (month % by && month !== count) continue;
        rows.push([
            String(Math.ceil(month / by)),
            money(paid),
            money(interest),
            money(Math.abs(balance)),
        ]);
        paid = 0;
        interest = 0;
    }
    return {
        columns: [by === 1 ? PERIODS.month : PERIODS.year, 'Principal', 'Interest', 'Balance'],
        rows,
    };
}
function growthTable(years: number, at: (years: number) => [paid: number, total: number]) {
    if (!(years > 0) || years > 100) return undefined;
    return {
        columns: [PERIODS.year, 'Paid in', 'Growth', 'Total'],
        rows: Array.from({ length: Math.ceil(years) }, (_, index) => {
            const when = Math.min(index + 1, years);
            const [paid, total] = at(when);
            return [fmt(when), money(paid), money(total - paid), money(total)];
        }),
    };
}

const LENGTH: Record<string, number> = {
    Millimeters: 0.001,
    Centimeters: 0.01,
    Meters: 1,
    Kilometers: 1000,
    Inches: 0.0254,
    Feet: 0.3048,
    Yards: 0.9144,
    Miles: 1609.344,
    'Nautical miles': 1852,
};
const MASS: Record<string, number> = {
    Milligrams: 1e-6,
    Grams: 0.001,
    Kilograms: 1,
    Tonnes: 1000,
    Ounces: 0.028349523125,
    Pounds: 0.45359237,
    Stone: 6.35029318,
    'US tons': 907.18474,
};
const SPEED: Record<string, number> = {
    'Meters per second': 1,
    'Kilometers per hour': 1 / 3.6,
    'Miles per hour': 0.44704,
    Knots: 0.514444,
    'Feet per second': 0.3048,
};
const AREA: Record<string, number> = {
    'Square centimeters': 1e-4,
    'Square meters': 1,
    'Square kilometers': 1e6,
    'Square inches': 0.00064516,
    'Square feet': 0.09290304,
    'Square yards': 0.83612736,
    Acres: 4046.8564224,
    Hectares: 10000,
    'Square miles': 2589988.110336,
};
const VOLUME: Record<string, number> = {
    Milliliters: 0.001,
    Liters: 1,
    'Cubic meters': 1000,
    'US fluid ounces': 0.0295735,
    'US cups': 0.236588,
    'US pints': 0.473176,
    'US quarts': 0.946353,
    'US gallons': 3.785411784,
    'Imperial gallons': 4.54609,
    'US tablespoons': 0.0147868,
};
const PRESSURE: Record<string, number> = {
    Pascals: 1,
    Kilopascals: 1000,
    Bar: 100_000,
    'Pounds per square inch': 6894.757293168,
    Atmospheres: 101_325,
    'Millimeters of mercury': 133.322387415,
};
const ENERGY: Record<string, number> = {
    Joules: 1,
    Kilojoules: 1000,
    Calories: 4.184,
    Kilocalories: 4184,
    'Watt-hours': 3600,
    'Kilowatt-hours': 3_600_000,
    'British thermal units': 1055.05585262,
};
const ANGLE: Record<string, number> = {
    Degrees: Math.PI / 180,
    Radians: 1,
    Gradians: Math.PI / 200,
    Turns: 2 * Math.PI,
    Arcminutes: Math.PI / 10_800,
    Arcseconds: Math.PI / 648_000,
};
const UNIT_PRICE: Record<string, number> = {
    Pieces: 1,
    Grams: 1,
    Kilograms: 1000,
    Milliliters: 1,
    Liters: 1000,
    'Ounces (weight)': 28.3495,
    Pounds: 453.592,
    'US fluid ounces': 29.5735,
};
const QUANTITY: Record<string, Record<string, number>> = {
    Length: LENGTH,
    Mass: MASS,
    Speed: SPEED,
    Area: AREA,
    Volume: VOLUME,
    Time: { Seconds: 1, Minutes: 60, Hours: 3600, Days: 86_400, Weeks: 604_800 },
    Data: { Bytes: 1, Kilobytes: 1e3, Megabytes: 1e6, Gigabytes: 1e9, Terabytes: 1e12 },
    Pressure: PRESSURE,
    Energy: ENERGY,
    Angle: ANGLE,
};
export const quantityOf = (unit: string) =>
    Object.keys(QUANTITY).find((name) => unit in (QUANTITY[name] ?? {})) ?? 'Temperature';

const UNIT_KIND: Record<string, string> = {
    Pieces: 'pieces',
    Grams: 'weight',
    Kilograms: 'weight',
    'Ounces (weight)': 'weight',
    Pounds: 'weight',
    Milliliters: 'volume',
    Liters: 'volume',
    'US fluid ounces': 'volume',
};
const PER: Record<string, [string, number]> = {
    pieces: ['piece', 1],
    weight: ['kg', 1000],
    volume: ['liter', 1000],
};
const toKelvin: Record<string, (x: number) => number> = {
    Celsius: (x) => x + 273.15,
    Fahrenheit: (x) => ((x - 32) * 5) / 9 + 273.15,
    Kelvin: (x) => x,
};
const fromKelvin: Record<string, (x: number) => number> = {
    Celsius: (x) => x - 273.15,
    Fahrenheit: (x) => ((x - 273.15) * 9) / 5 + 32,
    Kelvin: (x) => x,
};

const DEGREE: Record<string, string> = { Celsius: '°C', Fahrenheit: '°F', Kelvin: 'K' };
const ONE: Record<string, string> = {
    feet: 'foot',
    inches: 'inch',
    'square feet': 'square foot',
    'square inches': 'square inch',
    'meters per second': 'meter per second',
    'kilometers per hour': 'kilometer per hour',
    'miles per hour': 'mile per hour',
    'feet per second': 'foot per second',
    hertz: 'hertz',
    bar: 'bar',
    'pounds per square inch': 'pound per square inch',
    'millimeters of mercury': 'millimeter of mercury',
    stone: 'stone',
};
const unitText = (amount: number, name: string) => {
    const many = name.replace(/^(?!British)[A-Z](?=[a-z])/, (letter) => letter.toLowerCase());
    return `${short(amount)} ${Math.abs(amount) === 1 ? (ONE[many] ?? many.replace(/s$/, '')) : many}`;
};
const convert = (v: Values, table: Record<string, number>): CalcResult => {
    const from = table[s(v.from)] ?? NaN;
    const to = table[s(v.to)] ?? NaN;
    return {
        value: unitText((n(v.value) * from) / to, s(v.to)),
        detail: unitText(n(v.value), s(v.from)),
        rows: Object.entries(table)
            .filter(([name]) => name !== s(v.from) && name !== s(v.to))
            .map(([name, size]) => [name, short((n(v.value) * from) / size)]),
    };
};
const fraction = (text: string): [bigint, bigint] | undefined => {
    const m =
        /^\s*([-−+]?)\s*(?:(\d+)\s+)?(\d+)(?:\.(\d+))?(?:\s*\/\s*([-−]?)(\d+)(?:\.(\d+))?)?\s*$/.exec(
            text.replace(/,(?=\d{3})/g, ''),
        );
    if (!m || (m[2] !== undefined && (m[6] === undefined || m[4] || m[7]))) return undefined;
    const read = (digits: string, part = '') =>
        [BigInt(digits + part), 10n ** BigInt(part.length)] as const;
    const [a, b] = read(m[3] ?? '0', m[4]);
    const [c, d] = read(m[6] ?? '1', m[7]);
    const bottom = b * c;
    if (!bottom) return undefined;
    const top = a * d + BigInt(m[2] ?? 0) * bottom;
    return [Boolean(m[1] && m[1] !== '+') !== Boolean(m[5]) ? -top : top, bottom];
};
const ROMAN: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
];
const ONES = [
    'zero',
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
    'eleven',
    'twelve',
    'thirteen',
    'fourteen',
    'fifteen',
    'sixteen',
    'seventeen',
    'eighteen',
    'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const words = (x: number): string => {
    if (x < 20) return ONES[x] ?? '';
    if (x < 100) return (TENS[Math.floor(x / 10)] ?? '') + (x % 10 ? `-${ONES[x % 10]}` : '');
    return `${ONES[Math.floor(x / 100)]} hundred${x % 100 ? ` and ${words(x % 100)}` : ''}`;
};
const SCALES = [
    '',
    'thousand',
    'million',
    'billion',
    'trillion',
    'quadrillion',
    'quintillion',
    'sextillion',
];
const bigWords = (digits: string) => {
    const groups = (digits.replace(/^0+/, '') || '0')
        .replace(/\B(?=(\d{3})+$)/g, ' ')
        .split(' ')
        .map(Number);
    if (groups.length === 1) return words(groups[0] ?? 0);
    const said = groups
        .map((group, at) => {
            if (!group) return '';
            const scale = SCALES[groups.length - 1 - at];
            return `${at === groups.length - 1 && group < 100 ? 'and ' : ''}${words(group)}${scale ? ` ${scale}` : ''}`;
        })
        .filter(Boolean);
    return said.join(' ');
};
const crores = (digits: string): string => {
    const whole = digits.replace(/^0+/, '') || '0';
    const above = whole.slice(0, -7);
    const [lakh, thousand, rest] = [whole.slice(-7, -5), whole.slice(-5, -3), whole.slice(-3)].map(
        Number,
    );
    const said = [
        above ? `${crores(above)} crore` : '',
        lakh ? `${words(lakh)} lakh` : '',
        thousand ? `${words(thousand)} thousand` : '',
    ].filter(Boolean);
    if (rest) said.push(`${said.length && rest < 100 ? 'and ' : ''}${words(rest)}`);
    return said.join(' ') || 'zero';
};
const spelled = (digits: string, lakhs: boolean) => (lakhs ? crores(digits) : bigWords(digits));
const ORDINALS: Record<string, string> = {
    one: 'first',
    two: 'second',
    three: 'third',
    five: 'fifth',
    eight: 'eighth',
    nine: 'ninth',
    twelve: 'twelfth',
};
const ranked = (text: string) =>
    text.replace(
        /[a-z]+$/,
        (last) => ORDINALS[last] ?? (last.endsWith('y') ? `${last.slice(0, -1)}ieth` : `${last}th`),
    );
export const cased = (text: string, letters: Value | undefined) => {
    if (s(letters) === 'Upper case') return text.toUpperCase();
    if (s(letters) === 'Sentence case') return text.charAt(0).toUpperCase() + text.slice(1);
    return s(letters) === 'Title case'
        ? text.replace(/\p{L}+/gu, (word) =>
              word === 'and' ? word : word.charAt(0).toUpperCase() + word.slice(1),
          )
        : text;
};
const plainNumber = (v: Value | undefined) =>
    /^([-−]?)(\d{1,24}|\d{1,3}(?:,\d{3}){1,7}|\d{1,2}(?:,\d{2}){1,10},\d{3})(?:\.(\d{1,24}))?$/.exec(
        s(v).trim(),
    );
const NUMBER_HINT = 'Type a number of up to 24 digits, such as 1234.56';
const CURRENCY: Record<string, [string, string, string, string]> = {
    USD: ['dollar', 'dollars', 'cent', 'cents'],
    EUR: ['euro', 'euros', 'cent', 'cents'],
    GBP: ['pound', 'pounds', 'penny', 'pence'],
    BDT: ['taka', 'taka', 'poisha', 'poisha'],
    INR: ['rupee', 'rupees', 'paisa', 'paise'],
};
const ACTIVITY: Record<string, number> = {
    Sedentary: 1.2,
    Light: 1.375,
    Moderate: 1.55,
    'Very active': 1.725,
    'Extra active': 1.9,
};

const monthsText = (months: number) => {
    if (!Number.isFinite(months)) return 'Never';
    const years = Math.floor(months / 12);
    const rest = months % 12;
    return [
        ...(years ? [plural(years, 'year')] : []),
        ...(rest || !years ? [plural(rest, 'month')] : []),
    ].join(' ');
};
const isPrime = (x: number) => {
    if (x < 4) return x > 1;
    if (x % 2 === 0) return false;
    for (let f = 3; f * f <= x; f += 2) if (x % f === 0) return false;
    return true;
};
const nextPrime = (x: number): [string, string][] => {
    let next = Math.max(2, x + 1);
    while (Number.isSafeInteger(next) && !isPrime(next)) next++;
    return Number.isSafeInteger(next) ? [['Next prime', fmt(next, 0)]] : [];
};
const isoDuration = (total: number) => {
    const t = Math.abs(Number(total.toFixed(3)));
    const rest = Number((t % 60).toFixed(3));
    const parts = [
        [Math.floor(t / 3600), 'H'],
        [Math.floor((t % 3600) / 60), 'M'],
        [rest, 'S'],
    ].map(([size, unit]) => (size ? `${size}${unit}` : ''));
    return `${total < 0 && t ? '-' : ''}PT${parts.join('') || '0S'}`;
};
const quartiles = (list: number[]) => {
    const [low, high] = [rankAt(list, 25), rankAt(list, 75)];
    return { low, high, spread: high - low };
};
const outliersOf = (list: number[]) => {
    const { low, high, spread } = quartiles(list);
    const reach = 1.5 * spread;
    const slack = 1e-12 * (Math.abs(low) + Math.abs(high));
    return list.filter((x) => low - reach - x > slack || x - high - reach > slack);
};
const rankAt = (list: number[], percent: number) => {
    const rank = (percent * (list.length - 1)) / 100;
    const low = list[Math.floor(rank)] ?? NaN;
    return low + ((list[Math.ceil(rank)] ?? NaN) - low) * (rank - Math.floor(rank));
};
const middle = (list: number[]): [string, string][] => {
    const count = new Map<number, number>();
    for (const x of list) count.set(x, (count.get(x) ?? 0) + 1);
    const most = Math.max(...count.values());
    const modes = [...count].filter(([, times]) => times === most).map(([x]) => short(x));
    return [
        ['Median', short(rankAt(list, 50))],
        ['Mode', most > 1 ? `${modes.slice(0, 5).join(', ')} (${most} times)` : 'none repeat'],
        ['Range', short((list.at(-1) ?? NaN) - (list[0] ?? NaN))],
    ];
};

const GOLDEN = (1 + Math.sqrt(5)) / 2;

const CALCS: Record<string, (v: Values) => CalcResult> = {
    'profit-margin-calculator': (v) => {
        const profit = n(v.price) - n(v.cost);
        return {
            value: `${fmt((profit / n(v.price)) * 100)}% margin`,
            detail: `Profit ${money(profit)} · markup ${fmt((profit / n(v.cost)) * 100)}%`,
        };
    },
    'markup-calculator': (v) => {
        const price = n(v.cost) * (1 + n(v.markup) / 100);
        return {
            value: money(price),
            detail: `Profit ${money(price - n(v.cost))} · margin ${fmt(((price - n(v.cost)) / price) * 100)}%`,
        };
    },
    'break-even-calculator': (v) => {
        if (n(v.price) <= n(v.cost))
            return problem(
                'The price must be above the cost of one unit, or no number of units covers the fixed costs',
            );
        const scale = 10 ** Math.max(places(n(v.price)), places(n(v.cost)));
        const margin = Math.round(n(v.price) * scale) - Math.round(n(v.cost) * scale);
        const exact = Number(((n(v.fixed) * scale) / margin).toPrecision(15));
        const units = Math.ceil(exact);
        const sales = `${money(units * n(v.price))} in sales`;
        return {
            value: `${fmt(units, 0)} units`,
            detail: exact === units ? sales : `${fmt(exact)} rounded up · ${sales}`,
        };
    },
    'revenue-calculator': (v) => {
        if (s(v.model).startsWith('Subscriptions')) return subscriptionForecast(v);
        const g = 1 + n(v.growth) / 100;
        const first = n(v.units) * n(v.price);
        const months = Math.ceil(n(v.months));
        const total = g === 1 ? first * months : (first * (g ** months - 1)) / (g - 1);
        const last = first * g ** (months - 1);
        const amount = (x: number) => (Math.abs(x) >= 1e15 ? short(x) : money(x));
        let sum = 0;
        return {
            value: amount(total),
            detail: `Month ${fmt(months, 0)}: ${amount(last)}`,
            rows: [['Last month × 12', amount(last * 12)]],
            chart: {
                title: 'Revenue month by month',
                across: PERIODS.month,
                up: 'Revenue',
                points: Array.from(
                    { length: Math.min(120, months) },
                    (_, month) => [String(month + 1), first * g ** month] as const,
                ),
            },
            table: {
                columns: [PERIODS.month, 'Revenue', 'Total so far'],
                rows: Array.from({ length: Math.min(120, months) }, (_, month) => {
                    const revenue = first * g ** month;
                    sum += revenue;
                    return [String(month + 1), amount(revenue), amount(sum)];
                }),
            },
        };
    },
    'commission-calculator': (v) => {
        const commission = (n(v.sales) * n(v.rate)) / 100;
        return {
            value: money(n(v.base) + commission),
            detail: `Commission ${money(commission)} + base ${money(n(v.base))}`,
        };
    },
    'roas-calculator': (v) => {
        const [spend, revenue, margin] = [n(v.spend), n(v.revenue), n(v.margin)];
        const profit = (revenue * margin) / 100 - spend;
        return {
            value: `${fmt(revenue / spend)}×`,
            detail: `${fmt((revenue / spend) * 100, 0)}% · ${money(revenue - spend)} after ad spend, before other costs`,
            rows: Number.isFinite(margin)
                ? [
                      ['Break-even ROAS', margin > 0 ? `${fmt(100 / margin)}×` : 'Never'],
                      [profit < 0 ? 'Loss after ads' : 'Profit after ads', money(Math.abs(profit))],
                  ]
                : undefined,
        };
    },
    'conversion-rate-calculator': (v) => ({
        value: `${fmt((n(v.conversions) / n(v.visitors)) * 100)}%`,
        detail: `${fmt(n(v.conversions), 0)} of ${fmt(n(v.visitors), 0)} visitors`,
    }),
    'ctr-calculator': (v) => ({
        value: `${fmt((n(v.clicks) / n(v.impressions)) * 100)}%`,
        detail: `${fmt(n(v.clicks), 0)} clicks from ${fmt(n(v.impressions), 0)} impressions`,
    }),
    'cpm-calculator': (v) => ({
        value: `${money((n(v.spend) / n(v.impressions)) * 1000)} CPM`,
        detail: 'Cost per 1,000 impressions',
    }),
    'cpc-calculator': (v) => ({
        value: `${money(n(v.spend) / n(v.clicks))} per click`,
        detail: `${money(n(v.spend))} over ${fmt(n(v.clicks), 0)} clicks`,
    }),
    'timestamp-converter': (v) => {
        const { d, read } = readStamp(s(v.value), s(v.unit).trim() || 'Auto');
        if (Number.isNaN(d.getTime()))
            return {
                value: '—',
                detail: 'Enter a Unix timestamp or a date such as 2026-12-15T09:00Z',
            };
        const seconds = Math.floor(d.getTime() / 1000);
        const forms: [string, string][] = [
            ['ISO 8601', d.toISOString().replace('.000', '')],
            ['RFC 2822', d.toUTCString().replace('GMT', '+0000')],
            ['Unix seconds', String(seconds)],
            ['Unix milliseconds', String(d.getTime())],
        ];
        const wanted = s(v.output).trim() || 'ISO 8601';
        return {
            value: forms.find(([name]) => name === wanted)?.[1] ?? forms[0]?.[1] ?? '',
            detail: zoned(d, s(v.zone).trim() || 'UTC'),
            rows: [
                ...forms.filter(([name]) => name !== wanted),
                ...(read ? [['Read as', read.toLowerCase()] as [string, string]] : []),
            ],
        };
    },
    'aspect-ratio-calculator': (v) => {
        const w = n(v.width);
        const h = n(v.height);
        const other =
            s(v.axis) === 'width'
                ? Math.round((n(v.target) * h) / w)
                : Math.round((n(v.target) * w) / h);
        const near = STANDARD_RATIOS.reduce((best, one) =>
            Math.abs(Math.log((one[0] * h) / (one[1] * w))) <
            Math.abs(Math.log((best[0] * h) / (best[1] * w)))
                ? one
                : best,
        );
        const off = ((w * near[1]) / (h * near[0]) - 1) * 100;
        const share = fmt(Math.abs(off));
        return {
            value: ratio(w, h),
            detail:
                s(v.axis) === 'width'
                    ? `${fmt(n(v.target))} × ${other}`
                    : `${other} × ${fmt(n(v.target))}`,
            rows: [
                [
                    'Closest standard ratio',
                    Math.abs(off) < 0.005
                        ? `${near[0]} : ${near[1]}, exactly`
                        : `${near[0]} : ${near[1]}, ${share}% ${off > 0 ? 'wider' : 'taller'} than it`,
                ],
                ['CSS', `aspect-ratio: ${ratio(w, h).replace(':', '/')};`],
            ],
        };
    },
    'scientific-calculator': scientific,
    'scientific-calculator-pro': scientific,
    'unix-timestamp': (v) => {
        const typed = s(v.value).trim();
        const zone = s(v.zone).trim() || 'UTC';
        if (!zoneOk(zone)) return problem(`“${zone}” isn’t a time zone`);
        const { d, read } = typed
            ? readStamp(typed, s(v.unit).trim() || 'Auto')
            : { d: new Date(Number(v.now) || Date.now()), read: undefined };
        if (Number.isNaN(d.getTime()))
            return problem('Enter a Unix timestamp or a date such as 2026-12-15T09:00Z');
        const ms = d.getTime();
        const seconds = String(Math.floor(ms / 1000));
        return {
            value: read ? isoTime(d) : seconds,
            detail: typed ? zoned(d, zone) : `Now · ${zoned(d, zone)}`,
            rows: [
                ...(read
                    ? ([['Read as', read.toLowerCase()]] as [string, string][])
                    : ([['ISO 8601', isoTime(d)]] as [string, string][])),
                ['Seconds', seconds],
                ['Milliseconds', String(ms)],
                ['Microseconds', String(BigInt(ms) * 1000n)],
                ['Nanoseconds', String(BigInt(ms) * 1_000_000n)],
                ['RFC 2822', d.toUTCString().replace('GMT', '+0000')],
                ['Day of the year', String(dayOfYear(d))],
                ['ISO week', weekOf(d).text],
                ...CITIES.map(([city, name]): [string, string] => [
                    city,
                    isoIn(new Date(Math.floor(ms / 1000) * 1000), name),
                ]),
            ],
        };
    },
    'iso-8601-formatter': (v) => {
        const zone = s(v.zone).trim() || 'UTC';
        if (!zoneOk(zone)) return problem(`“${zone}” isn’t a time zone`);
        const typed = s(v.date).trim();
        const written = date(typed).getTime();
        const wallTime = Number.isNaN(written) ? NaN : instantIn(zone, written);
        const fixed = /T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(typed);
        const d = new Date(fixed ? Date.parse(typed) : wallTime);
        if (Number.isNaN(d.getTime()))
            return problem(
                'Use a date and time like 2026-01-31T09:00, with Z or +02:00 if you like',
            );
        const local = isoIn(d, zone);
        const wall = new Date(`${local.replace(/[+-]\d{2}:\d{2}$/, '')}Z`);
        const forms: [string, string][] = [
            ['UTC', isoTime(d)],
            ['With offset', local],
            ['With milliseconds', d.toISOString()],
            ['Basic', isoTime(d).replace(/[-:]/g, '')],
            ['Date only', local.slice(0, 10)],
            ['Week date', weekOf(wall).text],
            ['Ordinal date', `${local.slice(0, 4)}-${pad(dayOfYear(wall), 3)}`],
        ];
        const wanted = s(v.format) || 'UTC';
        return {
            value: forms.find(([name]) => name === wanted)?.[1] ?? isoTime(d),
            detail: zoned(d, zone),
            rows: [
                ...forms.filter(([name]) => name !== wanted),
                ['RFC 2822', d.toUTCString().replace('GMT', '+0000')],
                ['HTTP date', d.toUTCString()],
                ['Unix seconds', String(Math.floor(d.getTime() / 1000))],
                ['Unix milliseconds', String(d.getTime())],
            ],
        };
    },
    'unit-converter': (v) => {
        const quantity = s(v.category) || 'Length';
        if (quantity === 'Temperature') {
            const units = Object.keys(toKelvin);
            const from = units.includes(s(v.from)) ? s(v.from) : 'Celsius';
            const to = units.includes(s(v.to)) ? s(v.to) : 'Fahrenheit';
            const out = calcResult('temperature-converter', { ...v, from, to }) ?? problem('');
            return from === s(v.from) && to === s(v.to)
                ? out
                : { ...out, detail: `${out.detail} · pick temperature units in From and To` };
        }
        const table = QUANTITY[quantity] ?? LENGTH;
        const units = Object.keys(table);
        const from = units.includes(s(v.from)) ? s(v.from) : (units[0] ?? '');
        const to = units.includes(s(v.to)) ? s(v.to) : (units[1] ?? '');
        const out = convert({ ...v, from, to }, table);
        return from === s(v.from) && to === s(v.to)
            ? out
            : {
                  ...out,
                  detail: `${out.detail} · pick ${quantity.toLowerCase()} units in From and To`,
              };
    },
    'length-converter': (v) => convert(v, LENGTH),
    'weight-converter': (v) => convert(v, MASS),
    'speed-converter': (v) => convert(v, SPEED),
    'area-converter': (v) => convert(v, AREA),
    'volume-converter': (v) => convert(v, VOLUME),
    'temperature-converter': (v) => {
        const kelvin = toKelvin[s(v.from)]?.(n(v.value)) ?? NaN;
        if (kelvin < -1e-9) return problem('Nothing is colder than absolute zero, −273.15 °C');
        const show = (unit: string) =>
            `${short(fromKelvin[unit]?.(kelvin) ?? NaN)} ${DEGREE[unit] ?? unit}`;
        return {
            value: show(s(v.to)),
            detail: `${short(n(v.value))} ${DEGREE[s(v.from)] ?? s(v.from)}`,
            rows: Object.keys(toKelvin)
                .filter((unit) => unit !== s(v.to) && unit !== s(v.from))
                .map((unit) => [unit, show(unit)]),
        };
    },
    'bytes-converter': (v) => {
        const units = ['b', 'kb', 'mb', 'gb', 'tb', 'pb', 'eb'];
        const unit = s(v.unit);
        const binary = unit.includes('i') || s(v.system) === 'binary';
        const power = units.indexOf(unit.replace('i', ''));
        const bytes = n(v.value) * (binary ? 1024 : 1000) ** power;
        const sizes = (base: number, names: string[]): [string, string][] =>
            names.map((name, at) => [name, short(bytes / base ** (at + 1))]);
        return {
            value: unitText(bytes, 'bytes'),
            detail: `${short(n(v.value))} ${unit === 'b' ? 'B' : `${unit[0]?.toUpperCase()}${unit.includes('i') || binary ? 'i' : ''}B`} · ${short(bytes * 8)} bits`,
            rows: [
                ...sizes(1000, ['KB', 'MB', 'GB', 'TB', 'PB', 'EB']),
                ...sizes(1024, ['KiB', 'MiB', 'GiB', 'TiB', 'PiB', 'EiB']),
            ],
        };
    },
    'percentage-calculator': (v) => {
        const a = n(v.a),
            b = n(v.b);
        const mode = s(v.mode);
        if (mode === 'What percent')
            return {
                value: `${fmt((a / b) * 100)}%`,
                detail: `${fmt(a)} is this share of ${fmt(b)}`,
            };
        if (mode === 'Percent change')
            return {
                value: `${fmt(((b - a) / Math.abs(a)) * 100)}%`,
                detail: `From ${fmt(a)} to ${fmt(b)}`,
            };
        if (mode === 'Find the whole')
            return b
                ? {
                      value: short(a / (b / 100)),
                      detail: `${fmt(a)} is ${fmt(b)}% of this number`,
                  }
                : problem(
                      'These values don’t give an answer. Check for a 0 or a value that is too large.',
                  );
        if (mode === 'Percent difference')
            return {
                value: `${fmt((Math.abs(a - b) / (Math.abs(a + b) / 2)) * 100)}%`,
                detail: 'Relative to the average',
            };
        return { value: short((a / 100) * b), detail: `${fmt(a)}% of ${fmt(b)}` };
    },
    'percentage-change': (v) => ({
        value: `${fmt(((n(v.b) - n(v.a)) / Math.abs(n(v.a))) * 100)}%`,
        detail: `${fmt(n(v.a))} → ${fmt(n(v.b))} · ${fmt(n(v.b) - n(v.a))} difference`,
    }),
    'ratio-calculator': (v) => {
        const simplest = ratio(n(v.a), n(v.b));
        if (!s(v.c).trim())
            return { value: simplest, detail: `${s(v.a)} : ${s(v.b)} in its simplest form` };
        return {
            value: short((n(v.b) * n(v.c)) / n(v.a)),
            detail: `${s(v.a)} : ${s(v.b)} = ${s(v.c)} : x`,
            rows: [['Simplest form', simplest]],
        };
    },
    'proportion-calculator': (v) => ({
        value: short((n(v.b) * n(v.c)) / n(v.a)),
        detail: `${s(v.a)} / ${s(v.b)} = ${s(v.c)} / x`,
    }),
    'compound-interest': (v) => {
        const per = { Monthly: 12, Quarterly: 4, Annually: 1, Daily: 365 }[s(v.frequency)] ?? 12;
        const monthly = (1 + n(v.rate) / 100 / per) ** (per / 12) - 1;
        const at = (years: number): [number, number] => {
            const months = years * 12;
            const grown = (1 + monthly) ** months;
            return [
                n(v.principal) + n(v.deposit) * months,
                n(v.principal) * grown + n(v.deposit) * (monthly ? (grown - 1) / monthly : months),
            ];
        };
        const [paid, total] = at(n(v.years));
        return {
            value: money(total),
            detail: `${money(paid)} paid in · ${money(total - paid)} interest`,
            table: growthTable(n(v.years), at),
        };
    },
    'simple-interest': (v) => {
        const interest = (n(v.principal) * n(v.rate) * n(v.years)) / 100;
        return { value: money(n(v.principal) + interest), detail: `${money(interest)} interest` };
    },
    'cagr-calculator': (v) => ({
        value: `${fmt(((n(v.end) / n(v.principal)) ** (1 / n(v.years)) - 1) * 100)}% a year`,
        detail: `${fmt(n(v.principal))} → ${fmt(n(v.end))} in ${plural(n(v.years), 'year')}`,
    }),
    'roi-calculator': (v) => ({
        value: `${fmt(((n(v.end) - n(v.principal)) / n(v.principal)) * 100)}%`,
        detail: `${fmt(((n(v.end) / n(v.principal)) ** (1 / n(v.years)) - 1) * 100)}% a year`,
    }),
    'loan-calculator': (v) => {
        const m = payment(n(v.principal), n(v.rate), n(v.months));
        const extra = n(v.extra) || 0;
        if (extra > 0)
            return {
                value: `${money(m + extra)} a month`,
                detail: loanDetail(n(v.principal), n(v.rate), n(v.months), extra),
                table: loanTable(n(v.principal), n(v.rate), n(v.months), extra),
            };
        return {
            value: `${money(m)} a month`,
            detail: `${money(m * n(v.months))} in total · ${money(m * n(v.months) - n(v.principal))} interest`,
            table: loanTable(n(v.principal), n(v.rate), n(v.months)),
        };
    },
    'emi-calculator': (v) => {
        const m = payment(n(v.principal), n(v.rate), n(v.months));
        const extra = n(v.extra) || 0;
        if (extra > 0)
            return {
                value: `${money(m)} EMI + ${money(extra)}`,
                detail: loanDetail(n(v.principal), n(v.rate), n(v.months), extra),
                table: loanTable(n(v.principal), n(v.rate), n(v.months), extra),
            };
        return {
            value: `${money(m)} EMI`,
            detail: `${money(m * n(v.months) - n(v.principal))} interest over ${plural(n(v.months), 'month')}`,
            table: loanTable(n(v.principal), n(v.rate), n(v.months)),
        };
    },
    'mortgage-calculator': (v) => {
        const loan = n(v.price) - n(v.down);
        if (loan <= 0)
            return problem('The down payment covers the whole price, so there is no loan');
        const months = n(v.years) * 12;
        const due = payment(loan, n(v.rate), months);
        const extra = (n(v.tax) + n(v.insurance)) / 12;
        return {
            value: `${money(due + extra)} a month`,
            detail: `Loan ${money(loan)} over ${plural(n(v.years), 'year')} · ${money(due * months - loan)} interest${extra ? ` · ${money(extra)} a month is tax and insurance` : ''}`,
            table: loanTable(loan, n(v.rate), months),
        };
    },
    'discount-calculator': (v) => {
        const out = n(v.price) * (1 - n(v.discount) / 100) * (1 - n(v.second) / 100);
        const tax = (out * (n(v.tax) || 0)) / 100;
        return {
            value: money(out + tax),
            detail: `You save ${money(n(v.price) - out)} · ${fmt((1 - out / n(v.price)) * 100)}% off${tax ? ` · ${money(out)} + ${money(tax)} tax` : ''}`,
        };
    },
    'tip-calculator': (v) => {
        const total = n(v.price) * (1 + n(v.tip) / 100);
        return {
            value: `${money(total / n(v.people))} each`,
            detail: `Tip ${money(total - n(v.price))} · total ${money(total)}`,
        };
    },
    'split-bill-calculator': (v) => {
        const total = n(v.price) * (1 + n(v.tip) / 100);
        return {
            value: `${money(total / n(v.people))} each`,
            detail: `${money(total)} split ${plural(n(v.people), 'way')}`,
        };
    },
    'time-calculator': (v) => {
        const sign = s(v.mode) === 'Subtract' ? -1 : 1;
        const bad = [s(v.first), s(v.second)].filter((text) => Number.isNaN(seconds(text)));
        if (bad.length) return problem(`“${bad.join('”, “')}” isn’t a duration: ${TIME_HINT}`);
        const total = seconds(s(v.first)) + sign * seconds(s(v.second));
        return {
            value: clock(total),
            detail: `${s(v.first)} ${sign > 0 ? '+' : '−'} ${s(v.second)} · ${fmt(total / 3600, 4)} hours`,
        };
    },
    'date-difference': (v) => {
        const wrong = checkDates(v, { start: 'Start', end: 'End' }, 'holidays');
        if (wrong) return wrong;
        const back = date(v.end) < date(v.start);
        const [start, end] = back ? [date(v.end), date(v.start)] : [date(v.start), date(v.end)];
        const last = new Date(end.getTime() + (v.includeEnd === true ? day : 0));
        const { working, skipped } = workdays(start, last, dateList(v.holidays).days);
        const ms = last.getTime() - start.getTime();
        const days = Math.floor(ms / day);
        let months = 0;
        while (addMonths(start, months + 1) <= last) months++;
        const rest = Math.floor((last.getTime() - addMonths(start, months).getTime()) / day);
        const spans = [
            months >= 12 ? plural(Math.floor(months / 12), 'year') : '',
            months % 12 ? plural(months % 12, 'month') : '',
            rest || !months ? plural(rest, 'day') : '',
        ].filter(Boolean);
        return {
            value: plural(days, 'day'),
            detail: `${back ? 'End is before Start · ' : ''}${plural(working, 'working day')}${skipped ? ` (${plural(skipped, 'holiday')} left out)` : ''}`,
            rows: [
                ['Calendar', spans.join(', ')],
                ['Weeks', fmt(ms / day / 7, 1)],
                ['Hours', fmt(ms / 3_600_000, 1)],
                ['Minutes', fmt(ms / 60_000, 0)],
            ],
        };
    },
    'time-zone-converter': (v) => {
        const problems = [
            Number.isNaN(date(v.time).getTime()) ? 'Date and time: use 2026-03-15T09:00' : '',
            ...[s(v.from), s(v.to)]
                .filter((zone) => !zoneOk(zone))
                .map((zone) => `“${zone}” isn’t a time zone`),
        ].filter(Boolean);
        if (problems.length) return { value: '—', detail: problems.join(' · ') };
        const d = new Date(instantIn(s(v.from), date(v.time).getTime()));
        const fmtIn = (zone: string) =>
            d.toLocaleString('en-GB', {
                timeZone: zone,
                weekday: 'short',
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        return { value: fmtIn(s(v.to)), detail: `${fmtIn(s(v.from))} in ${s(v.from)}` };
    },
    'add-subtract-days': (v) => {
        const wrong = checkDates(v, { start: 'Start' }, 'holidays');
        if (wrong) return wrong;
        const { days: off } = dateList(v.holidays);
        let d = date(v.start);
        const amount = Math.trunc(n(v.amount));
        const unit = s(v.unit);
        if (unit === 'months' || unit === 'years')
            d = addMonths(d, amount * (unit === 'years' ? 12 : 1));
        else if (unit === 'business days')
            for (let togo = Math.abs(amount); togo > 0;) {
                d = new Date(d.getTime() + Math.sign(amount) * day);
                if (weekday(d) && !off.has(isoDay(d))) togo--;
            }
        else d = new Date(d.getTime() + amount * day * (unit === 'weeks' ? 7 : 1));
        const note =
            off.size && unit === 'business days'
                ? ' · holidays skipped'
                : off.size
                  ? ' · holidays count only for business days'
                  : '';
        return {
            value: dateText(d),
            detail: `${s(v.start)} ${amount < 0 ? '−' : '+'} ${plural(Math.abs(amount), unit.replace(/s$/, ''))}${note}`,
        };
    },
    'dpi-and-print-size': (v) => {
        const inch = s(v.unit) === 'cm' ? 2.54 : 1;
        const mode = s(v.mode).toLowerCase();
        const [short = 0, long = 0] = [n(v.width), n(v.height)].sort((a, b) => a - b);
        const rows = PAPERS.map(([name, narrow, tall]): [string, string] => {
            const dpi = Math.round(Math.min(short / narrow, long / tall));
            return [
                name,
                `${fmt(dpi)} DPI, ${dpi >= 300 ? 'sharp' : dpi >= 200 ? 'good' : dpi >= 150 ? 'fair' : 'soft up close'}`,
            ];
        });
        if (mode === 'pixels')
            return {
                value: `${fmt((n(v.printWidth) / inch) * n(v.dpi), 0)} × ${fmt((n(v.printHeight) / inch) * n(v.dpi), 0)} px`,
                detail: `At ${fmt(n(v.dpi))} DPI`,
            };
        if (mode === 'dpi')
            return {
                value: [n(v.width) / n(v.printWidth), n(v.height) / n(v.printHeight)]
                    .map((x) => fmt(x * inch, 0))
                    .filter((x, i, all) => all.indexOf(x) === i)
                    .join(' × ')
                    .concat(' DPI'),
                detail: `${fmt(n(v.width))} × ${fmt(n(v.height))} px on ${fmt(n(v.printWidth))} × ${fmt(n(v.printHeight))} ${s(v.unit)}`,
                rows,
            };
        return {
            value: `${fmt((n(v.width) / n(v.dpi)) * inch, 3)} × ${fmt((n(v.height) / n(v.dpi)) * inch, 3)} ${s(v.unit)}`,
            detail: `At ${fmt(n(v.dpi))} DPI · below, the DPI when it fills each paper`,
            rows,
        };
    },
    'resolution-calculator': (v) => {
        const ppi = Math.hypot(n(v.width), n(v.height)) / n(v.diagonal);
        return {
            value: `${fmt(ppi, 1)} PPI`,
            detail: `${ratio(n(v.width), n(v.height))} · ${fmt((n(v.width) * n(v.height)) / 1e6, 2)} MP`,
        };
    },
    'sip-calculator': (v) => {
        const r = n(v.rate) / 1200;
        const raise = 1 + (n(v.raise) || 0) / 100;
        const start = s(v.when).startsWith('Start') ? 1 + r : 1;
        const at = (years: number): [number, number] => {
            let [paid, total] = [0, 0];
            for (let year = 0; year < years; year++) {
                const months = Math.min(1, years - year) * 12;
                const deposit = n(v.deposit) * raise ** year;
                const growth = (1 + r) ** months;
                paid += deposit * months;
                total = total * growth + deposit * (r ? (growth - 1) / r : months) * start;
            }
            return [paid, total];
        };
        const [paid, total] = at(n(v.years));
        const last = n(v.deposit) * raise ** Math.max(0, Math.ceil(n(v.years)) - 1);
        return {
            value: money(total),
            detail: `${money(paid)} invested · ${money(total - paid)} gain`,
            rows: raise === 1 ? undefined : [['Monthly in the last year', money(last)]],
            table: growthTable(n(v.years), at),
        };
    },
    'inflation-calculator': (v) => ({
        value: money(n(v.price) * (1 + n(v.rate) / 100) ** n(v.years)),
        detail: `What ${money(n(v.price))} costs in ${plural(n(v.years), 'year')}`,
        rows: [
            [
                'What the same money will be worth',
                money(n(v.price) / (1 + n(v.rate) / 100) ** n(v.years)),
            ],
        ],
    }),
    'savings-goal-calculator': (v) => {
        const r = n(v.rate) / 1200,
            k = n(v.years) * 12;
        const total =
            n(v.principal) * (1 + r) ** k +
            (r ? (n(v.deposit) * ((1 + r) ** k - 1)) / r : n(v.deposit) * k);
        const grown = (1 + r) ** k;
        const needed = (n(v.target) - n(v.principal) * grown) / (r ? (grown - 1) / r : k);
        const wait =
            n(v.principal) >= n(v.target)
                ? 0
                : r
                  ? Math.log(
                        (n(v.target) * r + n(v.deposit)) / (n(v.principal) * r + n(v.deposit)),
                    ) / Math.log(1 + r)
                  : (n(v.target) - n(v.principal)) / n(v.deposit);
        return {
            value: total >= n(v.target) ? 'Goal reached' : `${money(n(v.target) - total)} short`,
            detail: `${money(total)} saved in ${plural(n(v.years), 'year')}`,
            rows: [
                [
                    'Monthly saving needed',
                    money(Math.max(0, Math.ceil(Number((needed * 100).toPrecision(12))) / 100)),
                ],
                ['Time at the current saving', monthsText(Math.ceil(Number(wait.toPrecision(12))))],
            ],
        };
    },
    'rule-of-72': (v) => ({
        value: `${fmt(72 / n(v.rate), 1)} years`,
        detail: `Exact: ${fmt(Math.log(2) / Math.log(1 + n(v.rate) / 100), 2)} years`,
    }),
    'unit-price-comparison': (v) => {
        const kind = UNIT_KIND[s(v.ua)];
        if (kind !== UNIT_KIND[s(v.ub)])
            return {
                value: '—',
                detail: `A is in ${s(v.ua).toLowerCase()} and B in ${s(v.ub).toLowerCase()}: compare like with like`,
            };
        const [per, size] = PER[kind] ?? ['unit', 1];
        const a = Number(((n(v.a) / (n(v.qa) * UNIT_PRICE[s(v.ua)])) * size).toPrecision(12));
        const b = Number(((n(v.b) / (n(v.qb) * UNIT_PRICE[s(v.ub)])) * size).toPrecision(12));
        return {
            value: a === b ? 'Same price' : a < b ? 'A is cheaper' : 'B is cheaper',
            detail: `A ${money(a)} · B ${money(b)} per ${per}`,
            rows:
                a === b || !Math.min(a, b)
                    ? undefined
                    : [
                          [
                              a < b ? 'B costs more by' : 'A costs more by',
                              `${fmt((Math.max(a, b) / Math.min(a, b) - 1) * 100, 1)}%`,
                          ],
                      ],
        };
    },
    'sales-tax-calculator': (v) => {
        const add = s(v.mode) === 'Add tax';
        const total = add ? n(v.price) * (1 + n(v.rate) / 100) : n(v.price);
        const net = add ? n(v.price) : n(v.price) / (1 + n(v.rate) / 100);
        return { value: money(add ? total : net), detail: `Tax ${money(total - net)}` };
    },
    'average-calculator': (v) => {
        const list = nums(v.list).sort((a, b) => a - b);
        if (!list.length) return problem('Type numbers separated by commas, spaces or lines');
        const sum = list.reduce((a, b) => a + b, 0);
        return {
            value: short(sum / list.length),
            detail: `${plural(list.length, 'number')} · sum ${short(sum)}${left(v.list)}`,
            rows: middle(list),
        };
    },
    'weighted-average': (v) => {
        const lines = s(v.pairs)
            .split('\n')
            .filter((line) => line.trim());
        const pairs = lines
            .map((line) =>
                line
                    .trim()
                    .split(/\s*[,;\t]\s*|\s+/)
                    .map(Number),
            )
            .filter((p) => p.length === 2 && p.every(Number.isFinite)) as [number, number][];
        const weight = pairs.reduce((sum, [, w]) => sum + w, 0);
        if (!pairs.length)
            return problem('Write one value and its weight on each line, such as 70, 1');
        if (!weight) return problem('The weights add up to 0');
        const skipped = lines.length - pairs.length;
        return {
            value: short(pairs.reduce((sum, [x, w]) => sum + x * w, 0) / weight),
            detail: `${plural(pairs.length, 'value')} · total weight ${short(weight)}${skipped ? ` · ${plural(skipped, 'line')} left out: each needs a value and a weight` : ''}`,
        };
    },
    'prime-number-checker': (v) => {
        const x = n(v.value);
        if (!Number.isInteger(x) || x < 0) return problem('Type a whole number, 0 or more');
        if (x > Number.MAX_SAFE_INTEGER)
            return problem('Type a number up to 9,007,199,254,740,991');
        const rows = nextPrime(x);
        if (x < 2) return { value: 'Not prime', detail: 'Primes start at 2', rows };
        const factors: [number, number][] = [];
        let rest = x;
        for (let f = 2; f * f <= rest; f += f === 2 ? 1 : 2) {
            let times = 0;
            for (; rest % f === 0; rest /= f) times++;
            if (times) factors.push([f, times]);
        }
        if (rest > 1) factors.push([rest, 1]);
        return factors.length === 1 && factors[0]?.[1] === 1
            ? { value: 'Prime', detail: `${fmt(x, 0)} has no divisors but 1 and itself`, rows }
            : {
                  value: 'Not prime',
                  detail: `${fmt(x, 0)} = ${factors.map(([f, times]) => (times > 1 ? `${fmt(f, 0)}^${times}` : fmt(f, 0))).join(' × ')}`,
                  rows,
              };
    },
    'gcd-and-lcm-calculator': (v) => {
        const a = whole(v.a);
        const b = whole(v.b);
        if (a === undefined || b === undefined) return problem('Type two whole numbers');
        const g = bigGcd(a, b);
        const product = a * b;
        return {
            value: `GCD ${g.toLocaleString('en-GB')}`,
            detail: `LCM ${(g ? (product < 0n ? -product : product) / g : 0n).toLocaleString('en-GB')}`,
        };
    },
    'factorial-calculator': (v) => {
        const x = n(v.value);
        if (!Number.isInteger(x) || x < 0)
            return problem('Factorials need a whole number, 0 or more');
        if (x > 5000) return problem('Type a number up to 5,000');
        let out = 1n;
        for (let i = 2n; i <= BigInt(x); i++) out *= i;
        const text = out.toString();
        return {
            value: text.length > 27 ? powerOfTen(out) : out.toLocaleString('en-GB'),
            detail: `${fmt(x)}! · ${plural(text.length, 'digit')}`,
            rows: text.length > 27 && text.length <= 1200 ? [['Exact', text]] : undefined,
        };
    },
    'exponent-calculator': (v) => {
        const a = n(v.a);
        const b = n(v.b);
        const root = s(v.mode) === 'Root';
        const size = b * Math.log10(Math.abs(a) || 1);
        if (!root && Number.isSafeInteger(a) && Number.isSafeInteger(b) && b >= 0 && size < 5000) {
            const power = Math.abs(a) < 2 ? BigInt(a ** b) : BigInt(a) ** BigInt(b);
            const digits = String(power).replace('-', '');
            const long = digits.length > 27;
            return {
                value: long ? powerOfTen(power) : power.toLocaleString('en-GB'),
                detail: `${fmt(a)} to the power ${fmt(b)}${long ? ` · ${plural(digits.length, 'digit')}` : ''}`,
                rows: long && digits.length <= 1200 ? [['Exact', String(power)]] : undefined,
            };
        }
        const odd = root && a < 0 && Number.isInteger(b) && Math.abs(b % 2) === 1;
        const out = !root ? a ** b : odd ? -((-a) ** (1 / b)) : a ** (1 / b);
        const near = Math.round(out);
        const exact = root && near ** b === a ? near : out;
        if (root && !Number.isFinite(exact))
            return problem(
                a < 0
                    ? 'An even root of a negative number isn’t a real number'
                    : 'There is no 0th root',
            );
        if (!Number.isFinite(exact))
            return problem(
                Number.isNaN(exact)
                    ? 'This power isn’t a real number'
                    : 'The result is too large to show',
            );
        return {
            value: Math.abs(exact) < 1e15 && Math.abs(exact) >= 1 ? fmt(exact, 6) : short(exact),
            detail: root ? `${ordinal(b)} root of ${fmt(a)}` : `${fmt(a)} to the power ${fmt(b)}`,
        };
    },
    'logarithm-calculator': (v) => {
        const a = n(v.a);
        const b = n(v.b);
        if (a <= 0) return problem('A logarithm needs a number above 0');
        if (b <= 0 || b === 1) return problem('The base must be above 0 and not 1');
        const out = b === 10 ? Math.log10(a) : b === 2 ? Math.log2(a) : Math.log(a) / Math.log(b);
        return { value: fmt(out, 6), detail: `log base ${fmt(b, 6)} of ${short(a)}` };
    },
    'modulo-calculator': (v) => {
        const a = n(v.a);
        const b = n(v.b);
        if (!b) return problem('Nothing can be divided by 0');
        const places = Math.max(...[v.a, v.b].map((x) => /\.(\d+)/.exec(s(x))?.[1]?.length ?? 0));
        const scale = 10 ** Math.min(places, 9);
        const leftOver = Math.round(a * scale) % Math.round(b * scale);
        const rest = leftOver / scale;
        const tidy = (x: number) => fmt(Number(x.toPrecision(12)) + 0, 10);
        return {
            value: tidy(rest && rest < 0 !== b < 0 ? rest + b : rest),
            detail: `${fmt(a, 10)} mod ${fmt(b, 10)}`,
            rows: [
                [
                    'Quotient, rounded down',
                    tidy(Math.round((a - rest) / b) - (rest && rest < 0 !== b < 0 ? 1 : 0)),
                ],
                ['Remainder with the sign of the first number', tidy(rest)],
                ['Its quotient, rounded toward 0', tidy(Math.round((a - rest) / b))],
            ],
        };
    },
    'quadratic-equation-solver': (v) => {
        const a = n(v.a);
        const b = n(v.b);
        const c = n(v.c);
        if (!a)
            return b
                ? {
                      value: `x = ${short(-c / b + 0)}`,
                      detail: 'With a = 0 this is a linear equation',
                  }
                : problem('With a = 0 and b = 0 there is no x to solve for');
        const disc = b * b - 4 * a * c;
        const note = `Discriminant ${short(disc)}`;
        if (disc < 0)
            return {
                value: `x = ${short(-b / (2 * a) + 0)} ± ${short(Math.sqrt(-disc) / Math.abs(2 * a))}i`,
                detail: `${note} · no real roots, two complex ones`,
            };
        const big = -(b + (b < 0 ? -1 : 1) * Math.sqrt(disc)) / 2;
        const roots = (big ? [big / a, c / big] : [0]).map((x) => x + 0).sort((p, q) => q - p);
        return {
            value: disc
                ? roots.map((x) => `x = ${short(x)}`).join(', ')
                : `x = ${short(-b / (2 * a) + 0)}`,
            detail: note,
        };
    },
    'fraction-calculator': (v) => {
        const a = fraction(s(v.a));
        const b = fraction(s(v.b));
        const bad = [a ? '' : s(v.a), b ? '' : s(v.b)].filter(Boolean);
        if (!a || !b)
            return problem(`“${bad.join('”, “')}” isn’t a fraction: write 3/4, 1 1/2, 0.75 or 2`);
        const [p, q] = {
            Add: [a[0] * b[1] + b[0] * a[1], a[1] * b[1]],
            Subtract: [a[0] * b[1] - b[0] * a[1], a[1] * b[1]],
            Multiply: [a[0] * b[0], a[1] * b[1]],
            Divide: [a[0] * b[1], a[1] * b[0]],
        }[s(v.mode)] ?? [0n, 0n];
        if (!q) return problem('Nothing can be divided by 0');
        const g = (bigGcd(p, q) || 1n) * (q < 0n ? -1n : 1n);
        const top = p / g;
        const bottom = q / g;
        const size = top < 0n ? -top : top;
        return {
            value: bottom === 1n ? String(top) : `${top}/${bottom}`,
            detail: `${fmt(Number(top) / Number(bottom), 6)} as a decimal${bottom > 1n && size > bottom ? ` · ${top < 0n ? '-' : ''}${size / bottom} ${size % bottom}/${bottom} as a mixed number` : ''}`,
        };
    },
    'week-number': (v) => {
        const wrong = checkDates(v, { date: 'Date' });
        if (wrong) return wrong;
        const d = date(v.date);
        const { week, text } = weekOf(d);
        return {
            value: `Week ${week}`,
            detail: `ISO ${text} · ${dateText(d)} · day ${dayOfYear(d)} of the year`,
        };
    },
    'relative-time': (v) => {
        const typed: Values = { ...v, reference: orNow(v.reference, 16) };
        const wrong = checkDates(typed, { date: 'Date and time', reference: 'Reference time' });
        if (wrong) return wrong;
        const ms = date(typed.date).getTime() - date(typed.reference).getTime();
        const style = s(v.style).toLowerCase() as 'long' | 'short' | 'narrow';
        const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style });
        const size = Math.abs(ms);
        const [length, unit] = (
            [
                [365.2425 * day, 'year'],
                [30.436875 * day, 'month'],
                [7 * day, 'week'],
                [day, 'day'],
                [3_600_000, 'hour'],
                [60_000, 'minute'],
            ] as const
        ).find(([each]) => size >= each) ?? [1000, 'second' as const];
        return {
            value: rtf.format(Math.round(ms / length), unit),
            detail: `${size < day ? plural(Number((ms / 3_600_000).toFixed(2)), 'hour') : plural(Number((ms / day).toFixed(1)), 'day')}${s(v.reference).trim() ? '' : ' from now'}`,
        };
    },
    'duration-calculator': (v) => {
        const lines = s(v.durations)
            .split(/[\n,;]+/)
            .filter((line) => line.trim());
        const list = lines.map(seconds);
        const bad = lines.filter((_, index) => Number.isNaN(list[index]));
        if (bad.length)
            return problem(
                `“${bad
                    .slice(0, 3)
                    .map((line) => line.trim())
                    .join('”, “')}” isn’t a duration: ${TIME_HINT}`,
            );
        const total = list.reduce((a, b) => a + b, 0);
        return {
            value: clock(total),
            detail: `${plural(list.length, 'duration')} · average ${clock(total / list.length)} · ${fmt(total / 3600, 4)} hours`,
            rows: [['ISO 8601', isoDuration(total)]],
        };
    },
    'working-days-calculator': (v) => {
        const wrong = checkDates(v, { start: 'Start date', end: 'End date' }, 'holidays');
        if (wrong) return wrong;
        const start = date(v.start);
        const end = date(v.end);
        if (end < start) return problem('The end date is before the start date');
        const last = new Date(end.getTime() + (s(v.inclusive) === 'Include both' ? day : 0));
        const { working, skipped } = workdays(start, last, dateList(v.holidays).days);
        return {
            value: plural(working, 'working day'),
            detail: `${dateText(start)} – ${dateText(end)}${skipped ? ` · ${plural(skipped, 'holiday')} left out` : ''}`,
        };
    },
    'roman-numeral-converter': (v) => {
        const raw = s(v.number).trim().toUpperCase();
        const write = (x: number) => {
            let rest = x;
            let out = '';
            for (const [size, letter] of ROMAN) for (; rest >= size; rest -= size) out += letter;
            return out;
        };
        if (/^\d+$/.test(raw))
            return +raw > 0 && +raw < 4000
                ? { value: write(+raw), detail: `${raw} in Roman numerals` }
                : problem('Roman numerals go from 1 to 3999');
        const sizes = [...raw].map((letter) => ROMAN.find(([, l]) => l === letter)?.[0] ?? NaN);
        const total = sizes.reduce(
            (sum, here, i) => sum + (here < (sizes[i + 1] ?? 0) ? -here : here),
            0,
        );
        return write(total) === raw && raw
            ? { value: fmt(total, 0), detail: `${raw} as a number` }
            : problem(
                  `“${s(v.number).trim()}” isn’t a Roman numeral or a whole number${total > 0 && total < 4000 ? `. ${total} is written ${write(total)}` : ''}`,
              );
    },
    'number-to-words': (v) => {
        const read = plainNumber(v.number);
        if (!read) return problem(NUMBER_HINT);
        const [, minus, digits = '0', part] = read;
        if (v.ordinal === true && (part || minus))
            return problem('An ordinal such as “third” needs a whole number, 0 or more');
        const text = spelled(digits.replaceAll(',', ''), s(v.scale) === 'Lakh and crore');
        const said = v.ordinal === true ? ranked(text) : text;
        return {
            value: cased(
                `${minus ? 'minus ' : ''}${said}${part ? ` point ${[...part].map((d) => ONES[+d]).join(' ')}` : ''}`,
                v.letters,
            ),
            detail: s(v.number).trim(),
        };
    },
    'amount-in-words': (v) => {
        const read = plainNumber(v.number);
        if (!read) return problem(NUMBER_HINT);
        const [, minus, digits = '0', part = ''] = read;
        const [one, many, small, smalls] = CURRENCY[s(v.currency)] ?? [
            'unit',
            'units',
            'hundredth',
            'hundredths',
        ];
        const hundredths =
            BigInt(digits.replaceAll(',', '')) * 100n +
            BigInt(part.padEnd(2, '0').slice(0, 2)) +
            (Number(part[2] ?? 0) >= 5 ? 1n : 0n);
        const negative = minus && hundredths > 0n;
        const major = hundredths / 100n;
        const minor = Number(hundredths % 100n);
        const scale = s(v.scale);
        const lakhs =
            scale === 'Lakh and crore' ||
            (scale !== 'Million and billion' && ['BDT', 'INR'].includes(s(v.currency)));
        return {
            value: cased(
                `${negative ? 'minus ' : ''}${spelled(String(major), lakhs)} ${major === 1n ? one : many}${minor ? ` and ${words(minor)} ${minor === 1 ? small : smalls}` : ''}${v.only === true ? ' only' : ''}`,
                v.letters,
            ),
            detail: `${s(v.currency)} ${negative ? '−' : ''}${major.toLocaleString('en-GB')}.${String(minor).padStart(2, '0')}${part.length > 2 ? ' · rounded to 2 decimals' : ''}`,
        };
    },
    'age-calculator': (v) => {
        const typed: Values = { ...v, asOf: orNow(v.asOf, 10) };
        const wrong = checkDates(typed, { birth: 'Birth date', asOf: 'As of' });
        if (wrong) return wrong;
        const birth = date(typed.birth);
        const asOf = date(typed.asOf);
        if (asOf < birth) return problem('The birth date is after the As of date');
        let months =
            (asOf.getUTCFullYear() - birth.getUTCFullYear()) * 12 +
            asOf.getUTCMonth() -
            birth.getUTCMonth();
        if (addMonths(birth, months) > asOf) months--;
        const rest = Math.round((asOf.getTime() - addMonths(birth, months).getTime()) / day);
        const next = addMonths(birth, (Math.floor(months / 12) + 1) * 12);
        return {
            value: `${plural(Math.floor(months / 12), 'year')}, ${plural(months % 12, 'month')}, ${plural(rest, 'day')}`,
            detail: `${plural(Math.round((asOf.getTime() - birth.getTime()) / day), 'day')} · born on a ${birth.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })} · next birthday in ${plural(Math.round((next.getTime() - asOf.getTime()) / day), 'day')}`,
        };
    },
    'bmi-calculator': (v) => {
        const metric = s(v.units).startsWith('Metric');
        const bmi = metric
            ? n(v.weight) / (n(v.height) / 100) ** 2
            : (703 * n(v.weight)) / n(v.height) ** 2;
        const band =
            bmi < 18.5
                ? 'Underweight'
                : bmi < 25
                  ? 'Healthy weight'
                  : bmi < 30
                    ? 'Overweight'
                    : 'Obesity';
        const low = metric ? 18.5 * (n(v.height) / 100) ** 2 : (18.5 * n(v.height) ** 2) / 703;
        const high = metric ? 24.9 * (n(v.height) / 100) ** 2 : (24.9 * n(v.height) ** 2) / 703;
        const unit = metric ? 'kg' : 'lb';
        const gap =
            n(v.weight) < low
                ? ` · ${fmt(low - n(v.weight), 1)} ${unit} under`
                : n(v.weight) > high
                  ? ` · ${fmt(n(v.weight) - high, 1)} ${unit} over`
                  : '';
        return {
            value: fmt(bmi, 1),
            detail: `${band} · healthy range ${fmt(low, 1)}–${fmt(high, 1)} ${unit}${gap}`,
        };
    },
    'tdee-calculator': (v) => {
        const metric = s(v.units).startsWith('Metric');
        const kg = metric ? n(v.weight) : n(v.weight) * 0.453592,
            cm = metric ? n(v.height) : n(v.height) * 2.54;
        const bmr = 10 * kg + 6.25 * cm - 5 * n(v.age) + (s(v.sex) === 'Male' ? 5 : -161);
        const tdee = bmr * (ACTIVITY[s(v.activity)] ?? 1.2) + n(v.adjustment);
        return { value: `${fmt(tdee, 0)} kcal a day`, detail: `BMR ${fmt(bmr, 0)} kcal` };
    },
    'fuel-cost-calculator': (v) => {
        const km = s(v.units) === 'Miles' ? n(v.distance) * 1.609344 : n(v.distance);
        const unit = s(v.economyUnit);
        const liters =
            unit === 'L/100 km'
                ? (km * n(v.economy)) / 100
                : unit === 'km/L'
                  ? km / n(v.economy)
                  : (km / 1.609344 / n(v.economy)) * (unit === 'mpg (UK)' ? 4.54609 : 3.785411784);
        const gallons = unit === 'mpg (US)';
        const cost = (gallons ? liters / 3.785411784 : liters) * n(v.price);
        return {
            value: money(cost),
            detail: `${gallons ? `${fmt(liters / 3.785411784, 1)} US gallons` : `${fmt(liters, 1)} L`}${n(v.people) > 1 ? ` · ${money(cost / n(v.people))} each` : ''}`,
        };
    },
    'electricity-cost': (v) => {
        const kwh = (n(v.watts) * n(v.hours) * n(v.count) * n(v.days)) / 1000;
        return {
            value: money(kwh * n(v.price)),
            detail: `${fmt(kwh, 1)} kWh over ${plural(n(v.days), 'day')} · ${money((kwh * n(v.price) * 365) / n(v.days))} a year`,
        };
    },
    'running-pace-calculator': (v) => {
        const bad = [
            s(v.mode) === 'Elapsed time' ? '' : s(v.time),
            s(v.mode) === 'Pace' ? '' : s(v.pace),
        ].filter((text) => text && Number.isNaN(seconds(text)));
        if (bad.length) return problem(`“${bad.join('”, “')}” isn’t a time: ${TIME_HINT}`);
        const unit = s(v.units) === 'Miles' ? 'mi' : 'km';
        const mode = s(v.mode);
        const pace = mode === 'Pace' ? seconds(s(v.time)) / n(v.distance) : seconds(s(v.pace));
        const each = unit === 'mi' ? pace / 1.609344 : pace;
        const lap = (total: number) => clock(total).replace(/^00:/, '');
        const rows: [string, string][] | undefined =
            each > 0 && Number.isFinite(each)
                ? [
                      ['Pace per kilometer', lap(each)],
                      ['Pace per mile', lap(each * 1.609344)],
                      ...RACES.map(([name, length]): [string, string] => [
                          name,
                          clock(each * length),
                      ]),
                  ]
                : undefined;
        if (mode === 'Elapsed time')
            return {
                value: clock(pace * n(v.distance)),
                detail: `${fmt(n(v.distance))} ${unit} at ${s(v.pace)} per ${unit}`,
                rows,
            };
        if (mode === 'Distance')
            return {
                value: `${fmt(seconds(s(v.time)) / pace, 2)} ${unit}`,
                detail: `${s(v.time)} at ${s(v.pace)} per ${unit}`,
                rows,
            };
        return {
            value: `${lap(pace)} per ${unit}`,
            detail: `${fmt(3600 / pace, 1)} ${unit}/h`,
            rows,
        };
    },
    'statistics-calculator': (v) => {
        const list = nums(v.numbers).sort((a, b) => a - b);
        if (!list.length) return problem('Type numbers separated by commas, spaces or lines');
        const sum = list.reduce((a, b) => a + b, 0);
        const mean = sum / list.length;
        const squares = list.reduce((total, x) => total + (x - mean) ** 2, 0);
        return {
            value: `Mean ${short(mean)}`,
            detail: `${plural(list.length, 'number')}${left(v.numbers)}`,
            rows: [
                ...middle(list),
                ['Sum', short(sum)],
                ['Smallest', short(list[0] ?? NaN)],
                ['Largest', short(list.at(-1) ?? NaN)],
                ['Lower quartile', short(rankAt(list, 25))],
                ['Upper quartile', short(rankAt(list, 75))],
                ['Outliers', outliersOf(list).map(short).join(', ') || 'none'],
                [
                    'Standard deviation, sample',
                    list.length > 1
                        ? short(Math.sqrt(squares / (list.length - 1)))
                        : 'needs 2 numbers',
                ],
                ['Standard deviation, population', short(Math.sqrt(squares / list.length))],
            ],
        };
    },
    'standard-deviation': (v) => {
        const list = nums(v.numbers);
        const sample = s(v.kind) !== 'Population';
        if (!list.length)
            return {
                value: '—',
                detail: `Enter numbers for the ${sample ? 'sample' : 'population'} SD`,
            };
        const mean = list.reduce((a, b) => a + b, 0) / list.length;
        const squares = list.reduce((sum, x) => sum + (x - mean) ** 2, 0);
        const divisor = sample ? list.length - 1 : list.length;
        if (!divisor) return { value: '—', detail: 'A sample needs at least 2 numbers' };
        const variance = squares / divisor;
        return {
            value: `SD ${fmt(Math.sqrt(variance), 4)}`,
            detail: `${sample ? 'Sample' : 'Population'} · variance ${fmt(variance, 4)} · mean ${fmt(mean, 3)} · n ${list.length}${left(v.numbers)}`,
        };
    },
    'percentile-calculator': (v) => {
        const list = nums(v.numbers).sort((a, b) => a - b);
        const p = Math.min(100, Math.max(0, n(v.percentile)));
        if (!list.length || !Number.isFinite(p))
            return { value: '—', detail: `Enter numbers to find the ${ordinal(p)} percentile` };
        const value = rankAt(list, p);
        return {
            value: `P${fmt(p)} = ${short(value)}`,
            detail: `${list.filter((x) => x <= value).length} of ${list.length} values at or below · linear interpolation${left(v.numbers)}`,
            rows: [
                ['Lower quartile', short(quartiles(list).low)],
                ['Median', short(rankAt(list, 50))],
                ['Upper quartile', short(quartiles(list).high)],
                ['Interquartile range', short(quartiles(list).spread)],
                ...[90, 95, 99].map((at): [string, string] => [`P${at}`, short(rankAt(list, at))]),
            ],
        };
    },
    '8px-grid-calculator': (v) => {
        const base = n(v.base);
        const down = Math.floor(n(v.value) / base) * base;
        return {
            value: `${fmt(Math.round(n(v.value) / base) * base)}px`,
            detail: `Steps: ${Array.from(
                { length: Math.min(50, Math.max(0, Math.round(n(v.steps)) || 0)) },
                (_, i) => fmt(down - base * 2 + base * i),
            )
                .filter((x) => n(x) > 0)
                .join(', ')}`,
        };
    },
    'golden-ratio-calculator': (v) => ({
        value: `${fmt(n(v.base) * GOLDEN, 2)}px`,
        detail: Array.from(
            { length: Math.min(50, Math.max(0, Math.round(n(v.steps)) || 0)) },
            (_, i) => fmt(n(v.base) * GOLDEN ** i, 1),
        ).join(' · '),
    }),
    'salary-converter': (v) => {
        const days = n(v.days ?? 5);
        const yearly =
            {
                Hourly: n(v.pay) * n(v.hours) * n(v.weeks),
                Daily: n(v.pay) * days * n(v.weeks),
                Weekly: n(v.pay) * n(v.weeks),
                'Every two weeks': (n(v.pay) * n(v.weeks)) / 2,
                Monthly: n(v.pay) * 12,
                Annual: n(v.pay),
            }[s(v.period)] ?? NaN;
        return {
            value: `${money(yearly)} a year`,
            detail: `${money(yearly / 12)} a month · ${money(yearly / n(v.weeks) / n(v.hours))} an hour`,
            rows: [
                ['Hour', money(yearly / n(v.weeks) / n(v.hours))],
                ['Day', money(yearly / n(v.weeks) / days)],
                ['Week', money(yearly / n(v.weeks))],
                ['Two weeks', money((yearly / n(v.weeks)) * 2)],
                ['Month', money(yearly / 12)],
                ['Year', money(yearly)],
            ],
        };
    },
    'freelance-rate-calculator': (v) => {
        const gross = (n(v.income) + n(v.cost)) / (1 - n(v.rate) / 100);
        const hours = n(v.weeks) * n(v.hours);
        return {
            value: `${money(gross / hours)} an hour`,
            detail: `${money((gross / hours) * n(v.day))} a day · ${money(gross)} a year before tax`,
        };
    },
};

export const missingFields = (fields: SettingField[], values: Values) =>
    fields
        .filter(
            (field) =>
                ['text', 'number', 'multiline'].includes(field.k) &&
                !field.opt &&
                !field.view &&
                fieldShown(field, fields, values as Record<string, string | number | boolean>) &&
                s(values[field.key] ?? field.i).trim() === '',
        )
        .map((field) => field.l);

const UNIT_KEYS = new Set(['from', 'to', 'ua', 'ub', 'units']);

export function calcResult(id: string, values: Values): CalcResult | undefined {
    const run = DEV_CALCS[id] ?? STARTUP_CALCS[id] ?? GROWTH_CALCS[id] ?? CALCS[id];
    if (!run) return undefined;
    try {
        const result = run(
            Object.fromEntries(
                Object.entries(values).map(([key, value]) => [
                    key,
                    UNIT_KEYS.has(key) && typeof value === 'string' ? americanUnit(value) : value,
                ]),
            ),
        );
        return /—|NaN|∞|undefined/.test(result.value) && result.value !== '—'
            ? problem(
                  'These values don’t give an answer. Check for a 0 or a value that is too large.',
              )
            : result;
    } catch {
        return problem('Check the inputs');
    }
}

console.assert(
    calcResult('temperature-converter', { value: 100, from: 'Celsius', to: 'Fahrenheit' })
        ?.value === '212 °F',
    '100 °C is 212 °F',
);
console.assert(
    calcResult('gcd-and-lcm-calculator', { a: '48', b: '18' })?.value === 'GCD 6',
    'gcd of 48 and 18 is 6',
);
console.assert(
    calcResult('roman-numeral-converter', { number: 'MMXXVI' })?.value === '2,026',
    'MMXXVI is 2026',
);
console.assert(
    calcResult('quadratic-equation-solver', { a: 1, b: -3, c: 2 })?.value === 'x = 2, x = 1',
    'x² − 3x + 2 has roots 2 and 1',
);
console.assert(
    calcResult('fraction-calculator', { a: '1/3', b: '1/6', mode: 'Add' })?.value === '1/2',
    '1/3 + 1/6 is 1/2',
);
console.assert(
    calcResult('scientific-calculator', { expression: 'sin(30) + 2^3', angle: 'Degrees' })
        ?.value === '8.5',
    'sin 30° + 2³ is 8.5',
);
console.assert(
    calcResult('profit-margin-calculator', { cost: 60, price: 100 })?.value === '40% margin',
    'cost 60, price 100 is a 40% margin',
);
console.assert(
    calcResult('break-even-calculator', { fixed: 1000, price: 100, cost: 60 })?.value ===
        '25 units',
    'break-even is 25 units',
);
console.assert(
    calcResult('timestamp-converter', { value: '0', zone: 'Asia/Dhaka' })?.detail?.includes(
        '06:00',
    ) === true,
    'epoch in Dhaka is 06:00',
);
console.assert(calcResult('prime-number-checker', { value: 97 })?.value === 'Prime', '97 is prime');
console.assert(
    calcResult('unix-timestamp', { value: '1767225600000', zone: 'UTC' })
        ?.rows?.map(([, text]) => text)
        .slice(1, 9)
        .join(' ') ===
        '1767225600 1767225600000 1767225600000000 1767225600000000000 Thu, 01 Jan 2026 00:00:00 +0000 1 2026-W01-4 2025-12-31T19:00:00-05:00',
    'a millisecond timestamp in every form',
);
console.assert(
    calcResult('iso-8601-formatter', {
        date: '2027-01-01T03:30',
        zone: 'Asia/Dhaka',
        format: 'UTC',
    })
        ?.rows?.map(([, text]) => text)
        .slice(0, 6)
        .join(' ') ===
        '2027-01-01T03:30:00+06:00 2026-12-31T21:30:00.000Z 20261231T213000Z 2027-01-01 2026-W53-5 2027-001',
    'ISO forms follow the wall clock of the zone',
);

export function randomNumbers(values: Values, pool: Uint8Array) {
    const min = Math.ceil(n(values.min ?? 1));
    const max = Math.floor(n(values.max ?? 100));
    const span = max - min + 1;
    const unique = values.duplicates === 'Unique';
    const count = Math.min(Math.max(1, n(values.count ?? 5)), unique ? span : 1000, 50);
    const source = fromPool(pool);
    const next = () => min + below(source, span);
    const out: number[] = [];
    while (out.length < count) {
        const x = next();
        if (!unique || !out.includes(x)) out.push(x);
    }
    if (values.order === 'Ascending') out.sort((a, b) => a - b);
    if (values.order === 'Descending') out.sort((a, b) => b - a);
    return out.map(String);
}

console.assert(
    new Set(
        randomNumbers(
            { min: 1, max: 5, count: 5, duplicates: 'Unique' },
            crypto.getRandomValues(new Uint8Array(256)),
        ),
    ).size === 5,
    'unique draws never repeat',
);

console.assert(
    calcResult('standard-deviation', { numbers: '2 4 4 4 5 5 7 9', kind: 'Population' })?.value ===
        'SD 2' &&
        calcResult('percentile-calculator', { numbers: '1 2 3 4 5', percentile: 50 })?.value ===
            'P50 = 3',
    'deviation and percentile',
);
console.assert(
    calcResult('percentile-calculator', {
        numbers: Array.from({ length: 101 }, (_, x) => x).join(' '),
        percentile: 29,
    })?.detail?.startsWith('30 of 101') &&
        calcResult('unit-price-comparison', {
            a: 0.06,
            qa: 3,
            ua: 'Kilograms',
            b: 0.02,
            qb: 1,
            ub: 'Kilograms',
        })?.value === 'Same price' &&
        calcResult('exponent-calculator', { a: 2, b: 127, mode: 'Power' })?.value ===
            '1.701412 × 10^38',
    'ranks, equal prices and large powers are exact',
);

const KNOWN: [string, Values, string][] = [
    ['average-calculator', { list: '4, 8, 12\n' }, '8'],
    ['date-difference', { start: '2026-01-01', end: '2026-07-01' }, '181 days'],
    ['add-subtract-days', { start: '2026-01-31', amount: 1, unit: 'months' }, 'Sat, 28 Feb 2026'],
    [
        'time-zone-converter',
        { time: '2026-03-08T03:30', from: 'America/New_York', to: 'UTC' },
        'Sun, 8 Mar 2026, 07:30',
    ],
    ['factorial-calculator', { value: 22 }, '1,124,000,727,777,607,680,000'],
    ['modulo-calculator', { a: '0.3', b: '0.1' }, '0'],
    ['break-even-calculator', { fixed: 1000, price: 60, cost: 100 }, '—'],
    ['break-even-calculator', { fixed: 1000, price: 0.3, cost: 0.1 }, '5,000 units'],
    ['ratio-calculator', { a: '1920', b: '1080', c: '' }, '16 : 9'],
    ['timestamp-converter', { value: '0\n1' }, '—'],
    ['timestamp-converter', { value: '05/01/2024' }, '—'],
    ['timestamp-converter', { value: 'decision 2024' }, '—'],
    [
        'timestamp-converter',
        { value: 'Sunday, 06-Nov-94 08:49:37 GMT' },
        calcResult('timestamp-converter', { value: '784111777' })?.value ?? '',
    ],
    ['ratio-calculator', { a: '0.00000125', b: '0.0000025', c: '' }, '1 : 2'],
    ['break-even-calculator', { fixed: 1e12, price: 0.99, cost: 0 }, '1,010,101,010,102 units'],
    ['modulo-calculator', { a: '-17', b: '5' }, '3'],
    ['modulo-calculator', { a: '5.5', b: '-2' }, '-0.5'],
    ['amount-in-words', { number: '0.999', currency: 'GBP' }, 'one pound'],
    ['exponent-calculator', { a: 2, b: -30, mode: 'Power' }, '9.31323 × 10^-10'],
    ['roman-numeral-converter', { number: 'IIII' }, '—'],
    [
        'mortgage-calculator',
        { price: 300000, down: 60000, rate: 6, years: 30, tax: 0, insurance: 0 },
        '1,438.92 a month',
    ],
];
for (const [id, values, answer] of KNOWN)
    console.assert(calcResult(id, values)?.value === answer, `${id} gives ${answer}`);

const GRANT = { shares: 48000, start: '2024-01-31', years: 4, cliff: 12, every: 'Month' };
const KNOWN_ROWS: [string, Values, string, string][] = [
    [
        'vesting-schedule',
        { ...GRANT, asOf: '2025-03-01' },
        'Next vesting',
        'Mon, 31 Mar 2025 · 1,000 shares',
    ],
    ['vesting-schedule', { ...GRANT, asOf: '2025-01-30' }, 'Not vested yet', '48,000 shares'],
    [
        'funding-round-calculator',
        { stake: 50, valuation: 'Pre-money', rounds: 'Seed: $1M, 4M, 10%' },
        'Worth at the last round’s price',
        '1,750,000',
    ],
    [
        'savings-goal-calculator',
        { target: 10000, principal: 1000, deposit: 100, rate: 5, years: 5 },
        'Monthly saving needed',
        '128.18',
    ],
    [
        'savings-goal-calculator',
        { target: 10000, principal: 1000, deposit: 100, rate: 0, years: 5 },
        'Time at the current saving',
        '7 years 6 months',
    ],
    ['prime-number-checker', { value: 7919 }, 'Next prime', '7,927'],
    ['duration-calculator', { durations: 'PT1H30M\n-00:15:00\n20m' }, 'ISO 8601', 'PT1H35M'],
    [
        'inflation-calculator',
        { price: 100, rate: 5, years: 10 },
        'What the same money will be worth',
        '61.39',
    ],
    ['percentile-calculator', { numbers: '15 20 35 40 50' }, 'Interquartile range', '20'],
    ['statistics-calculator', { numbers: '1 2 3 4 5 6 7 8 9 100' }, 'Outliers', '100'],
    ['statistics-calculator', { numbers: '1,2,3,4,5,6,7,8,9,100' }, 'Outliers', '100'],
];
for (const [id, values, name, answer] of KNOWN_ROWS)
    console.assert(
        new Map(calcResult(id, { percentile: 90, ...values })?.rows).get(name) === answer,
        `${id} gives ${name} ${answer}`,
    );
