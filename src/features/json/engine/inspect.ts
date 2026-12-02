import { type Json, type JsonType, typeOf } from './types';

export interface PathInfo {
    path: string;
    type: JsonType;
    preview: string;
}

export interface InspectReport {
    rootType: JsonType;
    topLevel: number;
    keys: number;
    depth: number;
    counts: Record<JsonType, number>;
    paths: PathInfo[];
    bytes: number;
    minBytes: number;
}

const PATH_LIMIT = 400;
const safeKey = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? `.${k}` : `["${k}"]`);
const byteSize = (s: string) => new TextEncoder().encode(s).length;

/** Types, size, depth and every path — powers the Inspect task. */
export function inspectJson(value: Json, text: string): InspectReport {
    const counts: Record<JsonType, number> = {
        object: 0,
        array: 0,
        string: 0,
        number: 0,
        boolean: 0,
        null: 0,
    };
    const paths: PathInfo[] = [];
    let depth = 0;
    let keys = 0;

    const walk = (v: Json, d: number, path: string) => {
        depth = Math.max(depth, d);
        const t = typeOf(v);
        counts[t]++;
        if (paths.length < PATH_LIMIT) {
            const preview =
                t === 'object'
                    ? `${Object.keys(v as object).length} keys`
                    : t === 'array'
                      ? `${(v as Json[]).length} items`
                      : JSON.stringify(v);
            paths.push({ path, type: t, preview });
        }
        if (t === 'object')
            for (const [k, child] of Object.entries(v as Record<string, Json>)) {
                keys++;
                walk(child, d + 1, path + safeKey(k));
            }
        if (t === 'array') (v as Json[]).forEach((x, i) => walk(x, d + 1, `${path}[${i}]`));
    };
    walk(value, 0, '$');

    const rootType = typeOf(value);
    const topLevel =
        rootType === 'object'
            ? Object.keys(value as object).length
            : rootType === 'array'
              ? (value as Json[]).length
              : 1;
    return {
        rootType,
        topLevel,
        keys,
        depth,
        counts,
        paths,
        bytes: byteSize(text),
        minBytes: byteSize(JSON.stringify(value)),
    };
}

export const formatBytes = (n: number) =>
    n < 1024
        ? `${n} B`
        : n < 1048576
          ? `${(n / 1024).toFixed(1)} KB`
          : `${(n / 1048576).toFixed(2)} MB`;
