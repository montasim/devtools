/**
 * JSON → code types: one pass works out the data's shape (merging the objects in a list, so a key
 * missing from some items becomes optional and a null makes it nullable), then a small printer
 * writes it in each language. TypeScript keeps its own generator (convert.ts), so its output and
 * links stay as they were.
 */
import { inferModel, emitCode, type CodeOptions } from './inferred-code';
import type { Json } from './types';

export const CODE_LANGUAGES = [
    { value: 'go', label: 'Go' },
    { value: 'python', label: 'Python' },
    { value: 'zod', label: 'Zod' },
    { value: 'rust', label: 'Rust' },
    { value: 'csharp', label: 'C#' },
    { value: 'typescript', label: 'TypeScript' },
    { value: 'swift', label: 'Swift' },
    { value: 'kotlin', label: 'Kotlin' },
    { value: 'json-schema', label: 'JSON Schema' },
] as const;
export type CodeLanguage = (typeof CODE_LANGUAGES)[number]['value'];
export const CODE_FILE: Record<CodeLanguage, (root: string) => string> = {
    go: (r) => `${snake(r)}.go`,
    python: (r) => `${snake(r)}.py`,
    zod: (r) => `${r}.ts`,
    rust: (r) => `${snake(r)}.rs`,
    csharp: (r) => `${r}.cs`,
    typescript: (r) => `${r}.ts`,
    swift: (r) => `${r}.swift`,
    kotlin: (r) => `${r}.kt`,
    'json-schema': (r) => `${r}.schema.json`,
};

// ---------- Shape ----------

type Kind = 'string' | 'integer' | 'number' | 'boolean' | 'any' | 'null' | 'none';
interface Field {
    key: string;
    shape: Shape;
    optional: boolean;
}
type Shape = { nullable?: boolean } & (
    | { kind: Kind }
    | { kind: 'array'; of: Shape }
    | { kind: 'object'; hint: string; fields: Field[] }
);
type ObjectShape = Extract<Shape, { kind: 'object' }>;

const isPlain = (v: Json): v is { [k: string]: Json } =>
    typeof v === 'object' && v !== null && !Array.isArray(v);
const singular = (w: string) =>
    w.endsWith('ies')
        ? `${w.slice(0, -3)}y`
        : w.endsWith('s') && w.length > 1
          ? w.slice(0, -1)
          : `${w}Item`;

function infer(v: Json, hint: string): Shape {
    if (v === null) return { kind: 'null' };
    if (Array.isArray(v))
        return {
            kind: 'array',
            of: v.reduce<Shape>((acc, x) => merge(acc, infer(x, singular(hint))), { kind: 'none' }),
        };
    if (isPlain(v))
        return {
            kind: 'object',
            hint,
            fields: Object.entries(v).map(([key, x]) => ({
                key,
                shape: infer(x, key),
                optional: false,
            })),
        };
    if (typeof v === 'number') return { kind: Number.isInteger(v) ? 'integer' : 'number' };
    return { kind: typeof v === 'boolean' ? 'boolean' : 'string' };
}

function merge(a: Shape, b: Shape): Shape {
    if (a.kind === 'none') return b;
    if (b.kind === 'none') return a;
    if (a.kind === 'null') return b.kind === 'null' ? a : { ...b, nullable: true };
    if (b.kind === 'null') return { ...a, nullable: true };
    const nullable = a.nullable || b.nullable || undefined;
    if (a.kind === 'array' && b.kind === 'array')
        return { kind: 'array', of: merge(a.of, b.of), nullable };
    if (a.kind === 'object' && b.kind === 'object') {
        const keys = [...new Set([...a.fields, ...b.fields].map((f) => f.key))];
        const fields = keys.map((key) => {
            const x = a.fields.find((f) => f.key === key);
            const y = b.fields.find((f) => f.key === key);
            if (x && y)
                return { key, shape: merge(x.shape, y.shape), optional: x.optional || y.optional };
            return { ...(x ?? y)!, optional: true };
        });
        return { kind: 'object', hint: a.hint, fields, nullable };
    }
    if (a.kind === b.kind) return { ...a, nullable };
    const nums = ['integer', 'number'];
    if (nums.includes(a.kind) && nums.includes(b.kind)) return { kind: 'number', nullable };
    // Mixed types: whatever the language calls "any value" (which takes null too)
    return { kind: 'any' };
}

