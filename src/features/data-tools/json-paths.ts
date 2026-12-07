import type { Json, JsonObject } from '@/features/json/engine/types';

const isObject = (v: Json): v is JsonObject =>
    v !== null && typeof v === 'object' && !Array.isArray(v);
const escapePart = (key: string) => key.replace(/[\\.]/g, '\\$&');

export function flattenJson(value: Json) {
    if (!isObject(value)) throw new Error('Enter a JSON object.');
    const entries: [string, Json][] = [];
    const stack = Object.entries(value)
        .reverse()
        .map(([key, child]) => ({ path: escapePart(key), child }));
    while (stack.length) {
        const { path, child } = stack.pop()!;
        if (isObject(child) && Object.keys(child).length) {
            for (const [key, next] of Object.entries(child).reverse())
                stack.push({ path: path + '.' + escapePart(key), child: next });
        } else entries.push([path, child]);
    }
    return Object.fromEntries(entries);
}

function pathParts(path: string) {
    const parts = [''];
    for (let i = 0; i < path.length; i++) {
        const char = path[i];
        if (char === '.') parts.push('');
        else if (char === '\\' && (path[i + 1] === '.' || path[i + 1] === '\\'))
            parts[parts.length - 1] += path[++i];
        else parts[parts.length - 1] += char;
    }
    return parts;
}

export function unflattenJson(value: Json) {
    if (!isObject(value)) throw new Error('Enter a JSON object with dot-path keys.');
    const output: JsonObject = Object.create(null);
    const namespaces = new WeakSet<JsonObject>([output]);
    for (const [path, leaf] of Object.entries(value)) {
        const parts = pathParts(path);
        if (parts.length > 300) throw new Error('A path can contain up to 300 parts.');
        let node = output;
        for (const piece of parts.slice(0, -1)) {
            if (!Object.hasOwn(node, piece)) {
                const next: JsonObject = Object.create(null);
                namespaces.add(next);
                node[piece] = next;
            }
            const next = node[piece];
            if (!isObject(next) || !namespaces.has(next))
                throw new Error('Path conflicts with another key: ' + path.slice(0, 100));
            node = next;
        }
        const last = parts[parts.length - 1];
        if (Object.hasOwn(node, last))
            throw new Error('Path conflicts with another key: ' + path.slice(0, 100));
        node[last] = leaf;
    }
    return output;
}
