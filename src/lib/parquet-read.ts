import type { AsyncBuffer, FileMetaData, SchemaElement, SchemaTree } from 'hyparquet';

import { csvLine } from '@/lib/csv-table';
import type { JsonValue } from '@/lib/json-tree';
import { ToolError } from '@/tools/define';

export type ParquetColumn = { name: string; type: string; bytes: number; codec: string };

export type ParquetInfo = {
    rows: number;
    columns: ParquetColumn[];
    rowGroups: number;
    writtenBy: string;
};

type ParquetRow = JsonValue[];

const isDecimal = (element: SchemaElement) =>
    element.converted_type === 'DECIMAL' || element.logical_type?.type === 'DECIMAL';

const decimalScale = (element: SchemaElement) =>
    element.scale ?? (element.logical_type?.type === 'DECIMAL' ? element.logical_type.scale : 0);

const PHYSICAL: Record<string, string> = {
    BOOLEAN: 'boolean',
    INT32: 'int32',
    INT64: 'int64',
    INT96: 'timestamp',
    FLOAT: 'float',
    DOUBLE: 'double',
    BYTE_ARRAY: 'binary',
    FIXED_LEN_BYTE_ARRAY: 'binary',
};

function leafType(element: SchemaElement) {
    const { logical_type: logical, converted_type: converted } = element;
    if (isDecimal(element)) {
        const precision =
            element.precision ?? (logical?.type === 'DECIMAL' ? logical.precision : '?');
        return `decimal(${precision},${decimalScale(element)})`;
    }
    if (logical?.type === 'TIMESTAMP')
        return logical.isAdjustedToUTC ? 'timestamp (UTC)' : 'timestamp';
    if (logical?.type === 'INTEGER') return `${logical.isSigned ? '' : 'u'}int${logical.bitWidth}`;
    if (converted?.startsWith('TIMESTAMP')) return 'timestamp (UTC)';
    if (converted === 'UTF8') return 'string';
    if (converted && /^U?INT_/.test(converted)) return converted.replace('_', '').toLowerCase();
    const named = (logical?.type ?? converted)?.replace(/_(MILLIS|MICROS)$/, '').toLowerCase();
    return named ?? PHYSICAL[element.type ?? ''] ?? 'unknown';
}

function typeName({ element, children }: SchemaTree): string {
    const first = children[0];
    if (first) {
        const kind = element.logical_type?.type ?? element.converted_type ?? '';
        const only = first.children.length === 1 ? first.children[0] : undefined;
        if (kind === 'LIST') return `list<${typeName(only ?? first)}>`;
        if (kind.startsWith('MAP') && first.children.length === 2)
            return `map<${first.children.map(typeName).join(', ')}>`;
        return `struct<${children.map((child) => child.element.name).join(', ')}>`;
    }
    const name = leafType(element);
    return element.repetition_type === 'REPEATED' ? `list<${name}>` : name;
}

type Digits = 3 | 6 | 9;

const DIGITS: Record<string, Digits> = { MILLIS: 3, MICROS: 6, NANOS: 9 };

function isoInstant(value: bigint | number, digits: Digits) {
    const units = BigInt(value);
    const second = 10n ** BigInt(digits);
    const rest = ((units % second) + second) % second;
    const date = new Date(Number((units - rest) / second) * 1000);
    if (Number.isNaN(date.getTime())) return String(units);
    const fraction = rest ? `.${String(rest).padStart(digits, '0').replace(/0+$/, '')}` : '';
    return date.toISOString().replace(/\.\d+Z$/, `${fraction}Z`);
}

const clock = (value: unknown, digits: Digits) =>
    isoInstant(value as bigint | number, digits).slice(11, -1);

function bytesText(bytes: Uint8Array) {
    try {
        return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
        let binary = '';
        for (const byte of bytes) binary += String.fromCharCode(byte);
        return btoa(binary);
    }
}

const exactNumber = (text: string) =>
    text.replace(/[-.]/g, '').replace(/^0+/, '').length <= 15 || Number.isSafeInteger(Number(text))
        ? Number(text)
        : text;

function decimalValue(value: unknown, scale: number) {
    const units =
        value instanceof Uint8Array
            ? BigInt.asIntN(
                  value.length * 8,
                  value.reduce((sum, byte) => sum * 256n + BigInt(byte), 0n),
              )
            : BigInt(value as number | bigint);
    const digits = String(units < 0n ? -units : units).padStart(scale + 1, '0');
    const at = digits.length - scale;
    return exactNumber(
        `${units < 0n ? '-' : ''}${digits.slice(0, at)}${scale ? `.${digits.slice(at)}` : ''}`,
    );
}

function shortFloat(value: number) {
    for (let digits = 6; digits < 9; digits++) {
        const short = Number(value.toPrecision(digits));
        if (Math.fround(short) === value) return short;
    }
    return value;
}

function columnFormat(element: SchemaElement): ((value: unknown) => JsonValue) | undefined {
    const { logical_type: logical, converted_type: converted } = element;
    if (isDecimal(element)) return (value) => decimalValue(value, decimalScale(element));
    if (logical?.type === 'TIME') return (value) => clock(value, DIGITS[logical.unit] ?? 3);
    if (converted === 'TIME_MILLIS') return (value) => clock(value, 3);
    if (converted === 'TIME_MICROS') return (value) => clock(value, 6);
    if (logical?.type === 'TIMESTAMP' && !logical.isAdjustedToUTC)
        return (value) => String(value).replace(/Z$/, '');
    if (element.type === 'FLOAT') return (value) => shortFloat(value as number);
    return undefined;
}

