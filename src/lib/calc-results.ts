import { displayNumber, evaluate } from '@/lib/calculator';
import { DEV_CALCS, type DevCalcResult } from '@/lib/dev-calc';
import { below, fromPool } from '@/lib/sec-gen';

type Value = string | number | boolean;
type Values = Record<string, Value | undefined>;
export type CalcResult = DevCalcResult;

const n = (v: Value | undefined) => {
    const x = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/,/g, ''));
    return Number.isFinite(x) ? x : NaN;
};
const s = (v: Value | undefined) => String(v ?? '');
const fmt = (x: number, digits = 2) =>
    Number.isFinite(x) ? x.toLocaleString('en-GB', { maximumFractionDigits: digits }) : '—';
const money = (x: number) =>
    Number.isFinite(x)
        ? x.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : '—';
const nums = (v: Value | undefined) =>
    s(v)
        .split(/[\s,;]+/)
        .map(Number)
        .filter((x) => s(x) !== '' && Number.isFinite(x));
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const seconds = (t: string) => {
    const neg = t.trim().startsWith('-');
    const iso = /^-?PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(t.trim());
    if (iso) return (neg ? -1 : 1) * (+(iso[1] ?? 0) * 3600 + +(iso[2] ?? 0) * 60 + +(iso[3] ?? 0));
    const unit = /^-?(\d+(?:\.\d+)?)\s*(h|m|s)$/i.exec(t.trim());
    if (unit)
        return (
            (neg ? -1 : 1) *
            +unit[1] *
            { h: 3600, m: 60, s: 1 }[unit[2].toLowerCase() as 'h' | 'm' | 's']
        );
    const parts = t.replace('-', '').split(':').map(Number);
    if (parts.some((x) => !Number.isFinite(x))) return NaN;
    return (neg ? -1 : 1) * parts.reduce((sum, x) => sum * 60 + x, 0);
};
const clock = (total: number) => {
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
const date = (v: Value | undefined) => new Date(DATE.test(s(v).trim()) ? s(v).trim() : NaN);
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
const checkDates = (v: Values, labels: Record<string, string>, holidays?: string) => {
    const bad = Object.entries(labels)
        .filter(([key]) => Number.isNaN(date(v[key]).getTime()))
        .map(([, label]) => label);
    const wrong = holidays ? dateList(v[holidays]).bad : [];
    if (wrong.length) bad.push(`holiday “${wrong.join('”, “')}”`);
    return bad.length
        ? { value: '—', detail: `Check ${bad.join(', ')}: use a date like 2026-01-31` }
        : undefined;
};
const isoDay = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const dateText = (d: Date) =>
    Number.isNaN(d.getTime())
        ? '—'
        : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const payment = (principal: number, yearly: number, months: number) => {
    const r = yearly / 1200;
    return r ? (principal * r) / (1 - (1 + r) ** -months) : principal / months;
};

const LENGTH: Record<string, number> = {
    Millimetres: 0.001,
    Centimetres: 0.01,
    Metres: 1,
    Kilometres: 1000,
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
    'Metres per second': 1,
    'Kilometres per hour': 1 / 3.6,
    'Miles per hour': 0.44704,
    Knots: 0.514444,
    'Feet per second': 0.3048,
};
const AREA: Record<string, number> = {
    'Square centimetres': 1e-4,
    'Square metres': 1,
    'Square kilometres': 1e6,
    'Square inches': 0.00064516,
    'Square feet': 0.09290304,
    'Square yards': 0.83612736,
    Acres: 4046.8564224,
    Hectares: 10000,
    'Square miles': 2589988.110336,
};
const VOLUME: Record<string, number> = {
    Millilitres: 0.001,
    Litres: 1,
    'Cubic metres': 1000,
    'US fluid ounces': 0.0295735,
    'US cups': 0.236588,
    'US pints': 0.473176,
    'US quarts': 0.946353,
    'US gallons': 3.785411784,
    'Imperial gallons': 4.54609,
    'US tablespoons': 0.0147868,
};
const UNIT_PRICE: Record<string, number> = {
    Pieces: 1,
    Grams: 1,
    Kilograms: 1000,
    Millilitres: 1,
    Litres: 1000,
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
};
const UNIT_KIND: Record<string, string> = {
    Pieces: 'pieces',
    Grams: 'weight',
    Kilograms: 'weight',
    'Ounces (weight)': 'weight',
    Pounds: 'weight',
    Millilitres: 'volume',
    Litres: 'volume',
    'US fluid ounces': 'volume',
};
const PER: Record<string, [string, number]> = {
    pieces: ['piece', 1],
    weight: ['kg', 1000],
    volume: ['litre', 1000],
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

const convert = (v: Values, table: Record<string, number>): CalcResult => {
    const from = table[s(v.from)];
    const to = table[s(v.to)];
    const out = (n(v.value) * from) / to;
    return {
        value: `${fmt(out, 4)} ${s(v.to).toLowerCase()}`,
        detail: `${fmt(n(v.value), 4)} ${s(v.from).toLowerCase()}`,
    };
};
const fraction = (t: string) => {
    const [a, b = '1'] = t.split('/');
    return [n(a), n(b)] as const;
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
    if (x < 20) return ONES[x];
    if (x < 100) return TENS[Math.floor(x / 10)] + (x % 10 ? `-${ONES[x % 10]}` : '');
    if (x < 1000)
        return `${ONES[Math.floor(x / 100)]} hundred${x % 100 ? ` and ${words(x % 100)}` : ''}`;
    for (const [size, name] of [
        [1e9, 'billion'],
        [1e6, 'million'],
        [1e3, 'thousand'],
    ] as const)
        if (x >= size)
            return `${words(Math.floor(x / size))} ${name}${x % size ? `${x % size < 100 ? ' and' : ''} ${words(x % size)}` : ''}`;
    return String(x);
};
const CURRENCY: Record<string, [string, string]> = {
    USD: ['dollars', 'cents'],
    EUR: ['euros', 'cents'],
    GBP: ['pounds', 'pence'],
    BDT: ['taka', 'poisha'],
    INR: ['rupees', 'paise'],
};
const ACTIVITY: Record<string, number> = {
    Sedentary: 1.2,
    Light: 1.375,
    Moderate: 1.55,
    'Very active': 1.725,
    'Extra active': 1.9,
};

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
        const exact = n(v.fixed) / (n(v.price) - n(v.cost));
        const units = Math.ceil(exact);
        const sales = `${money(units * n(v.price))} in sales`;
        return {
            value: `${fmt(units, 0)} units`,
            detail: exact === units ? sales : `${fmt(exact)} rounded up · ${sales}`,
        };
    },
    'revenue-calculator': (v) => {
        const g = 1 + n(v.growth) / 100;
        const first = n(v.units) * n(v.price);
        const total = g === 1 ? first * n(v.months) : (first * (g ** n(v.months) - 1)) / (g - 1);
        return {
            value: money(total),
            detail: `Month ${fmt(n(v.months), 0)}: ${money(first * g ** (n(v.months) - 1))}`,
        };
    },
    'commission-calculator': (v) => {
        const commission = (n(v.sales) * n(v.rate)) / 100;
        return {
            value: money(n(v.base) + commission),
            detail: `Commission ${money(commission)} + base ${money(n(v.base))}`,
        };
    },
    'roas-calculator': (v) => ({
        value: `${fmt(n(v.revenue) / n(v.spend))}×`,
        detail: `${fmt((n(v.revenue) / n(v.spend)) * 100, 0)}% · ${money(n(v.revenue) - n(v.spend))} after ad spend`,
    }),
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
        const input = s(v.value).trim();
        const numericText = /^[+-]?\d+(?:\.\d+)?$/.test(input);
        const numeric = numericText ? n(input) : NaN;
        const parsed = input && !numericText ? Date.parse(input) : NaN;
        const raw = Number.isNaN(numeric) ? parsed : numeric;
        const d = new Date(raw > 1e11 ? raw : raw * 1000);
        return Number.isNaN(d.getTime())
            ? { value: '—', detail: 'Enter Unix seconds, milliseconds or an ISO date' }
            : {
                  value:
                      s(v.output) === 'RFC 2822'
                          ? d.toUTCString()
                          : s(v.output) === 'Unix seconds'
                            ? String(Math.floor(d.getTime() / 1000))
                            : s(v.output) === 'Unix milliseconds'
                              ? String(d.getTime())
                              : d.toISOString().replace('.000', ''),
                  detail: zoned(d, s(v.zone).trim() || 'UTC'),
              };
    },
    'aspect-ratio-calculator': (v) => {
        const w = n(v.width),
            h = n(v.height),
            g = gcd(w, h);
        const other =
            s(v.axis) === 'width'
                ? Math.round((n(v.target) * h) / w)
                : Math.round((n(v.target) * w) / h);
        return {
            value: `${w / g} : ${h / g}`,
            detail:
                s(v.axis) === 'width'
                    ? `${fmt(n(v.target))} × ${other}`
                    : `${other} × ${fmt(n(v.target))}`,
        };
    },
    'scientific-calculator': (v) => {
        const outcome = evaluate(s(v.expression), {
            degrees: s(v.angle) !== 'Radians',
            ans: n(v.answer) || 0,
            mem: n(v.memory) || 0,
        });
        if (!outcome) return { value: '—', detail: 'Type an expression or use the keypad' };
        return outcome.error === undefined
            ? { value: displayNumber(outcome.value), detail: s(v.expression) }
            : { value: '—', detail: outcome.error };
    },
    'unit-converter': (v) => {
        const quantity = s(v.category) || 'Length';
        if (quantity === 'Temperature') {
            const units = Object.keys(toKelvin);
            const from = units.includes(s(v.from)) ? s(v.from) : 'Celsius';
            const to = units.includes(s(v.to)) ? s(v.to) : 'Fahrenheit';
            return {
                value: `${fmt(fromKelvin[to](toKelvin[from](n(v.value))), 2)} ° ${to}`,
                detail:
                    from === s(v.from) && to === s(v.to)
                        ? `${fmt(n(v.value))} ° ${from}`
                        : `${fmt(n(v.value))} ° ${from} · pick temperature units in From and To`,
            };
        }
        const table = QUANTITY[quantity] ?? LENGTH;
        const units = Object.keys(table);
        const from = units.includes(s(v.from)) ? s(v.from) : units[0];
        const to = units.includes(s(v.to)) ? s(v.to) : units[1];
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
        const out = fromKelvin[s(v.to)](toKelvin[s(v.from)](n(v.value)));
        return {
            value: `${fmt(out, 2)} ° ${s(v.to)}`,
            detail: `${fmt(n(v.value))} ° ${s(v.from)}`,
        };
    },
    'bytes-converter': (v) => {
        const units = ['b', 'kb', 'mb', 'gb', 'tb', 'pb', 'eb'];
        const unit = s(v.unit);
        const binary = unit.includes('i') || s(v.system) === 'binary';
        const power = units.indexOf(unit.replace('i', ''));
        const bytes = n(v.value) * (binary ? 1024 : 1000) ** power;
        return {
            value: `${fmt(bytes, 0)} bytes`,
            detail: `${fmt(bytes / 1024 ** 3, 3)} GiB · ${fmt(bytes / 1e9, 3)} GB`,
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
            return { value: `${fmt(((b - a) / a) * 100)}%`, detail: `From ${fmt(a)} to ${fmt(b)}` };
        if (mode === 'Percent difference')
            return {
                value: `${fmt((Math.abs(a - b) / ((a + b) / 2)) * 100)}%`,
                detail: 'Relative to the average',
            };
        return { value: fmt((a / 100) * b), detail: `${fmt(a)}% of ${fmt(b)}` };
    },
    'percentage-change': (v) => ({
        value: `${fmt(((n(v.b) - n(v.a)) / n(v.a)) * 100)}%`,
        detail: `${fmt(n(v.a))} → ${fmt(n(v.b))} · ${fmt(n(v.b) - n(v.a))} difference`,
    }),
    'ratio-calculator': (v) => ({
        value: fmt((n(v.b) * n(v.c)) / n(v.a), 4),
        detail: `${s(v.a)} : ${s(v.b)} = ${s(v.c)} : x`,
    }),
    'proportion-calculator': (v) => ({
        value: fmt((n(v.b) * n(v.c)) / n(v.a), 4),
        detail: `${s(v.a)} / ${s(v.b)} = ${s(v.c)} / x`,
    }),
    'compound-interest': (v) => {
        const per = { Monthly: 12, Quarterly: 4, Annually: 1, Daily: 365 }[s(v.frequency)] ?? 12;
        const r = n(v.rate) / 100 / per,
            k = per * n(v.years);
        const fromDeposits = r ? (n(v.deposit) * ((1 + r) ** k - 1)) / r : n(v.deposit) * k;
        const total = n(v.principal) * (1 + r) ** k + fromDeposits * (per === 12 ? 1 : 12 / per);
        const paid = n(v.principal) + n(v.deposit) * 12 * n(v.years);
        return {
            value: money(total),
            detail: `${money(paid)} paid in · ${money(total - paid)} interest`,
        };
    },
    'simple-interest': (v) => {
        const interest = (n(v.principal) * n(v.rate) * n(v.years)) / 100;
        return { value: money(n(v.principal) + interest), detail: `${money(interest)} interest` };
    },
    'cagr-calculator': (v) => ({
        value: `${fmt(((n(v.end) / n(v.principal)) ** (1 / n(v.years)) - 1) * 100)}% a year`,
        detail: `${fmt(n(v.principal))} → ${fmt(n(v.end))} in ${fmt(n(v.years))} years`,
    }),
    'roi-calculator': (v) => ({
        value: `${fmt(((n(v.end) - n(v.principal)) / n(v.principal)) * 100)}%`,
        detail: `${fmt(((n(v.end) / n(v.principal)) ** (1 / n(v.years)) - 1) * 100)}% a year`,
    }),
    'loan-calculator': (v) => {
        const m = payment(n(v.principal), n(v.rate), n(v.months));
        return {
            value: `${money(m)} a month`,
            detail: `${money(m * n(v.months))} in total · ${money(m * n(v.months) - n(v.principal))} interest`,
        };
    },
    'emi-calculator': (v) => {
        const m = payment(n(v.principal), n(v.rate), n(v.months));
        return {
            value: `${money(m)} EMI`,
            detail: `${money(m * n(v.months) - n(v.principal))} interest over ${fmt(n(v.months))} months`,
        };
    },
    'mortgage-calculator': (v) => {
        const loan = n(v.price) - n(v.down);
        const m = payment(loan, n(v.rate), n(v.years) * 12) + (n(v.tax) + n(v.insurance)) / 12;
        return {
            value: `${money(m)} a month`,
            detail: `Loan ${money(loan)} · ${fmt(n(v.years))} years`,
        };
    },
    'discount-calculator': (v) => {
        const out = n(v.price) * (1 - n(v.discount) / 100) * (1 - n(v.second) / 100);
        return {
            value: money(out),
            detail: `You save ${money(n(v.price) - out)} · ${fmt((1 - out / n(v.price)) * 100)}% off`,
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
            detail: `${money(total)} split ${fmt(n(v.people))} ways`,
        };
    },
    'time-calculator': (v) => {
        const sign = s(v.mode) === 'Subtract' ? -1 : 1;
        return {
            value: clock(seconds(s(v.first)) + sign * seconds(s(v.second))),
            detail: `${s(v.first)} ${sign > 0 ? '+' : '−'} ${s(v.second)}`,
        };
    },
    'date-difference': (v) => {
        const wrong = checkDates(v, { start: 'Start', end: 'End' }, 'holidays');
        if (wrong) return wrong;
        const { days: off } = dateList(v.holidays);
        let working = 0,
            skipped = 0;
        for (
            let d = new Date(date(v.start).toDateString());
            d < date(v.end) || (v.includeEnd === true && isoDay(d) === isoDay(date(v.end)));
            d.setDate(d.getDate() + 1)
        )
            if (d.getDay() % 6) {
                if (off.has(isoDay(d))) skipped++;
                else working++;
            }
        const ms =
            date(v.end).getTime() - date(v.start).getTime() + (v.includeEnd === true ? day : 0);
        const days = Math.floor(ms / day);
        return {
            value: `${fmt(days, 0)} days`,
            detail: `${fmt(ms / 3_600_000, 1)} hours · ${fmt(days / 7, 1)} weeks · ${working} working days${skipped ? ` (${skipped} holidays left out)` : ''}`,
        };
    },
    'time-zone-converter': (v) => {
        const zoneOk = (zone: string) => {
            try {
                new Intl.DateTimeFormat('en', { timeZone: zone });
                return true;
            } catch {
                return false;
            }
        };
        const problems = [
            Number.isNaN(date(v.time).getTime()) ? 'Date and time: use 2026-03-15T09:00' : '',
            ...[s(v.from), s(v.to)]
                .filter((zone) => !zoneOk(zone))
                .map((zone) => `“${zone}” isn’t a time zone`),
        ].filter(Boolean);
        if (problems.length) return { value: '—', detail: problems.join(' · ') };
        const wall = new Date(`${s(v.time).trim()}Z`);
        const offset = (zone: string) => {
            const inZone = new Date(wall.toLocaleString('en-US', { timeZone: zone }));
            const inUtc = new Date(wall.toLocaleString('en-US', { timeZone: 'UTC' }));
            return inZone.getTime() - inUtc.getTime();
        };
        const d = new Date(wall.getTime() - offset(s(v.from)));
        const fmtIn = (zone: string) =>
            d.toLocaleString('en-GB', { timeZone: zone, dateStyle: 'medium', timeStyle: 'short' });
        return { value: fmtIn(s(v.to)), detail: `${fmtIn(s(v.from))} in ${s(v.from)}` };
    },
    'add-subtract-days': (v) => {
        const wrong = checkDates(v, { start: 'Start' }, 'holidays');
        if (wrong) return wrong;
        const { days: off } = dateList(v.holidays);
        const d = date(v.start);
        const amount = n(v.amount);
        const unit = s(v.unit);
        if (unit === 'weeks') d.setDate(d.getDate() + amount * 7);
        else if (unit === 'months') d.setMonth(d.getMonth() + amount);
        else if (unit === 'years') d.setFullYear(d.getFullYear() + amount);
        else if (unit === 'business days')
            for (let left = amount; left > 0;) {
                d.setDate(d.getDate() + 1);
                if (d.getDay() % 6 && !off.has(isoDay(d))) left--;
            }
        else d.setDate(d.getDate() + amount);
        const note = off.size
            ? unit === 'business days'
                ? ` · skips ${off.size} ${off.size === 1 ? 'holiday' : 'holidays'}`
                : ' · holidays count only for business days'
            : '';
        return { value: dateText(d), detail: `${s(v.start)} + ${fmt(amount)} ${unit}${note}` };
    },
    'dpi-and-print-size': (v) => {
        const inch = s(v.unit) === 'cm' ? 2.54 : 1;
        const mode = s(v.mode).toLowerCase();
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
            };
        return {
            value: `${fmt((n(v.width) / n(v.dpi)) * inch, 3)} × ${fmt((n(v.height) / n(v.dpi)) * inch, 3)} ${s(v.unit)}`,
            detail: `At ${fmt(n(v.dpi))} DPI`,
        };
    },
    'resolution-calculator': (v) => {
        const ppi = Math.hypot(n(v.width), n(v.height)) / n(v.diagonal);
        const g = gcd(n(v.width), n(v.height));
        return {
            value: `${fmt(ppi, 1)} PPI`,
            detail: `${n(v.width) / g} : ${n(v.height) / g} · ${fmt((n(v.width) * n(v.height)) / 1e6, 2)} MP`,
        };
    },
    'sip-calculator': (v) => {
        const r = n(v.rate) / 1200,
            k = n(v.years) * 12;
        const total =
            (r ? (n(v.deposit) * ((1 + r) ** k - 1)) / r : n(v.deposit) * k) *
            (s(v.when).startsWith('Start') ? 1 + r : 1);
        return {
            value: money(total),
            detail: `${money(n(v.deposit) * k)} invested · ${money(total - n(v.deposit) * k)} gain`,
        };
    },
    'inflation-calculator': (v) => ({
        value: money(n(v.price) * (1 + n(v.rate) / 100) ** n(v.years)),
        detail: `What ${money(n(v.price))} costs in ${fmt(n(v.years))} years`,
    }),
    'savings-goal-calculator': (v) => {
        const r = n(v.rate) / 1200,
            k = n(v.years) * 12;
        const total =
            n(v.principal) * (1 + r) ** k +
            (r ? (n(v.deposit) * ((1 + r) ** k - 1)) / r : n(v.deposit) * k);
        return {
            value: total >= n(v.target) ? 'Goal reached' : `${money(n(v.target) - total)} short`,
            detail: `${money(total)} saved in ${fmt(n(v.years))} years`,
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
        const a = (n(v.a) / (n(v.qa) * UNIT_PRICE[s(v.ua)])) * size;
        const b = (n(v.b) / (n(v.qb) * UNIT_PRICE[s(v.ub)])) * size;
        return {
            value: a === b ? 'Same price' : a < b ? 'A is cheaper' : 'B is cheaper',
            detail: `A ${money(a)} · B ${money(b)} per ${per}`,
        };
    },
    'sales-tax-calculator': (v) => {
        const add = s(v.mode) === 'Add tax';
        const total = add ? n(v.price) * (1 + n(v.rate) / 100) : n(v.price);
        const net = add ? n(v.price) : n(v.price) / (1 + n(v.rate) / 100);
        return { value: money(add ? total : net), detail: `Tax ${money(total - net)}` };
    },
    'average-calculator': (v) => {
        const list = nums(v.list);
        return {
            value: fmt(list.reduce((a, b) => a + b, 0) / list.length, 4),
            detail: `${list.length} numbers · sum ${fmt(list.reduce((a, b) => a + b, 0))}`,
        };
    },
    'weighted-average': (v) => {
        const pairs = s(v.pairs)
            .split('\n')
            .map((line) => line.split(',').map(Number))
            .filter((p) => p.length === 2 && p.every(Number.isFinite));
        const weight = pairs.reduce((sum, [, w]) => sum + w, 0);
        return {
            value: fmt(pairs.reduce((sum, [x, w]) => sum + x * w, 0) / weight, 4),
            detail: `${pairs.length} values · total weight ${fmt(weight)}`,
        };
    },
    'prime-number-checker': (v) => {
        const x = Math.floor(n(v.value));
        let f = 2;
        while (f * f <= x && x % f) f++;
        const prime = x > 1 && f * f > x;
        return {
            value: prime ? 'Prime' : 'Not prime',
            detail: prime
                ? `${fmt(x, 0)} has no divisors but 1 and itself`
                : x > 1
                  ? `Divisible by ${f}`
                  : 'Primes start at 2',
        };
    },
    'gcd-and-lcm-calculator': (v) => {
        const g = gcd(n(v.a), n(v.b));
        return {
            value: `GCD ${fmt(g, 0)}`,
            detail: `LCM ${fmt(Math.abs(n(v.a) * n(v.b)) / g, 0)}`,
        };
    },
    'factorial-calculator': (v) => {
        const x = Math.floor(n(v.value));
        let out = 1n;
        for (let i = 2n; i <= BigInt(Math.max(0, Math.min(x, 500))); i++) out *= i;
        const text = out.toString();
        return {
            value:
                text.length > 24
                    ? `${text.slice(0, 1)}.${text.slice(1, 6)} × 10^${text.length - 1}`
                    : Number(text).toLocaleString('en-GB'),
            detail: `${x}! · ${text.length} digits`,
        };
    },
    'exponent-calculator': (v) => {
        const root = s(v.mode) === 'Root';
        return {
            value: fmt(root ? n(v.a) ** (1 / n(v.b)) : n(v.a) ** n(v.b), 6),
            detail: root
                ? `${fmt(n(v.b))}th root of ${fmt(n(v.a))}`
                : `${fmt(n(v.a))} to the power ${fmt(n(v.b))}`,
        };
    },
    'logarithm-calculator': (v) => ({
        value: fmt(Math.log(n(v.a)) / Math.log(n(v.b)), 6),
        detail: `log base ${fmt(n(v.b))} of ${fmt(n(v.a))}`,
    }),
    'modulo-calculator': (v) => {
        const a = n(v.a),
            b = n(v.b);
        return {
            value: fmt(((a % b) + b) % b, 0),
            detail: `Remainder ${fmt(a % b, 0)} · quotient ${fmt(Math.floor(a / b), 0)}`,
        };
    },
    'quadratic-equation-solver': (v) => {
        const a = n(v.a),
            b = n(v.b),
            c = n(v.c),
            disc = b * b - 4 * a * c;
        if (disc < 0) return { value: 'No real roots', detail: `Discriminant ${fmt(disc)}` };
        const r1 = (-b + Math.sqrt(disc)) / (2 * a),
            r2 = (-b - Math.sqrt(disc)) / (2 * a);
        return {
            value: disc ? `x = ${fmt(r1, 4)}, x = ${fmt(r2, 4)}` : `x = ${fmt(r1, 4)}`,
            detail: `Discriminant ${fmt(disc)}`,
        };
    },
    'fraction-calculator': (v) => {
        const bad = [s(v.a), s(v.b)].filter(
            (x) => !/^\s*-?\d+(\.\d+)?\s*(\/\s*-?\d+(\.\d+)?)?\s*$/.test(x),
        );
        if (bad.length)
            return { value: '—', detail: `“${bad.join('”, “')}” isn’t a fraction: use 3/4 or 2` };
        const [a, b] = fraction(s(v.a)),
            [c, d] = fraction(s(v.b));
        const [p, q] = {
            Add: [a * d + c * b, b * d],
            Subtract: [a * d - c * b, b * d],
            Multiply: [a * c, b * d],
            Divide: [a * d, b * c],
        }[s(v.mode)] ?? [NaN, 1];
        const g = gcd(p, q) || 1;
        return {
            value: q / g === 1 ? fmt(p / g, 0) : `${p / g}/${q / g}`,
            detail: `${fmt(p / q, 6)} as a decimal`,
        };
    },
    'week-number': (v) => {
        const wrong = checkDates(v, { date: 'Date' });
        if (wrong) return wrong;
        const d = date(v.date);
        const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
        t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
        const week = Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / day + 1) / 7);
        return {
            value: `Week ${week}`,
            detail: `ISO ${t.getUTCFullYear()}-W${String(week).padStart(2, '0')}`,
        };
    },
    'relative-time': (v) => {
        const wrong = checkDates(v, { date: 'Date and time', reference: 'Reference time' });
        if (wrong) return wrong;
        const ms = date(v.date).getTime() - date(v.reference).getTime();
        const style = s(v.style).toLowerCase() as 'long' | 'short' | 'narrow';
        const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style });
        const [amount, unit] =
            Math.abs(ms) >= 7 * day
                ? [ms / (7 * day), 'week']
                : Math.abs(ms) >= day
                  ? [ms / day, 'day']
                  : [ms / 3_600_000, 'hour'];
        return {
            value: rtf.format(Math.round(amount), unit as Intl.RelativeTimeFormatUnit),
            detail: `${fmt(ms / day, 1)} days`,
        };
    },
    'duration-calculator': (v) => {
        const list = s(v.durations).split('\n').filter(Boolean).map(seconds);
        return {
            value: clock(list.reduce((a, b) => a + b, 0)),
            detail: `${list.length} durations`,
        };
    },
    'working-days-calculator': (v) => {
        const wrong = checkDates(v, { start: 'Start date', end: 'End date' }, 'holidays');
        if (wrong) return wrong;
        const start = date(v.start),
            end = date(v.end);
        const holidays = dateList(v.holidays).days;
        let count = 0;
        for (
            let d = new Date(start);
            d < end || (d.getTime() === end.getTime() && s(v.inclusive) === 'Include both');
            d.setDate(d.getDate() + 1)
        )
            if (d.getDay() % 6 && !holidays.has(isoDay(d))) count++;
        return { value: `${count} working days`, detail: `${dateText(start)} – ${dateText(end)}` };
    },
    'roman-numeral-converter': (v) => {
        const raw = s(v.number).trim().toUpperCase();
        if (/^\d+$/.test(raw)) {
            let x = +raw,
                out = '';
            for (const [size, letter] of ROMAN)
                while (x >= size) {
                    out += letter;
                    x -= size;
                }
            return { value: out, detail: `${raw} in Roman numerals` };
        }
        let total = 0;
        for (let i = 0; i < raw.length; i++) {
            const here = ROMAN.find(([, l]) => l === raw[i])?.[0] ?? NaN;
            const next = ROMAN.find(([, l]) => l === raw[i + 1])?.[0] ?? 0;
            total += here < next ? -here : here;
        }
        return { value: fmt(total, 0), detail: `${raw} as a number` };
    },
    'number-to-words': (v) => {
        const [whole, part = ''] = s(v.number).split('.');
        const text = words(Math.floor(n(whole)));
        return {
            value: part ? `${text} point ${[...part].map((d) => ONES[+d]).join(' ')}` : text,
            detail: s(v.number),
        };
    },
    'amount-in-words': (v) => {
        const [major, minor] = CURRENCY[s(v.currency)] ?? ['units', 'hundredths'];
        const x = n(v.number);
        const cents = Math.round((x % 1) * 100);
        return {
            value: `${words(Math.floor(x))} ${major}${cents ? ` and ${words(cents)} ${minor}` : ''}`,
            detail: `${s(v.currency)} ${money(x)}`,
        };
    },
    'age-calculator': (v) => {
        const wrong = checkDates(v, { birth: 'Birth date', asOf: 'As of' });
        if (wrong) return wrong;
        const b = date(v.birth),
            a = date(v.asOf);
        let years = a.getFullYear() - b.getFullYear(),
            months = a.getMonth() - b.getMonth();
        if (a.getDate() < b.getDate()) months--;
        if (months < 0) {
            years--;
            months += 12;
        }
        return {
            value: `${years} years, ${months} months`,
            detail: `${fmt((a.getTime() - b.getTime()) / day, 0)} days`,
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
        const litres =
            unit === 'L/100 km'
                ? (km * n(v.economy)) / 100
                : unit === 'km/L'
                  ? km / n(v.economy)
                  : (km / 1.609344 / n(v.economy)) * 3.785411784;
        const cost = litres * n(v.price);
        return {
            value: money(cost),
            detail: `${fmt(litres, 1)} L · ${money(cost / n(v.people))} each`,
        };
    },
    'electricity-cost': (v) => {
        const kwh = (n(v.watts) * n(v.hours) * n(v.count) * n(v.days)) / 1000;
        return {
            value: money(kwh * n(v.price)),
            detail: `${fmt(kwh, 1)} kWh over ${fmt(n(v.days))} days`,
        };
    },
    'running-pace-calculator': (v) => {
        const unit = s(v.units) === 'Miles' ? 'mi' : 'km';
        const mode = s(v.mode);
        if (mode === 'Elapsed time')
            return {
                value: clock(seconds(s(v.pace)) * n(v.distance)),
                detail: `${fmt(n(v.distance))} ${unit} at ${s(v.pace)} per ${unit}`,
            };
        if (mode === 'Distance')
            return {
                value: `${fmt(seconds(s(v.time)) / seconds(s(v.pace)), 2)} ${unit}`,
                detail: `${s(v.time)} at ${s(v.pace)} per ${unit}`,
            };
        const pace = seconds(s(v.time)) / n(v.distance);
        return {
            value: `${clock(pace).replace(/^00:/, '')} per ${unit}`,
            detail: `${fmt(3600 / pace, 1)} ${unit}/h`,
        };
    },
    'statistics-calculator': (v) => {
        const list = nums(v.numbers).sort((a, b) => a - b);
        if (!list.length) return { value: '—', detail: 'Enter some numbers' };
        const mean = list.reduce((a, b) => a + b, 0) / list.length;
        const mid = list.length / 2;
        const median = list.length % 2 ? list[Math.floor(mid)] : (list[mid - 1] + list[mid]) / 2;
        const sd = Math.sqrt(list.reduce((sum, x) => sum + (x - mean) ** 2, 0) / list.length);
        return {
            value: `Mean ${fmt(mean, 3)}`,
            detail: `Median ${fmt(median)} · SD ${fmt(sd, 3)} · range ${fmt(list[0])}–${fmt(list[list.length - 1])}`,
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
            detail: `${sample ? 'Sample' : 'Population'} · variance ${fmt(variance, 4)} · mean ${fmt(mean, 3)} · n ${list.length}`,
        };
    },
    'percentile-calculator': (v) => {
        const list = nums(v.numbers).sort((a, b) => a - b);
        const p = Math.min(100, Math.max(0, n(v.percentile)));
        if (!list.length || !Number.isFinite(p))
            return { value: '—', detail: `Enter numbers to find the ${fmt(p)}th percentile` };
        const rank = (p / 100) * (list.length - 1);
        const low = list[Math.floor(rank)];
        const high = list[Math.ceil(rank)];
        const value = low + (high - low) * (rank - Math.floor(rank));
        return {
            value: `P${fmt(p)} = ${fmt(value, 3)}`,
            detail: `${list.filter((x) => x <= value).length} of ${list.length} values at or below · linear interpolation`,
        };
    },
    '8px-grid-calculator': (v) => {
        const base = n(v.base);
        const down = Math.floor(n(v.value) / base) * base;
        return {
            value: `${fmt(Math.round(n(v.value) / base) * base)}px`,
            detail: `Steps: ${Array.from({ length: n(v.steps) }, (_, i) =>
                fmt(down - base * 2 + base * i),
            )
                .filter((x) => n(x) > 0)
                .join(', ')}`,
        };
    },
    'golden-ratio-calculator': (v) => ({
        value: `${fmt(n(v.base) * 1.618, 2)}px`,
        detail: Array.from({ length: n(v.steps) }, (_, i) => fmt(n(v.base) * 1.618 ** i, 1)).join(
            ' · ',
        ),
    }),
    'salary-converter': (v) => {
        const yearly =
            {
                Hourly: n(v.pay) * n(v.hours) * n(v.weeks),
                Weekly: n(v.pay) * n(v.weeks),
                Monthly: n(v.pay) * 12,
                Annual: n(v.pay),
            }[s(v.period)] ?? NaN;
        return {
            value: `${money(yearly)} a year`,
            detail: `${money(yearly / 12)} a month · ${money(yearly / n(v.weeks) / n(v.hours))} an hour`,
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

export function calcResult(id: string, values: Values): CalcResult | undefined {
    const run = DEV_CALCS[id] ?? CALCS[id];
    if (!run) return undefined;
    try {
        return run(values);
    } catch {
        return { value: '—', detail: 'Check the inputs' };
    }
}

console.assert(
    calcResult('temperature-converter', { value: 100, from: 'Celsius', to: 'Fahrenheit' })
        ?.value === '212 ° Fahrenheit',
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
