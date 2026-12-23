import { diffRows } from '@/lib/diff-rows';
import { pathOf } from '@/lib/json-path';
import { readJson, valueOf, writeJson, type JsonNode, type JsonValue } from '@/lib/json-tree';
import { lineDiff } from '@/lib/md-diff';

export type JsonIgnore = { order: boolean; fold: boolean };

export type JsonChange = {
    kind: 'added' | 'removed' | 'changed';
    path: string;
    from?: JsonValue;
    to?: JsonValue;
};

type Step = string | number;
type Found = {
    kind: JsonChange['kind'];
    left?: Step[];
    right?: Step[];
    from?: JsonNode;
    to?: JsonNode;
};

const record = (node: JsonNode & { kind: 'object' }) => new Map(node.entries);

const numberKey = (raw: string) =>
    raw.replace(/[^\d]/g, '').length <= 15 ? String(Number(raw) + 0) : raw;

function keyOf(node: JsonNode, ignore: JsonIgnore): string {
    if (node.kind === 'string')
        return JSON.stringify(ignore.fold ? node.value.toLowerCase() : node.value);
    if (node.kind === 'number') return numberKey(node.raw);
    if (node.kind === 'literal') return String(node.value);
    if (node.kind === 'array') {
        const items = node.items.map((item) => keyOf(item, ignore));
        return `[${(ignore.order ? items.sort() : items).join(',')}]`;
    }
    return `{${[...record(node)]
        .map(([key, item]) => `${JSON.stringify(key)}:${keyOf(item, ignore)}`)
        .sort()
        .join(',')}}`;
}

const pointer = (steps: Step[]) =>
    steps.map((step) => `/${String(step).replaceAll('~', '~0').replaceAll('/', '~1')}`).join('');

const nests = (a: JsonNode, b: JsonNode) =>
    a.kind === b.kind && (a.kind === 'object' || a.kind === 'array');

function shared(a: JsonNode, b: JsonNode, ignore: JsonIgnore) {
    if (a.kind !== 'object' || b.kind !== 'object') return nests(a, b) ? 1 : 0;
    const other = record(b);
    return [...record(a)].filter(([key, item]) => {
        const twin = other.get(key);
        return twin && keyOf(twin, ignore) === keyOf(item, ignore);
    }).length;
}

export function compareJson(a: string, b: string, ignore: JsonIgnore) {
    const left = readJson(a).node;
    const right = readJson(b).node;
    const found: Found[] = [];
    const patch: string[] = [];
    const op = (kind: string, at: Step[], value?: JsonNode) =>
        patch.push(
            `{"op":"${kind}","path":${JSON.stringify(pointer(at))}${value ? `,"value":${writeJson(value, 0)}` : ''}}`,
        );
    const added = (item: JsonNode, path: Step[], at: Step[]) => {
        found.push({ kind: 'added', right: path, to: item });
        op('add', at, item);
    };
    const removed = (item: JsonNode, path: Step[], at: Step[]) => {
        found.push({ kind: 'removed', left: path, from: item });
        op('remove', at);
    };
    const walk = (from: JsonNode, to: JsonNode, l: Step[], r: Step[], at: Step[]) => {
        if (keyOf(from, ignore) === keyOf(to, ignore)) return;
        if (from.kind === 'object' && to.kind === 'object') {
            const old = record(from);
            const now = record(to);
            for (const [key, item] of old) {
                const next = now.get(key);
                if (next) walk(item, next, [...l, key], [...r, key], [...at, key]);
                else removed(item, [...l, key], [...at, key]);
            }
            for (const [key, item] of now)
                if (!old.has(key)) added(item, [...r, key], [...at, key]);
            return;
        }
        if (from.kind === 'array' && to.kind === 'array') {
            if (ignore.order) anyOrder(from.items, to.items, l, r, at);
            else inOrder(from.items, to.items, l, r, at);
            return;
        }
        found.push({ kind: 'changed', left: l, right: r, from, to });
        op('replace', at, to);
    };
    const inOrder = (from: JsonNode[], to: JsonNode[], l: Step[], r: Step[], at: Step[]) => {
        const ops = lineDiff(
            from.map((item) => keyOf(item, ignore)),
            to.map((item) => keyOf(item, ignore)),
            (line) => line,
        );
        let x = 0;
        let y = 0;
        for (let i = 0; i < ops.length;) {
            if (ops[i]?.kind === 'same') {
                x++;
                y++;
                i++;
                continue;
            }
            let gone = 0;
            let came = 0;
            for (; i < ops.length && ops[i]?.kind !== 'same'; i++)
                if (ops[i]?.kind === 'removed') gone++;
                else came++;
            for (; gone && came; gone--, came--, x++, y++)
                walk(from[x] as JsonNode, to[y] as JsonNode, [...l, x], [...r, y], [...at, y]);
            for (; gone; gone--, x++) removed(from[x] as JsonNode, [...l, x], [...at, y]);
            for (; came; came--, y++) added(to[y] as JsonNode, [...r, y], [...at, y]);
        }
    };
    const anyOrder = (from: JsonNode[], to: JsonNode[], l: Step[], r: Step[], at: Step[]) => {
        const places = new Map<string, number[]>();
        to.forEach((item, index) => {
            const key = keyOf(item, ignore);
            places.set(key, [...(places.get(key) ?? []), index]);
        });
        const oldLeft: number[] = [];
        from.forEach((item, index) => {
            if (places.get(keyOf(item, ignore))?.shift() === undefined) oldLeft.push(index);
        });
        const newLeft = new Set([...places.values()].flat().sort((p, q) => p - q));
        const gone: number[] = [];
        for (const x of oldLeft) {
            const item = from[x] as JsonNode;
            let best = -1;
            let most = 0;
            for (const y of newLeft) {
                const score = shared(item, to[y] as JsonNode, ignore);
                if (score > most) [best, most] = [y, score];
            }
            if (best < 0) gone.push(x);
            else {
                newLeft.delete(best);
                walk(item, to[best] as JsonNode, [...l, x], [...r, best], [...at, x]);
            }
        }
        for (const x of gone.reverse()) removed(from[x] as JsonNode, [...l, x], [...at, x]);
        for (const y of newLeft) added(to[y] as JsonNode, [...r, y], [...at, '-']);
    };
    walk(left, right, [], [], []);
    return { left, right, found, patch: patch.length ? `[\n  ${patch.join(',\n  ')}\n]` : '[]' };
}