/** Each object shape named once (identical shapes share a name), children before their parents. */
function nameStructs(root: Shape) {
    const names = new WeakMap<Shape, string>();
    const structs: { name: string; shape: ObjectShape }[] = [];
    const bySig = new Map<string, string>();
    const used = new Set<string>();
    const sig = (s: Shape): string =>
        (s.nullable ? '?' : '') +
        (s.kind === 'object' ? `o:${visit(s)}` : s.kind === 'array' ? `[${sig(s.of)}]` : s.kind);
    const visit = (s: ObjectShape): string => {
        const key = s.fields
            .map((f) => `${f.key}${f.optional ? '?' : ''}:${sig(f.shape)}`)
            .join(',');
        let name = bySig.get(key);
        if (!name) {
            const base = pascal(s.hint) || 'Item';
            name = base;
            for (let i = 2; used.has(name); i++) name = `${base}${i}`;
            used.add(name);
            bySig.set(key, name);
            structs.push({ name, shape: s });
        }
        names.set(s, name);
        return name;
    };
    if (root.kind === 'object') visit(root);
    else sig(root);
    return { names, structs };
}

// ---------- Names ----------

const words = (s: string) =>
    s
        .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
        .split(/[^A-Za-z0-9]+/)
        .filter(Boolean);
const pascal = (s: string) =>
    words(s)
        .map((w) => w[0].toUpperCase() + w.slice(1))
        .join('');
const snake = (s: string) =>
    words(s)
        .map((w) => w.toLowerCase())
        .join('_');

/** Unique names within one struct: a second `name` becomes `name2`. */
function uniquer() {
    const seen = new Set<string>();
    return (n: string) => {
        let out = n;
        for (let i = 2; seen.has(out); i++) out = `${n}${i}`;
        seen.add(out);
        return out;
    };
}

const PY_KEYWORDS = new Set(
    'False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield'.split(
        ' ',
    ),
);
const RUST_KEYWORDS = new Set(
    'as async await break const continue crate dyn else enum extern false fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait true type unsafe use where while abstract become box do final macro override priv typeof unsized virtual yield try'.split(
        ' ',
    ),
);

// ---------- Printers ----------

interface Printed {
    code: string;
    types: number;
}

export const codeLanguage = (language: CodeLanguage) =>
    language === 'typescript' || language === 'zod'
        ? 'typescript'
        : language === 'json-schema'
          ? 'json'
          : 'text';

export function toCode(
    value: Json,
    language: CodeLanguage,
    rootName = 'Root',
    options: CodeOptions = {},
): Printed {
    if (
        language === 'typescript' ||
        language === 'swift' ||
        language === 'kotlin' ||
        language === 'json-schema' ||
        (language === 'python' && options.pythonStyle === 'pydantic')
    ) {
        const model = inferModel(value, rootName);
        return { code: emitCode(model, language, options), types: model.types.length || 1 };
    }
    const root = pascal(rootName) || 'Root';
    const shape = infer(value, root);
    // A list at the top: its items are the struct, named after the root
    const top: Shape =
        shape.kind === 'array' && shape.of.kind === 'object'
            ? { ...shape, of: { ...shape.of, hint: `${root}Item` } }
            : shape;
    const { names, structs } = nameStructs(top);
    const ref = (s: ObjectShape) => names.get(s) ?? pascal(s.hint);
    const code = PRINTERS[language]({ top, root, structs, ref });
    return { code, types: structs.length };
}

interface Input {
    top: Shape;
    root: string;
    structs: { name: string; shape: ObjectShape }[];
    ref: (s: ObjectShape) => string;
}

const isAny = (s: Shape) => ['any', 'null', 'none'].includes(s.kind);

