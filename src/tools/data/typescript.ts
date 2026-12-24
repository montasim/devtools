import type { JsonValue } from '@/lib/json-tree';

type Shape =
    | { kind: 'plain'; name: string }
    | { kind: 'list'; items: Shape[] }
    | {
          kind: 'object';
          hint: string;
          count: number;
          keys: Map<string, { seen: number; shapes: Shape[] }>;
      };

const RESERVED = new Set(
    'any string number boolean null undefined void never unknown object symbol bigint'.split(' '),
);

export function typeName(name: string) {
    const clean = name
        .replace(/[^\p{L}\p{N}_$]+(.)?/gu, (_, next: string | undefined) =>
            (next ?? '').toUpperCase(),
        )
        .replace(/^./u, (first) => first.toUpperCase());
    if (!clean) return 'Item';
    return /^[\p{L}_$]/u.test(clean) && !RESERVED.has(clean) ? clean : `T${clean}`;
}

const singular = (name: string) =>
    /ies$/i.test(name)
        ? name.replace(/ies$/i, 'y')
        : /(ss|us|is)$/i.test(name)
          ? name
          : /(ch|sh|x|z)es$/i.test(name)
            ? name.slice(0, -2)
            : /s$/i.test(name) && name.length > 1
              ? name.slice(0, -1)
              : name;

function add(shapes: Shape[], value: JsonValue, hint: string): Shape[] {
    if (Array.isArray(value)) {
        let list = shapes.find((shape) => shape.kind === 'list');
        if (!list) shapes.push((list = { kind: 'list', items: [] }));
        for (const item of value) add(list.items, item, singular(hint));
    } else if (value && typeof value === 'object') {
        let object = shapes.find((shape) => shape.kind === 'object');
        if (!object) shapes.push((object = { kind: 'object', hint, count: 0, keys: new Map() }));
        object.count++;
        for (const [key, item] of Object.entries(value)) {
            const held = object.keys.get(key) ?? { seen: 0, shapes: [] };
            held.seen++;
            add(held.shapes, item, key);
            object.keys.set(key, held);
        }
    } else {
        const name = value === null ? 'null' : typeof value;
        if (!shapes.some((shape) => shape.kind === 'plain' && shape.name === name))
            shapes.push({ kind: 'plain', name });
    }
    return shapes;
}

export function typescriptOf(value: JsonValue, rootName: string) {
    const root = typeName(rootName.trim() || 'Root');
    const used = new Set<string>([root]);
    const blocks: string[] = [];
    const queue: { name: string; shape: Extract<Shape, { kind: 'object' }> }[] = [];
    const nameFor = (hint: string) => {
        const base = typeName(hint);
        let name = base;
        for (let next = 2; used.has(name); next++) name = `${base}${next}`;
        used.add(name);
        return name;
    };
    const typeOf = (shapes: Shape[], name?: string): string => {
        const types = shapes.map((shape) => {
            if (shape.kind === 'plain') return shape.name;
            if (shape.kind === 'list') {
                const inner = shape.items.length ? typeOf(shape.items) : 'unknown';
                return inner.includes(' | ') ? `(${inner})[]` : `${inner}[]`;
            }
            const given = name ?? nameFor(shape.hint);
            queue.push({ name: given, shape });
            return given;
        });
        return types.sort((a, b) => Number(a === 'null') - Number(b === 'null')).join(' | ');
    };
    const flush = () => {
        for (let next = queue.shift(); next; next = queue.shift()) {
            const { name, shape } = next;
            const lines = [...shape.keys].map(([key, held]) => {
                const label = /^[\p{L}_$][\p{L}\p{N}_$]*$/u.test(key) ? key : JSON.stringify(key);
                return `  ${label}${held.seen < shape.count ? '?' : ''}: ${typeOf(held.shapes)};`;
            });
            blocks.push(
                lines.length
                    ? `export interface ${name} {\n${lines.join('\n')}\n}`
                    : `export interface ${name} {}`,
            );
        }
    };
    const shapes = add([], value, root);
    const only = shapes[0];
    if (only?.kind === 'object') typeOf(shapes, root);
    else blocks.push(`export type ${root} = ${typeOf(shapes)};`);
    flush();
    return blocks.join('\n\n');
}

console.assert(
    typescriptOf([{ a: 1 }, { b: 'x' }], 'rows') ===
        'export type Rows = Row[];\n\nexport interface Row {\n  a?: number;\n  b?: string;\n}',
    'keys missing from some items are optional',
);