function plain(value: unknown): JsonValue {
    if (value === null || value === undefined) return null;
    if (typeof value === 'bigint') return exactNumber(String(value));
    if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
    if (value instanceof Uint8Array) return bytesText(value);
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value) || ArrayBuffer.isView(value))
        return Array.from(value as unknown as unknown[], plain);
    if (typeof value === 'object')
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, plain(item)]));
    return value as JsonValue;
}

const given =
    <Value>(read: (value: Value) => unknown) =>
    (value: Value) =>
        value === null || value === undefined ? value : read(value);

const PARSERS = {
    timestampFromMilliseconds: given((value: bigint) => isoInstant(value, 3)),
    timestampFromMicroseconds: given((value: bigint) => isoInstant(value, 6)),
    timestampFromNanoseconds: given((value: bigint) => isoInstant(value, 9)),
    dateFromDays: given((value: number) => isoInstant(value * 86_400_000, 3).slice(0, -10)),
    jsonFromBytes: given(bytesText),
};

export async function openParquet(file: AsyncBuffer) {
    const magic = bytesText(new Uint8Array(await file.slice(0, 4)));
    if (magic === 'PARE')
        throw new ToolError('This Parquet file is encrypted', 'Open a decrypted copy instead.');
    if (magic !== 'PAR1')
        throw new ToolError(
            'This isn’t a Parquet file',
            'Its first bytes should be PAR1. Choose a .parquet file.',
        );
    const { parquetMetadataAsync, parquetReadObjects, parquetSchema } = await import('hyparquet');
    let metadata: FileMetaData;
    try {
        metadata = await parquetMetadataAsync(file);
    } catch {
        throw new ToolError(
            'This Parquet file is damaged or incomplete',
            'The list of columns at its end can’t be read. Download or export it again.',
        );
    }
    const top = parquetSchema(metadata).children;
    const sizes = new Map<string, { bytes: number; codecs: Set<string> }>();
    for (const { columns } of metadata.row_groups)
        for (const { meta_data: chunk } of columns) {
            const name = chunk?.path_in_schema[0];
            if (!chunk || name === undefined) continue;
            const size = sizes.get(name) ?? { bytes: 0, codecs: new Set() };
            size.bytes += Number(chunk.total_compressed_size);
            size.codecs.add(chunk.codec.toLowerCase());
            sizes.set(name, size);
        }
    const info: ParquetInfo = {
        rows: Number(metadata.num_rows),
        columns: top.map((column) => {
            const size = sizes.get(column.element.name);
            return {
                name: column.element.name,
                type: typeName(column),
                bytes: size?.bytes ?? 0,
                codec: [...(size?.codecs ?? [])].join(', '),
            };
        }),
        rowGroups: metadata.row_groups.length,
        writtenBy: metadata.created_by ?? '',
    };
    const leaves = top.filter(({ children }) => !children.length).map(({ element }) => element);
    const formats = new Map(leaves.map((element) => [element.name, columnFormat(element)]));
    const asStored = new Set(leaves.filter(isDecimal));
    const readable: FileMetaData = {
        ...metadata,
        schema: metadata.schema.map((element) =>
            asStored.has(element) ||
            element.converted_type === 'INTERVAL' ||
            element.converted_type === 'BSON'
                ? { ...element, converted_type: undefined, logical_type: undefined }
                : element,
        ),
    };
    const rows = async (start: number, end: number): Promise<ParquetRow[]> => {
        if (start >= info.rows) return [];
        const { compressors } = await import('hyparquet-compressors');
        let found: Record<string, unknown>[];
        try {
            found = await parquetReadObjects({
                file,
                metadata: readable,
                rowStart: start,
                rowEnd: Math.min(end, info.rows),
                compressors,
                parsers: PARSERS as never,
                utf8: false,
                useOffsetIndex: true,
            });
        } catch (error) {
            throw new ToolError(
                'These rows can’t be read',
                `The file is damaged or uses something this reader doesn’t know: ${error instanceof Error ? error.message : 'unknown problem'}.`,
            );
        }
        return found.map((row) =>
            info.columns.map(({ name }) => {
                const value = row[name];
                const format = formats.get(name);
                if (value === null || value === undefined || !format) return plain(value);
                return Array.isArray(value)
                    ? value.map((item) => plain(format(item)))
                    : plain(format(value));
            }),
        );
    };
    return { info, rows };
}

export type OpenParquet = Awaited<ReturnType<typeof openParquet>>;

export const cellText = (value: JsonValue | undefined) =>
    value === null || value === undefined
        ? ''
        : typeof value === 'object'
          ? JSON.stringify(value)
          : String(value);

const EXPORT_ROWS = 50_000;

export async function exportParquet(
    file: OpenParquet,
    format: 'CSV' | 'JSON',
    onProgress: (done: number, total: number) => void,
    step = EXPORT_ROWS,
) {
    const names = file.info.columns.map(({ name }) => name);
    const total = file.info.rows;
    const parts = [format === 'CSV' ? `${csvLine(names, ',')}\n` : '['];
    for (let start = 0; start < total; start += step) {
        const rows = await file.rows(start, start + step);
        parts.push(
            format === 'CSV'
                ? rows.map((row) => `${csvLine(row.map(cellText), ',')}\n`).join('')
                : `${start ? ',' : ''}\n${rows
                      .map((row) =>
                          JSON.stringify(
                              Object.fromEntries(names.map((name, at) => [name, row[at]])),
                          ),
                      )
                      .join(',\n')}`,
        );
        onProgress(Math.min(total, start + step), total);
    }
    if (format === 'JSON') parts.push(total ? '\n]\n' : ']\n');
    return new Blob(parts, { type: format === 'CSV' ? 'text/csv' : 'application/json' });
}
