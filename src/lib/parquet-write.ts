import type { SchemaElement } from 'hyparquet';

export type ParquetCell = {
    text: string;
    from: 'csv' | 'string' | 'number' | 'boolean' | 'nested';
} | null;

export type ColumnTypes = 'detect' | 'as-text';

type Encoded = { type: string; element: SchemaElement; data: unknown[] };

const INTEGER = /^(?:0|-?[1-9]\d{0,18})$/;
const DECIMAL = /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIMESTAMP =
    /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)(Z|[+-]\d{2}:\d{2})?$/;
const INT64_MAX = 2n ** 63n - 1n;
const DAY = 86_400_000;

const isInteger = (text: string) => {
    if (!INTEGER.test(text)) return false;
    const value = BigInt(text);
    return value <= INT64_MAX && value >= -INT64_MAX - 1n;
};

const keepsDigits = (text: string) =>
    text.replace(/[-.]/g, '').replace(/^0+/, '').length <= 15 || String(Number(text)) === text;

function dayMs(text: string) {
    const ms = DATE.test(text) ? Date.parse(`${text}T00:00:00Z`) : NaN;
    return !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(text) ? ms : undefined;
}

function instantMs(text: string) {
    const [, day = '', time = '', zone = 'Z'] = TIMESTAMP.exec(text) ?? [];
    if (dayMs(day) === undefined) return undefined;
    const ms = Date.parse(`${day}T${time}${zone}`);
    return Number.isNaN(ms) ? undefined : ms;
}

const hasZone = (text: string) => Boolean(TIMESTAMP.exec(text)?.[3]);

export function encodeColumn(name: string, cells: ParquetCell[], types: ColumnTypes): Encoded {
    const column = (
        type: string,
        rest: Omit<SchemaElement, 'name'>,
        write: (text: string) => unknown,
    ): Encoded => ({
        type,
        element: { name, repetition_type: 'OPTIONAL', ...rest },
        data: cells.map((cell) => (cell ? write(cell.text) : null)),
    });
    const filled = cells.filter((cell) => cell !== null);
    const every = (
        kind: 'string' | 'number' | 'boolean',
        test: (text: string) => boolean = () => true,
    ) =>
        types === 'detect' &&
        filled.length > 0 &&
        filled.every(({ text, from }) => (from === 'csv' || from === kind) && test(text));
    if (every('boolean', (text) => /^(true|false)$/i.test(text)))
        return column('boolean', { type: 'BOOLEAN' }, (text) => text.toLowerCase() === 'true');
    if (every('number', isInteger)) return column('int64', { type: 'INT64' }, BigInt);
    if (
        every('number', (text) => DECIMAL.test(text) && keepsDigits(text)) ||
        (filled.every((cell) => cell.from === 'number') &&
            every('number', (text) => /[.eE]/.test(text) || keepsDigits(text)))
    )
        return column('double', { type: 'DOUBLE' }, Number);
    if (every('string', (text) => dayMs(text) !== undefined))
        return column(
            'date',
            { type: 'INT32', converted_type: 'DATE', logical_type: { type: 'DATE' } },
            (text) => (dayMs(text) ?? 0) / DAY,
        );
    if (every('string', (text) => instantMs(text) !== undefined)) {
        const zoned = filled.filter(({ text }) => hasZone(text)).length;
        if (zoned === 0 || zoned === filled.length)
            return column(
                zoned ? 'timestamp (UTC)' : 'timestamp',
                {
                    type: 'INT64',
                    ...(zoned ? { converted_type: 'TIMESTAMP_MILLIS' as const } : {}),
                    logical_type: {
                        type: 'TIMESTAMP',
                        isAdjustedToUTC: zoned > 0,
                        unit: 'MILLIS',
                    },
                },
                (text) => BigInt(instantMs(text) ?? 0),
            );
    }
    if (types === 'detect' && filled.some(({ from }) => from === 'nested')) {
        const encoder = new TextEncoder();
        return {
            type: 'json',
            element: {
                name,
                repetition_type: 'OPTIONAL',
                type: 'BYTE_ARRAY',
                logical_type: { type: 'JSON' },
            },
            data: cells.map((cell) =>
                cell
                    ? encoder.encode(cell.from === 'string' ? JSON.stringify(cell.text) : cell.text)
                    : null,
            ),
        };
    }
    return column(
        'string',
        { type: 'BYTE_ARRAY', converted_type: 'UTF8', logical_type: { type: 'STRING' } },
        (text) => text,
    );
}

export async function writeParquet(names: string[], columns: Encoded[]) {
    const { parquetWriteBuffer } = await import('hyparquet-writer');
    return new Uint8Array(
        parquetWriteBuffer({
            schema: [
                { name: 'root', num_children: columns.length },
                ...columns.map(({ element }) => element),
            ],
            columnData: columns.map(({ data }, at) => ({ name: names[at] ?? '', data })),
        }),
    );
}
