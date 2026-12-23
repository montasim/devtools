import type { JsonNode } from '@/lib/json-tree';

export type JsonRow = {
    id: string;
    path: (string | number)[];
    depth: number;
    label?: string;
    node: JsonNode;
    open?: boolean;
};

export const kidsOf = (node: JsonNode): [string | number, JsonNode][] =>
    node.kind === 'object'
        ? node.entries
        : node.kind === 'array'
          ? node.items.map((item, index) => [index, item])
          : [];

export const textOf = (node: JsonNode) =>
    node.kind === 'string'
        ? JSON.stringify(node.value)
        : node.kind === 'number'
          ? node.raw
          : node.kind === 'literal'
            ? String(node.value)
            : node.kind === 'array'
              ? `[ ${node.items.length} ]`
              : `{ ${node.entries.length} }`;

export function treeRows(root: JsonNode, folded: Set<string>, most: number, query = '') {
    const wanted = query.trim().toLowerCase();
    const rows: JsonRow[] = [];
    let total = 0;
    const visit = (
        node: JsonNode,
        path: JsonRow['path'],
        label: string | undefined,
        depth: number,
        id: string,
    ) => {
        const kids = kidsOf(node);
        const open = kids.length ? !folded.has(id) : undefined;
        const hit =
            !wanted ||
            label?.toLowerCase().includes(wanted) ||
            (!kids.length && textOf(node).toLowerCase().includes(wanted));
        if (hit) {
            total++;
            if (rows.length < most)
                rows.push({ id, path, depth: wanted ? 0 : depth, label, node, open });
        }
        if (open === false && !wanted) return;
        kids.forEach(([key, item], index) =>
            visit(item, [...path, key], String(key), depth + 1, `${id}/${index}`),
        );
    };
    visit(root, [], undefined, 0, '$');
    return { rows, total };
}

export function foldable(root: JsonNode) {
    const ids: string[] = [];
    const visit = (node: JsonNode, id: string) => {
        const kids = kidsOf(node);
        if (!kids.length) return;
        if (id !== '$') ids.push(id);
        kids.forEach(([, item], index) => visit(item, `${id}/${index}`));
    };
    visit(root, '$');
    return ids;
}

const DOC: JsonNode = {
    kind: 'object',
    entries: [
        ['a', { kind: 'array', items: [{ kind: 'number', raw: '1' }] }],
        ['b', { kind: 'string', value: 'x' }],
    ],
};
console.assert(
    treeRows(DOC, new Set(), 9).total === 4 &&
        treeRows(DOC, new Set(foldable(DOC)), 9).total === 3 &&
        treeRows(DOC, new Set(), 9, 'x').rows[0]?.label === 'b',
    'tree rows fold and filter',
);
