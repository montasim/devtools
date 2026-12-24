type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

function yamlScalar(value: Json): string {
    if (typeof value === 'string')
        return /^[\w .,/@-]*$/.test(value) && value.trim() === value && value !== ''
            ? value
            : JSON.stringify(value);
    return String(value);
}

function yamlLines(value: Json, indent: string): string[] {
    if (Array.isArray(value)) {
        if (value.length === 0) return [`${indent}[]`];
        return value.flatMap((item) => {
            const inner = yamlLines(item, `${indent}  `);
            const isBlock = typeof item === 'object' && item !== null;
            return isBlock
                ? [`${indent}- ${(inner[0] ?? '').trimStart()}`, ...inner.slice(1)]
                : [`${indent}- ${yamlScalar(item)}`];
        });
    }
    if (typeof value === 'object' && value !== null) {
        const entries = Object.entries(value);
        if (entries.length === 0) return [`${indent}{}`];
        return entries.flatMap(([key, item]) =>
            typeof item === 'object' && item !== null && Object.keys(item).length > 0
                ? [`${indent}${key}:`, ...yamlLines(item, `${indent}  `)]
                : [
                      `${indent}${key}: ${typeof item === 'object' ? (Array.isArray(item) ? '[]' : '{}') : yamlScalar(item)}`,
                  ],
        );
    }
    return [`${indent}${yamlScalar(value)}`];
}

export function toYaml(value: Json) {
    return `${yamlLines(value, '').join('\n')}\n`;
}

function firstRows(value: Json): { [key: string]: Json }[] | undefined {
    if (Array.isArray(value)) {
        const rows = value.filter(
            (item): item is { [key: string]: Json } =>
                typeof item === 'object' && item !== null && !Array.isArray(item),
        );
        return rows.length > 0 ? rows : undefined;
    }
    if (typeof value === 'object' && value !== null)
        for (const item of Object.values(value)) {
            const rows = firstRows(item);
            if (rows) return rows;
        }
    return undefined;
}

function csvCell(value: Json | undefined) {
    const text =
        value === undefined || value === null
            ? ''
            : typeof value === 'object'
              ? JSON.stringify(value)
              : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(value: Json) {
    const rows: { [key: string]: Json }[] =
        firstRows(value) ??
        (Array.isArray(value)
            ? value.map((item) => ({ value: item }))
            : typeof value === 'object' && value !== null
              ? [value]
              : [{ value }]);
    const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    return `${[columns.map(csvCell), ...rows.map((row) => columns.map((key) => csvCell(row[key])))]
        .map((line) => line.join(','))
        .join('\n')}\n`;
}

export type { Json };

const SAMPLE: Json = {
    orders: [
        { id: 'A1', total: 120 },
        { id: 'A2', total: 85.5 },
    ],
};
console.assert(toCsv(SAMPLE) === 'id,total\nA1,120\nA2,85.5\n', 'CSV takes the first list of rows');
console.assert(
    toYaml(SAMPLE) === 'orders:\n  - id: A1\n    total: 120\n  - id: A2\n    total: 85.5\n',
    'YAML nests lists of objects',
);
console.assert(toCsv({ a: 'x,"y"' }) === 'a\n"x,""y"""\n', 'CSV quotes commas and quotes');
