import { z } from 'zod';

import {
    fieldShown,
    isBlankField,
    valueText,
    type FieldFormat,
    type SettingField,
} from '@/lib/tool-settings';

type Value = string | number | boolean;

const test = (read: (text: string) => boolean, message: string) => z.string().refine(read, message);

const canOpen = (text: string, schemes?: string[]) => {
    const full = /^[a-z][a-z\d+.-]*:(?!\d)/i.test(text) ? text : `https://${text}`;
    return (
        !/\s/.test(text) &&
        URL.canParse(full) &&
        (!schemes || schemes.includes(new URL(full).protocol))
    );
};

const isZone = (zone: string) => {
    try {
        return Boolean(new Intl.DateTimeFormat('en', { timeZone: zone }));
    } catch {
        return false;
    }
};

const isJson = (text: string) => {
    try {
        JSON.parse(text);
        return true;
    } catch {
        return false;
    }
};

const between = (limit: number, name: string) =>
    test((text) => Math.abs(Number(text)) <= limit, `Type a ${name} from −${limit} to ${limit}`);

const plainNumber = (text: string) => text.replace(/[\s,%]/g, '');
const amount = z
    .string()
    .transform(plainNumber)
    .pipe(z.string().regex(/^(\d*\.?\d+|\d+\.)$/, 'Type a number, such as 12.50'))
    .transform(Number)
    .pipe(z.number().max(1e9, 'At most 1,000,000,000'));

const WEB = 'Type a web address, such as https://example.com';
const isDay = (text: string) => z.iso.date().safeParse(text).success;

