import { listOf, type Get } from '@/lib/csv-table';

export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export type QueryMatch = { value: string; detail: string };

export type QueryRun = {
    result: string[];
    matches: QueryMatch[];
    error?: string;
    note?: string;
};

const show = (value: Json) => JSON.stringify(value);
const kind = (value: Json) =>
    value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value;

export function jsonPath(doc: Json, path: string): QueryRun {
    const source = path.trim();
    if (!source.startsWith('$'))
        return { result: [], matches: [], error: 'Position 1: a path starts with “$”.' };
    let nodes: { path: string; value: Json }[] = [{ path: '$', value: doc }];
    let at = 1;
    const children = (value: Json) =>
        Array.isArray(value)
            ? value.map((item, index) => ({ key: `[${index}]`, value: item }))
            : value && typeof value === 'object'
              ? Object.entries(value).map(([key, item]) => ({ key: `.${key}`, value: item }))
              : [];
    const descend = (value: Json, base: string): { path: string; value: Json }[] =>
        children(value).flatMap((child) => [
            { path: base + child.key, value: child.value },
            ...descend(child.value, base + child.key),
        ]);
    while (at < source.length) {
        const rest = source.slice(at);
        const name = /^\.\.?([A-Za-z_$][\w$]*|\*)/.exec(rest);
        const bracket = /^\[(\*|-?\d+|'[^']*'|"[^"]*"|-?\d*:-?\d*)\]/.exec(rest);
        if (name) {
            const key = name[1] ?? '';
            const deep = rest.startsWith('..');
            const pool = deep
                ? nodes.flatMap((node) => [node, ...descend(node.value, node.path)])
                : nodes;
            nodes = pool.flatMap((node) =>
                key === '*'
                    ? children(node.value).map((child) => ({
                          path: node.path + child.key,
                          value: child.value,
                      }))
                    : node.value &&
                        typeof node.value === 'object' &&
                        !Array.isArray(node.value) &&
                        key in node.value
                      ? [{ path: `${node.path}.${key}`, value: node.value[key] ?? null }]
                      : [],
            );
            at += name[0].length;
        } else if (bracket) {
            const inner = bracket[1] ?? '';
            nodes = nodes.flatMap((node) => {
                const list = children(node.value);
                if (inner === '*')
                    return list.map((child) => ({
                        path: node.path + child.key,
                        value: child.value,
                    }));
                if (/^['"]/.test(inner)) {
                    const key = inner.slice(1, -1);
                    const found = list.find((child) => child.key === `.${key}`);
                    return found ? [{ path: node.path + found.key, value: found.value }] : [];
                }
                if (!Array.isArray(node.value)) return [];
                const size = node.value.length;
                const wrap = (index: number) => (index < 0 ? size + index : index);
                if (inner.includes(':')) {
                    const [from = '', to = ''] = inner.split(':');
                    const start = from ? wrap(Number(from)) : 0;
                    const end = to ? wrap(Number(to)) : size;
                    return list
                        .slice(start, end)
                        .map((child) => ({ path: node.path + child.key, value: child.value }));
                }
                const index = wrap(Number(inner));
                const item = list[index];
                return item ? [{ path: node.path + item.key, value: item.value }] : [];
            });
            at += bracket[0].length;
        } else
            return {
                result: [],
                matches: [],
                error: `Position ${at + 1}: “${source[at]}” can’t start a step. Paths look like $.orders[0].total.`,
            };
    }
    return {
        result: JSON.stringify(
            nodes.map((node) => node.value),
            null,
            2,
        ).split('\n'),
        matches: nodes.map((node) => ({
            value: show(node.value),
            detail: `${node.path} · ${kind(node.value)}`,
        })),
    };
}

function sortDeep(value: Json): Json {
    if (Array.isArray(value)) return value.map(sortDeep);
    if (value && typeof value === 'object')
        return Object.fromEntries(
            Object.keys(value)
                .sort()
                .map((key) => [key, sortDeep(value[key] ?? null)]),
        );
    return value;
}

function access(value: Json, step: string): Json[] {
    const parts = step.match(/\.[A-Za-z_][\w]*|\[\]|\[-?\d+\]|^\.$/g) ?? [];
    if (parts.join('') !== step)
        throw new Error(
            `syntax error, unexpected “${step.replace(parts.join(''), '').trim() || step}”`,
        );
    return parts.reduce<Json[]>(
        (values, part) =>
            values.flatMap((item) => {
                if (part === '.') return [item];
                if (part === '[]') {
                    if (Array.isArray(item)) return item;
                    if (item && typeof item === 'object') return Object.values(item);
                    throw new Error(`Cannot iterate over ${kind(item)}`);
                }
                if (part.startsWith('[')) {
                    if (!Array.isArray(item))
                        throw new Error(`Cannot index ${kind(item)} with a number`);
                    const index = Number(part.slice(1, -1));
                    return [item[index < 0 ? item.length + index : index] ?? null];
                }
                const key = part.slice(1);
                if (item === null) return [null];
                if (typeof item !== 'object' || Array.isArray(item))
                    throw new Error(`Cannot index ${kind(item)} with “${key}”`);
                return [item[key] ?? null];
            }),
        [value],
    );
}

function stage(values: Json[], filter: string): Json[] {
    const step = filter.trim();
    if (step === 'length')
        return values.map((item) =>
            Array.isArray(item) || typeof item === 'string'
                ? item.length
                : item && typeof item === 'object'
                  ? Object.keys(item).length
                  : 0,
        );
    if (step === 'keys')
        return values.map((item) =>
            item && typeof item === 'object' ? Object.keys(item).sort() : [],
        );
    const select = /^select\((.+?)\s*(==|!=|>=|<=|>|<)\s*(.+)\)$/.exec(step);
    if (select) {
        const right: Json = JSON.parse(select[3] ?? 'null') as Json;
        return values.filter((item) => {
            const left = access(item, select[1] ?? '.')[0] ?? null;
            const op = select[2];
            if (op === '==') return show(left) === show(right);
            if (op === '!=') return show(left) !== show(right);
            const a = Number(left);
            const b = Number(right);
            return op === '>' ? a > b : op === '<' ? a < b : op === '>=' ? a >= b : a <= b;
        });
    }
    if (!step.startsWith('.')) throw new Error(`syntax error, unexpected “${step || '|'}”`);
    return values.flatMap((item) => access(item, step));
}

export function jq(doc: Json, filter: string, get: Get): QueryRun {
    const flags = listOf(get('flags')).map((flag) => flag.toLowerCase());
    const known = ['raw', 'compact', 'slurp', 'sort'];
    const unknown = flags.filter((flag) => !known.includes(flag));
    const note = [
        ...flags
            .filter((flag) => known.includes(flag))
            .map(
                (flag) =>
                    `--${flag === 'raw' ? 'raw-output' : flag === 'sort' ? 'sort-keys' : flag}`,
            ),
        ...unknown.map((flag) => `unknown flag “${flag}”`),
    ].join(' · ');
    try {
        if (!filter.trim()) throw new Error('syntax error, the filter is empty');
        let values: Json[] = [flags.includes('slurp') ? [doc] : doc];
        filter.split('|').forEach((part) => {
            values = stage(values, part);
        });
        const format = (value: Json) => {
            const sorted = flags.includes('sort') ? sortDeep(value) : value;
            if (flags.includes('raw') && typeof sorted === 'string') return sorted;
            return JSON.stringify(sorted, null, flags.includes('compact') ? 0 : 2);
        };
        const outputs = values.map(format);
        return {
            result: outputs.flatMap((output) => output.split('\n')),
            matches: outputs.map((output, index) => ({
                value: output.split('\n')[0] ?? '',
                detail: `Output ${index + 1}`,
            })),
            note,
        };
    } catch (error) {
        return {
            result: [],
            matches: [],
            error: error instanceof Error ? error.message : String(error),
            note,
        };
    }
}

const DOC: Json = {
    orders: [
        { total: 120, id: 'A1' },
        { total: 85.5, id: 'A2' },
    ],
};
console.assert(jsonPath(DOC, '$.orders[*].total').matches.length === 2, 'wildcard path');
console.assert(jsonPath(DOC, '$..id').matches[1]?.value === '"A2"', 'recursive path');
console.assert(Boolean(jsonPath(DOC, '$.orders x').error), 'bad path errors');
console.assert(
    jq(DOC, '.orders[] | .total', () => undefined).result.join() === '120,85.5',
    'jq pipe',
);
console.assert(Boolean(jq(DOC, '.orders[] | .total', () => 'slurp').error), 'slurp wraps');
console.assert(
    jq(DOC, '.orders[] | select(.total > 100) | .id', () => 'raw').result[0] === 'A1',
    'select',
);

export function explainPath(path: string) {
    return (path.trim().match(/^\$|\.\.[\w$*]+|\.[\w$*]+|\[[^\]]*\]/g) ?? []).map((step) => {
        if (step === '$') return '$ the document root';
        if (step.startsWith('..')) return `${step} every “${step.slice(2)}” at any depth`;
        if (step === '.*' || step === '[*]') return `${step} every item`;
        if (step.startsWith('.')) return `${step} the ${step.slice(1)} key`;
        if (step.includes(':')) return `${step} a slice of items`;
        return `${step} item ${step.slice(1, -1)}`;
    });
}

export function explainJq(filter: string) {
    return filter
        .split('|')
        .map((part) => part.trim())
        .filter(Boolean)
        .map((part, index) => {
            const text = part.endsWith('[]')
                ? `each item of ${part.slice(0, -2) || 'the input'}, one at a time`
                : part.startsWith('select(')
                  ? 'keep only the values that pass the test'
                  : part === 'length' || part === 'keys'
                    ? `the ${part} of each value`
                    : `take ${part === '.' ? 'the whole value' : part.slice(1)}`;
            return `${index ? '| ' : ''}${part} ${text}`;
        });
}
