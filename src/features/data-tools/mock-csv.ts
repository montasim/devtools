import { writeCsv, type CsvDelimiter } from '@/features/json/engine/csv';
import { FIELDS, generate, random, type FieldId } from '@/features/sample/fake';

const extraTypes = ['integer', 'decimal', 'boolean', 'date', 'word', 'choice', 'constant'] as const;
export const MOCK_COLUMN_TYPES = [...FIELDS.map((field) => field.id), ...extraTypes];
export const MOCK_CSV_DEFAULTS = { count: 25, seed: 1, delimiter: ',' as CsvDelimiter };
const corpus = [
    'atlas',
    'cedar',
    'granite',
    'harbor',
    'lumen',
    'maple',
    'meadow',
    'quartz',
    'river',
    'summit',
];

function parseColumns(schema: string) {
    const lines = schema
        .split(/\r\n?|\n/)
        .map((part) => part.trim())
        .filter(Boolean);
    if (!lines.length || lines.length > 80)
        throw new Error('Enter between 1 and 80 column definitions.');
    const names = new Set<string>();
    return lines.map((line, i) => {
        const [name, type, ...rest] = line.split(':').map((part) => part.trim());
        if (!name || !MOCK_COLUMN_TYPES.includes(type as (typeof MOCK_COLUMN_TYPES)[number]))
            throw new Error(
                !name || !type
                    ? 'Line ' + (i + 1) + ' needs name:type, for example age:integer.'
                    : 'Line ' +
                          (i + 1) +
                          ': "' +
                          type +
                          '" is not a supported type. See Supported column types.',
            );
        if (names.has(name)) throw new Error('Repeated column name: ' + name);
        names.add(name);
        const argument = rest.join(':');
        const choices = argument.split('|').filter(Boolean);
        if (type === 'choice' && !choices.length)
            throw new Error('Enter choices separated by | on line ' + (i + 1) + '.');
        let range: [number, number] = [0, 100];
        if ((type === 'integer' || type === 'decimal') && argument) {
            const parts = argument.split(':').map(Number);
            if (
                parts.length !== 2 ||
                !parts.every((value) => Number.isFinite(value) && Math.abs(value) <= 1e9) ||
                parts[0] > parts[1] ||
                (type === 'integer' && !parts.every(Number.isInteger))
            )
                throw new Error('Use min:max after the number type on line ' + (i + 1) + '.');
            range = [parts[0], parts[1]];
        }
        return { name, type, choices, argument, range };
    });
}

export function mockCsv(schema: string, options: typeof MOCK_CSV_DEFAULTS) {
    if (!Number.isInteger(options.count) || options.count < 1 || options.count > 1000)
        throw new Error('Choose between 1 and 1,000 rows.');
    if (!Number.isSafeInteger(options.seed)) throw new Error('Enter a whole-number seed.');
    const columns = parseColumns(schema);
    const allowed = new Set<string>(FIELDS.map((f) => f.id));
    const fieldIds = [
        ...new Set(
            columns.filter(({ type }) => allowed.has(type)).map(({ type }) => type as FieldId),
        ),
    ];
    const people = fieldIds.length ? generate(fieldIds, options.count, options.seed) : [];
    const rng = random(options.seed ^ 0x478fa13d);
    const rows = Array.from({ length: options.count }, (_, i) =>
        columns.map(({ type, range: [min, max], choices, argument }) => {
            if (allowed.has(type)) return String(people[i][type as FieldId] ?? '');
            switch (type) {
                case 'constant':
                    return argument;
                case 'choice':
                    return choices[Math.floor(rng() * choices.length)];
                case 'integer':
                    return String(min + Math.floor(rng() * (max - min + 1)));
                case 'decimal':
                    return (min + rng() * (max - min)).toFixed(2);
                case 'boolean':
                    return String(rng() >= 0.5);
                case 'date':
                    return new Date(Date.UTC(2026, 0, 1) + Math.floor(rng() * 365) * 86_400_000)
                        .toISOString()
                        .slice(0, 10);
                default:
                    return corpus[Math.floor(rng() * corpus.length)];
            }
        }),
    );
    const headers = columns.map(({ name }) => name);
    return { headers, rows, output: writeCsv(headers, rows, options.delimiter) };
}
