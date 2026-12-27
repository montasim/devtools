import EXAMPLES from '@/data/placeholders.json' with { type: 'json' };
import { formatProblem } from '@/lib/field-rules';
import { valueText, type FieldFormat, type SettingField } from '@/lib/tool-settings';

const FORMATS: Record<FieldFormat, string> = {
    address: 'example.com',
    web: 'example.com',
    request: 'https://api.example.com/users',
    socket: 'wss://example.com/socket',
    ice: 'stun:stun.example.com:3478',
    host: 'example.com',
    ip: '192.168.1.10',
    cidr: '192.168.10.0/24',
    email: 'me@example.com',
    phone: '+1 555 0100',
    latitude: '51.5072',
    longitude: '-0.1276',
    zone: 'Europe/London',
    date: '2026-12-31',
    month: '2026-12',
    day: '2026-12-31',
    pages: '1-3, 5',
    json: '{"name": "Alex"}',
    amount: '25.00',
    percent: '10%',
    octal: '755',
    apiKey: 'dtk_…',
    linkPassword: 'At least 4 characters',
};

const LABELS: Record<string, string> = EXAMPLES;

export const exampleFor = (field: SettingField): string | undefined =>
    field.ph ??
    ((field.k === 'number' && valueText(field.i)) || undefined) ??
    (field.fmt && LABELS[field.l] && !formatProblem(field.fmt, LABELS[field.l])
        ? LABELS[field.l]
        : undefined) ??
    (field.fmt ? FORMATS[field.fmt] : LABELS[field.l]) ??
    (valueText(field.i) || undefined);

export const placeholderFor = (field: SettingField) =>
    exampleFor(field) ?? `Type ${field.l.charAt(0).toLowerCase()}${field.l.slice(1)}`;

console.assert(
    Object.entries(FORMATS).every(
        ([format, example]) =>
            format === 'apiKey' || !formatProblem(format as FieldFormat, example),
    ),
    'every example passes its own rule',
);
