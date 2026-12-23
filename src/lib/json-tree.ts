export type JsonNode =
    | { kind: 'object'; entries: [string, JsonNode][] }
    | { kind: 'array'; items: JsonNode[] }
    | { kind: 'string'; value: string }
    | { kind: 'number'; raw: string }
    | { kind: 'literal'; value: boolean | null };

export type JsonValue =
    null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

export class JsonProblem extends Error {
    constructor(
        readonly reason: string,
        readonly line: number,
        readonly column: number,
    ) {
        super(`Line ${line}, column ${column}: ${reason}`);
        this.name = 'JsonProblem';
    }
}

const MAX_DEPTH = 500;
const ESCAPES: Record<string, string> = {
    '"': '"',
    '\\': '\\',
    '/': '/',
    b: '\b',
    f: '\f',
    n: '\n',
    r: '\r',
    t: '\t',
};
const WORDS: Record<string, string> = {
    True: 'JSON writes this as true, in small letters',
    False: 'JSON writes this as false, in small letters',
    None: 'JSON has no None; use null',
    undefined: 'JSON has no undefined; use null or leave the key out',
    NaN: 'JSON has no NaN; use null',
    Infinity: 'JSON has no Infinity; use null',
};

export type JsonRead = { node: JsonNode; repeats: { key: string; line: number }[] };