const FORMATS: Record<FieldFormat, z.ZodType<unknown, string>> = {
    address: test((text) => canOpen(text), WEB),
    web: test((text) => canOpen(text, ['http:', 'https:']), WEB),
    request: test(
        (text) => /^curl\s/i.test(text) || canOpen(text, ['http:', 'https:']),
        'Type a web address, or paste a cURL command',
    ),
    socket: test(
        (text) => canOpen(text, ['ws:', 'wss:', 'http:', 'https:']),
        'Type an address that starts with wss:// or ws://',
    ),
    ice: test(
        (text) =>
            /^(?:(?:stun|turn)s?:)?(?:\[[\da-f:]+\]|[^:?\s/@[\]]+)(?::\d{1,5})?(?:\?transport=(?:udp|tcp))?$/i.test(
                text,
            ),
        'Type an address such as stun:host:3478',
    ),
    host: test(
        (text) =>
            z.ipv6().safeParse(text).success ||
            (canOpen(text, ['http:', 'https:']) && /[^.]\.[^.]/.test(text)),
        'Type a full name, such as example.com',
    ),
    ip: z
        .string()
        .transform((text) => text.replace(/\/\d{1,3}$|[[\]]|%.*$/g, ''))
        .pipe(
            z.union([z.ipv4(), z.ipv6()], {
                error: 'Type an address, such as 192.168.1.10 or ::1',
            }),
        ),
    cidr: test(
        (text) =>
            /^\d+(\.\d+){3}(\/([12]?\d|3[0-2]))?$/.test(text) &&
            text
                .replace(/\/.*/, '')
                .split('.')
                .every((part) => Number(part) < 256),
        'Type a network, such as 192.168.10.0/24',
    ),
    email: z.email('Type an email address, such as name@example.com'),
    phone: test(
        (text) => /^\+?[\d*#]{2,20}$/.test(text.replace(/[\s().-]/g, '')),
        'Type a phone number, such as +1 555 0100',
    ),
    latitude: between(90, 'latitude'),
    longitude: between(180, 'longitude'),
    zone: test(isZone, 'Type a time zone, such as Europe/Berlin or UTC'),
    date: z.iso.date('Type a date as year-month-day, such as 2026-03-31'),
    month: z
        .string()
        .regex(
            /^\d{4}(-(0[1-9]|1[0-2]))?$/,
            'Type a year and month, such as 2024-03, or only the year',
        ),
    day: test(
        (text) =>
            isDay(text.slice(0, 10)) &&
            /^(?:[T ]([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?)?$/.test(text.slice(10)),
        'Type a date as year-month-day, such as 2026-03-31',
    ),
    pages: test(
        (text) =>
            text
                .split(/[,;]+/)
                .map((part) => part.trim())
                .filter(Boolean)
                .every((part) => /^(?=.*\d)\d*\s*(?:[-–]\s*\d*)?$/.test(part)),
        'Type pages like 1-3, 5',
    ),
    json: test(isJson, 'This isn’t valid JSON yet. Check the quotes and commas'),
    amount,
    percent: amount.pipe(z.number().max(100, 'At most 100%')),
    octal: z.string().regex(/^[0-7]{3,4}$/, 'Type 3 or 4 digits from 0 to 7, such as 644'),
    apiKey: z.string().regex(/^dtk_[A-Za-z0-9_-]{8,}$/, 'A key starts with dtk_'),
    linkPassword: z.string().min(4, 'At least 4 characters').max(200, 'At most 200 characters'),
};

const limit = (value: unknown) => {
    const read = value === undefined || value === '' ? NaN : Number(value);
    return Number.isFinite(read) ? read : undefined;
};

function numberRule(field: SettingField) {
    const least = limit(field.min);
    const most = limit(field.max);
    const text =
        least !== undefined && most !== undefined
            ? `Type a number from ${least.toLocaleString('en')} to ${most.toLocaleString('en')}`
            : least !== undefined
              ? `Type ${least.toLocaleString('en')} or more`
              : most !== undefined
                ? `Type ${most.toLocaleString('en')} or less`
                : 'Type a number';
    return z.coerce
        .number(text)
        .min(least ?? -Infinity, text)
        .max(most ?? Infinity, text);
}

export function fieldRule(field: SettingField): z.ZodType<unknown> {
    if (field.k === 'number') return numberRule(field);
    if (field.k === 'choice' && field.c?.length) return z.enum(field.c as [string, ...string[]]);
    if (field.k === 'color')
        return z.string().regex(/^#[\da-f]{6}$/i, 'Type a color such as #21804f');
    if (field.k === 'switch') return z.coerce.boolean();
    const most = limit(field.max);
    const size = z
        .string()
        .max(most ?? Infinity, `At most ${(most ?? 0).toLocaleString('en')} characters`);
    return field.fmt ? size.pipe(FORMATS[field.fmt]) : size;
}

export function problemIn(field: SettingField, value: unknown): string | undefined {
    const text = String(value ?? '').trim();
    if (!text) return undefined;
    const read = fieldRule(field).safeParse(text);
    return read.success ? undefined : read.error.issues[0]?.message;
}

export const formatProblem = (fmt: FieldFormat, value: string) =>
    problemIn({ key: fmt, l: fmt, k: 'text', fmt }, value);

export function isNeeded(
    field: SettingField,
    pageType: string,
    all: SettingField[] = [],
    values: Record<string, Value> = {},
) {
    if (pageType === 'util-calc') return isBlankField(field);
    return typeof field.req === 'string'
        ? fieldShown({ ...field, when: field.req }, all, values)
        : Boolean(field.req);
}

export const isDone = (field: SettingField, value: unknown) =>
    valueText(value as Value).trim() !== '' && !problemIn(field, value);

const check = (fmt: FieldFormat, good: string[], bad: string[]) => {
    const field = { key: 'x', l: 'X', k: 'text', fmt };
    console.assert(
        good.every((text) => !problemIn(field, text)) &&
            bad.every((text) => problemIn(field, text)),
        `${fmt} accepts and refuses the right text`,
    );
};
check('address', ['example.com/a?b=1', 'localhost:3000', 'ftp://a.b'], ['two words', 'https://']);
check('web', ['https://example.com', 'intranet/page'], ['ftp://a.b', 'mailto:a@b.co']);
check('request', ['curl -X POST https://a.b', 'api.example.com'], ['get me this']);
check('socket', ['wss://a.b/c', 'a.b:8080', 'ws://localhost:1'], ['ftp://a.b', 'a b']);
check('ice', ['stun:a.b:3478', 'a.b', 'turn:a.b?transport=tcp'], ['https://a.b', 'stun:']);
check('host', ['example.com', 'https://example.com/a', '::1', '8.8.8.8'], ['example', 'a b.com']);
check('ip', ['10.0.0.1', '10.0.0.1/8', '::1', '[fe80::1]'], ['10.0.0', '300.1.1.1', 'home']);
check('cidr', ['10.0.0.0/24', '10.0.0.5'], ['10.0.0.0/33', '10.0.0', '1.2.3.400/8']);
check('email', ['a@b.co'], ['a@b', 'a b@c.co']);
check('phone', ['+1 (555) 0100', '*100#'], ['call me', '1']);
check('latitude', ['51.5', '-90'], ['91', 'north']);
check('zone', ['UTC', 'Asia/Dhaka'], ['Mars/Base']);
check('date', ['2026-03-31'], ['2026-02-30', '31/03/2026']);
check('day', ['2026-03-31', '2026-03-31T09:00', '2026-03-31 09:00:10'], ['2026-02-30', '2026-3-1']);
check('pages', ['1-3, 5', '4-', '-2', '1;3'], ['all', '1-2-3', '-']);
check('json', ['{"a":1}'], ['{a:1}']);
check('amount', ['1,200.50', '.5', '3.'], ['abc', '-1', '1e12', '2000000000']);
check('octal', ['644', '0755'], ['888', '7']);
check('apiKey', ['dtk_live_1234abcd'], ['abc']);
check('linkPassword', ['abcd'], ['abc']);
check('percent', ['15%', '100'], ['101', 'ten']);
console.assert(
    problemIn({ key: 'n', l: 'N', k: 'number', min: 1, max: 9 }, '12') ===
        'Type a number from 1 to 9' &&
        Boolean(problemIn({ key: 'n', l: 'N', k: 'number' }, 'abc')) &&
        !problemIn({ key: 'n', l: 'N', k: 'number', min: 1 }, '') &&
        !problemIn({ key: 'n', l: 'N', k: 'number', min: 1 }, '1.5') &&
        Boolean(problemIn({ key: 't', l: 'T', k: 'text', max: 3 }, 'four')),
    'numbers keep their limits, text keeps its length and a blank field is not an error',
);