const lineOf = (change: Found) => {
    const path = pathOf(change.right ?? change.left ?? []);
    const from = change.from ? writeJson(change.from, 0) : '';
    const to = change.to ? writeJson(change.to, 0) : '';
    return change.kind === 'added'
        ? `+ ${path}: ${to}`
        : change.kind === 'removed'
          ? `− ${path}: ${from}`
          : `~ ${path}: ${from} → ${to}`;
};

export function jsonDiffReport(a: string, b: string, ignore: JsonIgnore) {
    const { found, patch } = compareJson(a, b, ignore);
    return {
        identical: found.length === 0,
        count: found.length,
        changes: found.map((change): JsonChange => ({
            kind: change.kind,
            path: pathOf(change.right ?? change.left ?? []),
            ...(change.from ? { from: valueOf(change.from) } : {}),
            ...(change.to ? { to: valueOf(change.to) } : {}),
        })),
        diff: found.map(lineOf).join('\n'),
        patch,
    };
}

function lines(root: JsonNode, changed: Set<string>) {
    const out: { text: string; marked: boolean }[] = [];
    const walk = (node: JsonNode, path: Step[], lead: string, tail: string, within: boolean) => {
        const marked = within || changed.has(pointer(path));
        const pad = '  '.repeat(path.length);
        const kids =
            node.kind === 'object'
                ? node.entries.map(([key, item]) => [key, item] as const)
                : node.kind === 'array'
                  ? node.items.map((item, index) => [index, item] as const)
                  : [];
        if (!kids.length) {
            out.push({ text: `${pad}${lead}${writeJson(node, 0)}${tail}`, marked });
            return;
        }
        const [open, close] = node.kind === 'array' ? ['[', ']'] : ['{', '}'];
        out.push({ text: `${pad}${lead}${open}`, marked });
        kids.forEach(([key, item], index) =>
            walk(
                item,
                [...path, key],
                typeof key === 'string' ? `${JSON.stringify(key)}: ` : '',
                index < kids.length - 1 ? ',' : '',
                marked,
            ),
        );
        out.push({ text: `${pad}${close}${tail}`, marked });
    };
    walk(root, [], '', '', false);
    return out;
}

const nameOf = (line: string) => /^\s*"(?:[^"\\]|\\.)*":/.exec(line)?.[0] ?? line.replace(/,$/, '');

export function jsonDiffView(a: string, b: string, ignore: JsonIgnore) {
    const { left, right, found } = compareJson(a, b, ignore);
    const marks = (side: 'left' | 'right') =>
        new Set(found.flatMap((change) => (change[side] ? [pointer(change[side])] : [])));
    const before = lines(left, marks('left'));
    const after = lines(right, marks('right'));
    const text = (side: typeof before) => side.map((line) => line.text);
    const tones = found.map((change) => (change.kind === 'changed' ? undefined : change.kind));
    return {
        count: found.length,
        rows: diffRows(lineDiff(text(before), text(after), nameOf), {
            left: before.map((line) => line.marked),
            right: after.map((line) => line.marked),
        }).map((row) =>
            row.kind === 'same' ||
            before[(row.left?.no ?? 0) - 1]?.marked ||
            after[(row.right?.no ?? 0) - 1]?.marked
                ? row
                : { ...row, kind: 'same' as const },
        ),
        unified: { lines: found.map(lineOf), tones, starts: found.map((_, index) => index) },
    };
}

const report = (a: string, b: string, order = false, fold = false) =>
    jsonDiffReport(a, b, { order, fold });
console.assert(
    report('{"a":1,"b":[1,2,3],"c":{"d/e":"x"}}', '{"c":{"d/e":"X"},"b":[1,3,4],"n":null}').diff ===
        '− $.a: 1\n− $.b[1]: 2\n+ $.b[2]: 4\n~ $.c[\'d/e\']: "x" → "X"\n+ $.n: null',
    'nested changes name their path',
);
console.assert(
    report('[1,2,3]', '[3,2,1]', true).identical &&
        !report('[1,2,3]', '[3,2,1]').identical &&
        report('{"a":"X"}', '{"a":"x"}', false, true).identical &&
        report('{"a":1.0}', '{"a":1}').identical &&
        !report('[12345678901234567890]', '[12345678901234567891]').identical,
    'order, case and number spelling',
);
console.assert(
    report('[{"id":1,"v":2},{"id":2,"v":3}]', '[{"id":2,"v":4},{"id":1,"v":2}]', true).diff ===
        '~ $[0].v: 3 → 4',
    'reordered records pair by what they share',
);
console.assert(
    report('[1,2,3,4]', '[2,9,4,5]').patch ===
        '[\n  {"op":"remove","path":"/0"},\n  {"op":"replace","path":"/1","value":9},\n  {"op":"add","path":"/3","value":5}\n]',
    'patch steps apply in order',
);