export function readJson(source: string): JsonRead {
    let at = source.startsWith('\ufeff') ? 1 : 0;
    const repeats: { key: string; line: number }[] = [];
    const lineAt = (index: number) => {
        let line = 1;
        let start = 0;
        for (let next = source.indexOf('\n'); next >= 0 && next < index;) {
            line++;
            start = next + 1;
            next = source.indexOf('\n', start);
        }
        return { line, column: index - start + 1 };
    };
    const fail = (reason: string, index = at): never => {
        const place = lineAt(index);
        throw new JsonProblem(reason, place.line, place.column);
    };
    const space = () => {
        while (at < source.length && ' \n\r\t'.includes(source.charAt(at))) at++;
        if (source.startsWith('//', at) || source.startsWith('/*', at))
            fail('JSON can’t hold comments; remove this one');
    };
    const shown = () => {
        const char = String.fromCodePoint(source.codePointAt(at) ?? 0);
        return `“${char}”`;
    };
    const text = (): string => {
        const start = at;
        at++;
        let out = '';
        for (;;) {
            const from = at;
            while (
                at < source.length &&
                !'"\\'.includes(source.charAt(at)) &&
                source.charCodeAt(at) > 31
            )
                at++;
            out += source.slice(from, at);
            const char = source.charAt(at);
            if (char === '"') {
                at++;
                return out;
            }
            if (char === '\\') {
                const next = source.charAt(at + 1);
                if (next === 'u') {
                    const code = source.slice(at + 2, at + 6);
                    if (!/^[\da-f]{4}$/i.test(code)) fail('\\u needs four hex digits after it');
                    out += String.fromCharCode(parseInt(code, 16));
                    at += 6;
                } else if (ESCAPES[next] !== undefined) {
                    out += ESCAPES[next];
                    at += 2;
                } else fail(next ? `“\\${next}” isn’t a JSON escape` : 'the text ends after “\\”');
            } else if (!char || char === '\n' || char === '\r')
                fail('this text has no closing quote', start);
            else
                fail(
                    char === '\t'
                        ? 'write a tab inside text as \\t'
                        : 'a control character has to be escaped',
                );
        }
    };
    const value = (depth: number): JsonNode => {
        if (depth > MAX_DEPTH) fail(`over ${MAX_DEPTH} levels are nested`);
        space();
        const char = source.charAt(at);
        if (char === '"') return { kind: 'string', value: text() };
        if (char === '{') return object(depth);
        if (char === '[') return array(depth);
        const number = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][-+]?\d+)?/.exec(
            source.slice(at, at + 4000),
        );
        if (number) {
            const start = at;
            at += number[0].length;
            if (/[\w.]/.test(source.charAt(at)))
                fail(
                    /^-?0\d/.test(source.slice(start, start + 3))
                        ? 'a number can’t start with 0; put it in quotes to keep the zero'
                        : 'this isn’t a valid number',
                    start,
                );
            return { kind: 'number', raw: number[0] };
        }
        const word = /^[\p{L}_$][\p{L}\p{N}_$]*/u.exec(source.slice(at, at + 200))?.[0];
        if (word === 'true' || word === 'false') {
            at += word.length;
            return { kind: 'literal', value: word === 'true' };
        }
        if (word === 'null') {
            at += 4;
            return { kind: 'literal', value: null };
        }
        if (word) fail(WORDS[word] ?? `text needs double quotes: "${word}"`);
        if (char === "'" || char === '‘' || char === '“')
            fail('use straight double quotes (") around text');
        if (!char) fail('the JSON ends here, but a value is missing');
        return fail(`a value can’t start with ${shown()}`);
    };
    const object = (depth: number): JsonNode => {
        const open = at++;
        const entries: [string, JsonNode][] = [];
        const seen = new Set<string>();
        space();
        if (source.charAt(at) === '}') {
            at++;
            return { kind: 'object', entries };
        }
        for (;;) {
            space();
            const char = source.charAt(at);
            if (!char) fail('this “{” is never closed', open);
            if (char !== '"')
                fail(
                    char === "'" || char === '“'
                        ? 'use straight double quotes (") around keys'
                        : char === ','
                          ? 'there is one comma too many'
                          : `a key needs double quotes, not ${shown()}`,
                );
            const keyAt = at;
            const key = text();
            if (seen.has(key)) repeats.push({ key, line: lineAt(keyAt).line });
            seen.add(key);
            space();
            if (source.charAt(at) !== ':') fail(`expected “:” after the key "${key}"`);
            at++;
            entries.push([key, value(depth + 1)]);
            space();
            const next = source.charAt(at);
            if (next === '}') {
                at++;
                return { kind: 'object', entries };
            }
            if (!next) fail('this “{” is never closed', open);
            if (next !== ',') fail('expected “,” or “}” after this value');
            const comma = at++;
            space();
            if (source.charAt(at) === '}') fail('trailing comma before “}”; remove it', comma);
        }
    };
    const array = (depth: number): JsonNode => {
        const open = at++;
        const items: JsonNode[] = [];
        space();
        if (source.charAt(at) === ']') {
            at++;
            return { kind: 'array', items };
        }
        for (;;) {
            space();
            if (at >= source.length) fail('this “[” is never closed', open);
            items.push(value(depth + 1));
            space();
            const next = source.charAt(at);
            if (next === ']') {
                at++;
                return { kind: 'array', items };
            }
            if (!next) fail('this “[” is never closed', open);
            if (next !== ',') fail('expected “,” or “]” after this value');
            const comma = at++;
            space();
            if (source.charAt(at) === ']') fail('trailing comma before “]”; remove it', comma);
        }
    };
    const node = value(0);
    space();
    if (at < source.length)
        fail(
            /[[{"]/.test(source.charAt(at))
                ? 'a second value starts here; JSON holds one. Put them in [ ] with commas'
                : `nothing can follow the JSON, but ${shown()} does`,
        );
    return { node, repeats };
}

export function writeJson(node: JsonNode, indent: number | string = 2, level = 0): string {
    if (node.kind === 'string') return JSON.stringify(node.value);
    if (node.kind === 'number') return node.raw;
    if (node.kind === 'literal') return String(node.value);
    const step = typeof indent === 'number' ? ' '.repeat(indent) : indent;
    const parts =
        node.kind === 'array'
            ? node.items.map((item) => writeJson(item, step, level + 1))
            : node.entries.map(
                  ([key, item]) =>
                      `${JSON.stringify(key)}:${step ? ' ' : ''}${writeJson(item, step, level + 1)}`,
              );
    const [open, close] = node.kind === 'array' ? ['[', ']'] : ['{', '}'];
    if (!parts.length) return open + close;
    if (!step) return open + parts.join(',') + close;
    const pad = step.repeat(level + 1);
    return `${open}\n${pad}${parts.join(`,\n${pad}`)}\n${step.repeat(level)}${close}`;
}

export const sortNode = (node: JsonNode): JsonNode =>
    node.kind === 'array'
        ? { kind: 'array', items: node.items.map(sortNode) }
        : node.kind === 'object'
          ? {
                kind: 'object',
                entries: node.entries
                    .map(([key, item]): [string, JsonNode] => [key, sortNode(item)])
                    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
            }
          : node;

export function valueOf(node: JsonNode): JsonValue {
    if (node.kind === 'array') return node.items.map(valueOf);
    if (node.kind === 'number') return Number(node.raw);
    if (node.kind !== 'object') return node.value;
    const out: Record<string, JsonValue> = {};
    for (const [key, item] of node.entries)
        Object.defineProperty(out, key, {
            value: valueOf(item),
            enumerable: true,
            configurable: true,
            writable: true,
        });
    return out;
}

export type JsonShape = { values: number; keys: number; depth: number };

export function shapeOf(node: JsonNode): JsonShape {
    if (node.kind !== 'array' && node.kind !== 'object') return { values: 1, keys: 0, depth: 0 };
    const kids = node.kind === 'array' ? node.items : node.entries.map(([, item]) => item);
    const total = { values: 0, keys: node.kind === 'object' ? kids.length : 0, depth: 0 };
    for (const kid of kids) {
        const inner = shapeOf(kid);
        total.values += inner.values;
        total.keys += inner.keys;
        total.depth = Math.max(total.depth, inner.depth);
    }
    return { ...total, depth: total.depth + 1 };
}

const problem = (source: string) => {
    try {
        readJson(source);
        return '';
    } catch (error) {
        return error instanceof Error ? error.message : '';
    }
};
console.assert(
    writeJson(readJson('{"2":1,"1":12345678901234567890,"a":1.50}').node, 0) ===
        '{"2":1,"1":12345678901234567890,"a":1.50}',
    'key order and exact numbers are kept',
);
console.assert(
    problem('{\n  "a": 1,\n}').startsWith('Line 2, column 9: trailing comma') &&
        problem('{"a":"b').includes('no closing quote') &&
        problem("{'a':1}").includes('double quotes') &&
        problem('[1,,2]').includes('can’t start') &&
        problem('[01]').includes('start with 0'),
    'JSON mistakes name their place',
);
console.assert(readJson('{"a":1,"a":2}').repeats[0]?.key === 'a', 'repeated keys are found');