const PRINTERS: Record<'go' | 'python' | 'zod' | 'rust' | 'csharp', (i: Input) => string> = {
    go({ top, root, structs, ref }) {
        const type = (s: Shape, optional = false): string => {
            const base =
                s.kind === 'array'
                    ? `[]${type(s.of)}`
                    : s.kind === 'object'
                      ? ref(s)
                      : ((
                            {
                                string: 'string',
                                integer: 'int64',
                                number: 'float64',
                                boolean: 'bool',
                            } as Record<string, string>
                        )[s.kind] ?? 'interface{}');
            const pointer = (s.nullable || optional) && !isAny(s) && s.kind !== 'array';
            return pointer ? `*${base}` : base;
        };
        const blocks = structs.map(({ name, shape }) => {
            if (!shape.fields.length) return `type ${name} struct{}`;
            const unique = uniquer();
            const rows = shape.fields.map((f) => {
                let n = pascal(f.key) || 'Field';
                if (/^\d/.test(n)) n = `F${n}`;
                return [
                    unique(n),
                    type(f.shape, f.optional),
                    `\`json:"${f.key.replace(/["\\`]/g, '')}${f.optional ? ',omitempty' : ''}"\``,
                ];
            });
            const w0 = Math.max(...rows.map((r) => r[0].length));
            const w1 = Math.max(...rows.map((r) => r[1].length));
            return `type ${name} struct {\n${rows.map((r) => `\t${r[0].padEnd(w0)} ${r[1].padEnd(w1)} ${r[2]}`).join('\n')}\n}`;
        });
        if (top.kind !== 'object') blocks.push(`type ${root} ${type(top)}`);
        return blocks.join('\n\n');
    },

    python({ top, root, structs, ref }) {
        const used = new Set<string>();
        const type = (s: Shape): string => {
            const base =
                s.kind === 'array'
                    ? `list[${type(s.of)}]`
                    : s.kind === 'object'
                      ? ref(s)
                      : ((
                            {
                                string: 'str',
                                integer: 'int',
                                number: 'float',
                                boolean: 'bool',
                            } as Record<string, string>
                        )[s.kind] ?? 'Any');
            if (base === 'Any') used.add('Any');
            if (s.nullable && base !== 'Any') {
                used.add('Optional');
                return `Optional[${base}]`;
            }
            return base;
        };
        const blocks = structs.map(({ name, shape }) => {
            const unique = uniquer();
            const fields = shape.fields.map((f) => {
                let n = snake(f.key) || 'field';
                if (/^\d/.test(n)) n = `field_${n}`;
                if (PY_KEYWORDS.has(n)) n = `${n}_`;
                n = unique(n);
                let t = type(f.shape);
                if (f.optional && !t.startsWith('Optional[') && t !== 'Any') {
                    used.add('Optional');
                    t = `Optional[${t}]`;
                }
                const line = `    ${n}: ${t}${f.optional ? ' = None' : ''}`;
                return {
                    line: n === f.key ? line : `${line}  # "${f.key}" in the JSON`,
                    optional: f.optional,
                };
            });
            // Fields with a default must come after the ones without
            const body = [...fields.filter((f) => !f.optional), ...fields.filter((f) => f.optional)]
                .map((f) => f.line)
                .join('\n');
            return `@dataclass\nclass ${name}:\n${body || '    pass'}`;
        });
        if (top.kind !== 'object') blocks.push(`${root} = ${type(top)}`);
        const typing = ['Any', 'Optional'].filter((n) => used.has(n));
        const head = [
            ...(structs.length ? ['from dataclasses import dataclass'] : []),
            ...(typing.length ? [`from typing import ${typing.join(', ')}`] : []),
        ];
        return [...(head.length ? [head.join('\n')] : []), ...blocks].join('\n\n\n');
    },

    zod({ top, root, structs, ref }) {
        const type = (s: Shape, optional = false): string => {
            let t =
                s.kind === 'array'
                    ? `z.array(${type(s.of)})`
                    : s.kind === 'object'
                      ? ref(s)
                      : ((
                            {
                                string: 'z.string()',
                                integer: 'z.number().int()',
                                number: 'z.number()',
                                boolean: 'z.boolean()',
                            } as Record<string, string>
                        )[s.kind] ?? 'z.any()');
            if (s.nullable && !isAny(s)) t += '.nullable()';
            if (optional && !isAny(s)) t += '.optional()';
            return t;
        };
        const key = (k: string) => (/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k));
        const blocks = structs.map(({ name, shape }) =>
            shape.fields.length
                ? `export const ${name} = z.object({\n${shape.fields.map((f) => `    ${key(f.key)}: ${type(f.shape, f.optional)},`).join('\n')}\n});`
                : `export const ${name} = z.object({});`,
        );
        if (top.kind !== 'object') blocks.push(`export const ${root} = ${type(top)};`);
        blocks.push(`export type ${root} = z.infer<typeof ${root}>;`);
        return [`import { z } from 'zod';`, ...blocks].join('\n\n');
    },

    rust({ top, root, structs, ref }) {
        const type = (s: Shape, optional = false): string => {
            const base =
                s.kind === 'array'
                    ? `Vec<${type(s.of)}>`
                    : s.kind === 'object'
                      ? ref(s)
                      : ((
                            {
                                string: 'String',
                                integer: 'i64',
                                number: 'f64',
                                boolean: 'bool',
                            } as Record<string, string>
                        )[s.kind] ?? 'serde_json::Value');
            return (s.nullable || optional) && !isAny(s) ? `Option<${base}>` : base;
        };
        const blocks = structs.map(({ name, shape }) => {
            const unique = uniquer();
            const body = shape.fields.map((f) => {
                let n = snake(f.key) || 'field';
                if (/^\d/.test(n)) n = `field_${n}`;
                n = unique(n);
                const ident = ['self', 'Self', 'super', 'crate'].includes(n)
                    ? `${n}_`
                    : RUST_KEYWORDS.has(n)
                      ? `r#${n}`
                      : n;
                const rename =
                    ident.replace(/^r#/, '') === f.key
                        ? ''
                        : `    #[serde(rename = ${JSON.stringify(f.key)})]\n`;
                return `${rename}    pub ${ident}: ${type(f.shape, f.optional)},`;
            });
            return `#[derive(Debug, Clone, Serialize, Deserialize)]\npub struct ${name} {${body.length ? `\n${body.join('\n')}\n` : ''}}`;
        });
        if (top.kind !== 'object') blocks.push(`pub type ${root} = ${type(top)};`);
        return [
            ...(structs.length ? ['use serde::{Deserialize, Serialize};'] : []),
            ...blocks,
        ].join('\n\n');
    },

    csharp({ top, root, structs, ref }) {
        let lists = false;
        const type = (s: Shape, optional = false): string => {
            let base: string;
            if (s.kind === 'array') {
                lists = true;
                base = `List<${type(s.of)}>`;
            } else if (s.kind === 'object') base = ref(s);
            else
                base =
                    (
                        {
                            string: 'string',
                            integer: 'long',
                            number: 'double',
                            boolean: 'bool',
                        } as Record<string, string>
                    )[s.kind] ?? 'object';
            return s.nullable || optional || isAny(s) ? `${base}?` : base;
        };
        const blocks = structs.map(({ name, shape }) => {
            const unique = uniquer();
            const params = shape.fields.map((f) => {
                let n = pascal(f.key) || 'Field';
                if (/^\d/.test(n)) n = `_${n}`;
                // A member can't share its record's name
                if (n === name) n = `${n}Value`;
                n = unique(n);
                return `    [property: JsonPropertyName(${JSON.stringify(f.key)})] ${type(f.shape, f.optional)} ${n}`;
            });
            return params.length
                ? `public record ${name}(\n${params.join(',\n')}\n);`
                : `public record ${name}();`;
        });
        if (top.kind !== 'object')
            blocks.push(
                `// ${root}: the data is a ${type(top).replace(/\?$/, '')}; deserialize it as that type.`,
            );
        const usings = [
            ...(lists && structs.length ? ['using System.Collections.Generic;'] : []),
            ...(structs.length ? ['using System.Text.Json.Serialization;'] : []),
        ];
        return [...(usings.length ? [usings.join('\n')] : []), ...blocks].join('\n\n');
    },
};
