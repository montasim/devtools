import type { Get } from '@/lib/csv-table';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

export type DiffLine = { text: string; tone?: 'added' | 'removed' };

export type JsonChange = {
    path: string;
    kind: 'added' | 'removed' | 'changed';
    from?: Json;
    to?: Json;
};

const LEFT: { [key: string]: Json } = {
    id: 'A1',
    total: 120,
    status: 'paid',
    items: ['pen', 'cup'],
};
const RIGHT: { [key: string]: Json } = {
    id: 'A1',
    total: 135,
    status: 'Paid',
    items: ['cup', 'pen'],
    coupon: 'WINTER',
};

const show = (value: Json | undefined) => JSON.stringify(value ?? null);

function same(left: Json, right: Json, order: boolean, fold: boolean): boolean {
    if (typeof left === 'string' && typeof right === 'string')
        return fold ? left.toLowerCase() === right.toLowerCase() : left === right;
    if (Array.isArray(left) && Array.isArray(right)) {
        if (left.length !== right.length) return false;
        if (order)
            return left.every((item, index) => same(item, right[index] ?? null, order, fold));
        const rest = [...right];
        return left.every((item) => {
            const at = rest.findIndex((other) => same(item, other, order, fold));
            if (at < 0) return false;
            rest.splice(at, 1);
            return true;
        });
    }
    return show(left) === show(right);
}

export function jsonDiff(get: Get) {
    const order = get('ignoreOrder') === false;
    const fold = get('ignoreCase') === true;
    const changes: JsonChange[] = [];
    const keys = [...new Set([...Object.keys(LEFT), ...Object.keys(RIGHT)])];
    keys.forEach((key) => {
        const left = LEFT[key];
        const right = RIGHT[key];
        if (left === undefined) changes.push({ path: key, kind: 'added', to: right });
        else if (right === undefined) changes.push({ path: key, kind: 'removed', from: left });
        else if (!same(left, right, order, fold))
            changes.push({ path: key, kind: 'changed', from: left, to: right });
    });
    const changed = new Set(changes.map((change) => change.path));
    const side = (value: { [key: string]: Json }, tone: 'added' | 'removed'): DiffLine[] => {
        const entries = Object.entries(value);
        return [
            { text: '{' },
            ...entries.map(([key, item], index) => ({
                text: `  "${key}": ${show(item).replace(/,/g, ', ')}${index < entries.length - 1 ? ',' : ''}`,
                tone:
                    changed.has(key) && (tone === 'added' || LEFT[key] !== undefined)
                        ? tone
                        : undefined,
            })),
            { text: '}' },
        ];
    };
    const list: DiffLine[] = changes.length
        ? changes.map((change) =>
              change.kind === 'added'
                  ? { text: `+ ${change.path}: ${show(change.to)}`, tone: 'added' }
                  : change.kind === 'removed'
                    ? { text: `− ${change.path}: ${show(change.from)}`, tone: 'removed' }
                    : { text: `~ ${change.path}: ${show(change.from)} → ${show(change.to)}` },
          )
        : [{ text: 'No differences' }];
    return {
        left: side(LEFT, 'removed'),
        right: side(RIGHT, 'added'),
        list,
        changes,
    };
}

console.assert(jsonDiff(() => undefined).changes.length === 3, 'three differences by default');
console.assert(
    jsonDiff((key) => (key === 'ignoreOrder' ? false : undefined)).changes.length === 4,
    'array order counts',
);
console.assert(
    jsonDiff((key) => ({ ignoreOrder: true, ignoreCase: true })[key]).changes.length === 2,
    'order and case ignored',
);
