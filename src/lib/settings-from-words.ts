import { z } from 'zod';

import SETTINGS from '@/data/tool-settings.json' with { type: 'json' };

export type WordValue = string | number | boolean;
export type WordSetting = {
    key: string;
    label: string;
    words: string;
    value: WordValue;
    shown: string;
    score?: number;
};
export type ToolShape = { id: string; options: z.ZodObject };
export type OptionSpec = {
    type?: string;
    enum?: unknown[];
    default?: unknown;
    minimum?: number;
    maximum?: number;
    description?: string;
    items?: { enum?: unknown[] };
};
type Field = { key: string; l: string; c?: string[] };
type Found = { index: number; words: string; negated: boolean; near: boolean; aimed: boolean };

const FIELDS = SETTINGS as Record<string, { f: Field[] }>;

const VALUE_NAMES: Record<string, string[]> = {
    Bengali: ['Bangla'],
    Chinese: ['Mandarin'],
    Indonesian: ['Bahasa Indonesia', 'Bahasa'],
    Norwegian: ['Bokmål', 'Bokmal'],
    Ukrainian: ['Ukranian'],
    upper: ['all\\s+caps', 'capitals'],
    inverse: ['invert\\p{L}*', 'toggle\\p{L}*'],
    list: ['bullet\\p{L}*'],
    empty: ['blank\\s+lines?'],
    duplicates: ['dupes?'],
    numbers: ['line\\s+numbers?'],
    tags: ['html'],
    'trim-lines': ['trim\\p{L}*'],
    spaces: ['extra\\s+spaces?', 'double\\s+spaces?'],
};

const LABEL_NAMES: Record<string, string[]> = {
    to: ['into', 'in'],
};

const SWITCH_WORDS: Record<string, { on?: string[]; off?: string[] }> = {
    descending: {
        on: ['z\\s*(?:to|-|→)\\s*a', '(?:longest|largest|biggest)\\s+first', 'reversed?\\s+order'],
        off: ['ascending', 'a\\s*(?:to|-|→)\\s*z'],
    },
    ignoreCase: {
        on: [
            'case[\\s-]*insensitive\\p{L}*',
            'ignor\\p{L}*\\s+(?:the\\s+)?(?:letter\\s+)?case',
            "(?:don['’]?t|do\\s+not)\\s+care\\s+about\\s+(?:the\\s+)?(?:case|capital\\p{L}*)",
            'regardless\\s+of\\s+(?:the\\s+)?case',
        ],
        off: ['case[\\s-]*sensitive\\p{L}*', 'match\\p{L}*\\s+(?:the\\s+)?case'],
    },
    ignoreSpace: {
        on: ['ignor\\p{L}*\\s+(?:the\\s+)?(?:white\\s*)?spac\\p{L}*'],
    },
    personalData: {
        on: ['pii', 'personal\\s+(?:info\\p{L}*|details)', 'emails?\\s+and\\s+phone\\p{L}*'],
    },
    start: { off: ['without\\s+(?:the\\s+)?["“]?lorem\\s+ipsum'] },
    literal: { on: ['plain\\s+text\\s+match\\p{L}*', 'not\\s+(?:a\\s+)?regex'] },
};

const NUMBER_WORDS: Record<string, string[]> = {
    readingSpeed: ['read\\p{L}*(?:\\s+(?:speed|rate|pace))?'],
    speakingSpeed: ['speak\\p{L}*(?:\\s+(?:speed|rate|pace))?', 'talk\\p{L}*'],
    phraseLength: ['phras\\p{L}*'],
    context: ['context(?:\\s+window)?'],
    expectedOutput: ['output(?:\\s+tokens?)?'],
    'lorem-ipsum.count': ['paragraph\\p{L}*', 'sentence\\p{L}*', 'words?', 'items?', 'bullets?'],
};

const NEGATION =
    /(?<![\p{L}])(?:not|no|never|without|don['’]?t|dont|do\s+not|keep|disable|turn\s+off|skip|leave)\s+(?:(?:the|any|all)\s+)?(?:[\p{L}-]+\s+)?$/iu;
const AIMED = /(?<![\p{L}])(?:to|into|as|in|by|using|with)\s+(?:the\s+)?$/iu;
const NUMBER = '(\\d[\\d,]*(?:\\.\\d+)?)\\s*([km](?![\\p{L}]))?';

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function stem(word: string) {
    if (word.length < 4) return escape(word);
    const cut = word.replace(/(?:ing|ed|es|e|s)$/i, '');
    return `${escape(cut.length >= 5 ? cut : word)}\\p{L}*`;
}

const phrase = (text: string) =>
    text
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .map(stem)
        .join('[\\s&/-]*');

const bounded = (body: string) => `(?<![\\p{L}\\p{N}])(?:${body})(?![\\p{L}\\p{N}])`;

export const humanKey = (key: string) => key.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();

function* findAll(ask: string, body: string) {
    for (const match of ask.matchAll(new RegExp(bounded(body), 'giu')))
        yield { index: match.index, words: match[0], groups: match.slice(1) };
}

function found(ask: string, body: string, labels: string[]): Found[] {
    const label = labels.length ? labels.join('|') : '(?!)';
    const nearBefore = new RegExp(`(?:${label})\\s*(?:=|:|is|as|to)?\\s*$`, 'iu');
    const nearAfter = new RegExp(`^\\s*(?:${label})(?![\\p{L}])`, 'iu');
    return [...findAll(ask, body)].map(({ index, words }) => {
        const before = ask.slice(0, index);
        return {
            index,
            words,
            negated: NEGATION.test(before),
            near: nearBefore.test(before) || nearAfter.test(ask.slice(index + words.length)),
            aimed: AIMED.test(before),
        };
    });
}

export const fieldOf = (toolId: string, key: string) =>
    FIELDS[toolId]?.f.find((each) => each.key === key);

export const labelOf = (toolId: string, key: string) => fieldOf(toolId, key)?.l ?? humanKey(key);

function labelWords(field: Field | undefined, key: string) {
    const label = field?.l ?? humanKey(key);
    return [
        phrase(label),
        phrase(humanKey(key)),
        ...(LABEL_NAMES[label.toLowerCase()] ?? []),
    ].filter(Boolean);
}

export const choiceLabel = (field: Field | undefined, values: unknown[], value: string) =>
    field?.c?.find((choice) => choice.toLowerCase() === value.toLowerCase()) ??
    (field?.c?.length === values.length ? field.c[values.indexOf(value)] : undefined) ??
    value;

function valueBody(value: string, shown: string) {
    return [...new Set([phrase(value), phrase(shown), ...(VALUE_NAMES[value] ?? [])])]
        .filter(Boolean)
        .join('|');
}

function pickChoice(
    ask: string,
    values: string[],
    field: Field | undefined,
    key: string,
    spec: OptionSpec,
    shared: boolean,
): WordSetting | undefined {
    const labels = labelWords(field, key);
    const labelFirst = new RegExp(
        `(?<![\\p{L}])(?:${labels.join('|')})\\s*(?:=|:|is|as)?\\s*$`,
        'iu',
    );
    const hits = values.flatMap((value) => {
        const shown = choiceLabel(field, values, value);
        const tight = shared || value === spec.default || value.length < 3;
        return found(ask, valueBody(value, shown), labels)
            .filter((hit) => !hit.negated)
            .filter((hit) =>
                !tight ? true : shared ? labelFirst.test(ask.slice(0, hit.index)) : hit.near,
            )
            .map((hit) => ({ ...hit, value, shown }));
    });
    const distinct = (list: typeof hits) => [...new Set(list.map((hit) => hit.value))];
    let chosen = distinct(hits);
    if (chosen.length > 1 && distinct(hits.filter((hit) => hit.near)).length)
        chosen = distinct(hits.filter((hit) => hit.near));
    if (chosen.length > 1 && distinct(hits.filter((hit) => hit.aimed)).length === 1)
        chosen = distinct(hits.filter((hit) => hit.aimed));
    const hit = chosen.length === 1 ? hits.find((each) => each.value === chosen[0]) : undefined;
    return hit
        ? {
              key,
              label: field?.l ?? humanKey(key),
              words: hit.words,
              value: hit.value,
              shown: hit.shown,
          }
        : undefined;
}

function pickSwitch(ask: string, field: Field | undefined, key: string): WordSetting | undefined {
    const extra = SWITCH_WORDS[key] ?? {};
    const on = [phrase(field?.l ?? humanKey(key)), ...(extra.on ?? [])].join('|');
    const hits = [
        ...found(ask, on, []).map((hit) => ({ ...hit, value: !hit.negated })),
        ...(extra.off ? found(ask, extra.off.join('|'), []) : []).map((hit) => ({
            ...hit,
            value: hit.negated,
        })),
    ];
    const values = new Set(hits.map((hit) => hit.value));
    const hit = hits[0];
    if (values.size !== 1 || !hit) return undefined;
    const before = ask.slice(0, hit.index).match(NEGATION)?.[0] ?? '';
    return {
        key,
        label: field?.l ?? humanKey(key),
        words: `${before}${hit.words}`.trim(),
        value: hit.value,
        shown: hit.value ? 'On' : 'Off',
    };
}

function readNumber(digits: string, scale: string | undefined) {
    const value = Number(digits.replace(/,/g, ''));
    const unit = scale?.toLowerCase();
    return value * (unit === 'k' ? 1000 : unit === 'm' ? 1e6 : 1);
}

function pickNumber(
    ask: string,
    field: Field | undefined,
    key: string,
    spec: OptionSpec,
    toolId: string,
): WordSetting | undefined {
    const anchors = [
        ...labelWords(field, key),
        ...(NUMBER_WORDS[key] ?? []),
        ...(NUMBER_WORDS[`${toolId}.${key}`] ?? []),
    ].join('|');
    const shapes = [
        `(?:${anchors})\\s*(?:of|to|at|=|:|is|as|about|around)?\\s*${NUMBER}`,
        `${NUMBER}[\\s-]*(?:\\p{L}+[\\s-]+)?(?:${anchors})`,
    ];
    const hits = shapes.flatMap((body) =>
        [...findAll(ask, body)].map(({ words, groups }) => ({
            words,
            value: readNumber(groups[0] ?? '', groups[1]),
        })),
    );
    const numbers = new Set(hits.map((hit) => hit.value));
    const hit = hits[0];
    if (numbers.size !== 1 || !hit || !Number.isFinite(hit.value)) return undefined;
    const whole = spec.type === 'integer' ? Math.round(hit.value) : hit.value;
    const value = Math.min(spec.maximum ?? Infinity, Math.max(spec.minimum ?? -Infinity, whole));
    return { key, label: field?.l ?? humanKey(key), words: hit.words, value, shown: String(value) };
}

function pickSteps(
    ask: string,
    values: string[],
    field: Field | undefined,
    key: string,
    spec: OptionSpec,
): WordSetting | undefined {
    const chosen = new Set(Array.isArray(spec.default) ? spec.default.map(String) : []);
    const words: string[] = [];
    for (const value of values)
        for (const hit of found(ask, valueBody(value, value), [])) {
            if (hit.negated) chosen.delete(value);
            else chosen.add(value);
            words.push(hit.words);
        }
    if (!words.length) return undefined;
    const list = values.filter((value) => chosen.has(value));
    return {
        key,
        label: field?.l ?? humanKey(key),
        words: words.join(', '),
        value: JSON.stringify(list),
        shown: list.map((value) => value.replace(/-/g, ' ')).join(', ') || 'none',
    };
}

const QUOTED = `'([^']+)'|‘([^’]+)’|\`([^\`]+)\`|([^\\s'‘\`,;.!?]+)`;
const REPLACE = new RegExp(
    `(?<![\\p{L}])(?:replace|change|swap)\\s+(?:all\\s+|every\\s+)?(?:${QUOTED})\\s+(?:with|by|to|into|for)\\s+(?:${QUOTED})`,
    'iu',
);
const DELETE = new RegExp(
    `(?<![\\p{L}])(?:delete|remove|drop)\\s+(?:all\\s+|every\\s+)?(?:'([^']+)'|‘([^’]+)’|\`([^\`]+)\`)`,
    'iu',
);

const firstOf = (parts: (string | undefined)[]) => parts.find((part) => part !== undefined) ?? '';

function pickReplace(ask: string, keys: Set<string>) {
    const rows: WordSetting[] = [];
    if (!keys.has('pattern')) return { rows, used: [] as string[] };
    const swap = ask.match(REPLACE);
    if (swap) {
        const from = firstOf(swap.slice(1, 5));
        const to = firstOf(swap.slice(5, 9));
        rows.push({ key: 'pattern', label: 'Pattern', words: swap[0], value: from, shown: from });
        if (keys.has('replace'))
            rows.push({ key: 'replace', label: 'Replace', words: to, value: to, shown: to });
        return { rows, used: [swap[0]] };
    }
    const cut = ask.match(DELETE);
    if (!cut) return { rows, used: [] };
    const from = firstOf(cut.slice(1, 4));
    rows.push({ key: 'pattern', label: 'Pattern', words: cut[0], value: from, shown: from });
    if (keys.has('deleteMatches'))
        rows.push({
            key: 'deleteMatches',
            label: 'Delete matches',
            words: cut[0].split(/\s/)[0] ?? cut[0],
            value: true,
            shown: 'On',
        });
    return { rows, used: [cut[0]] };
}

function pickFlags(ask: string, spec: OptionSpec): WordSetting | undefined {
    const caseWords = pickSwitch(ask, undefined, 'ignoreCase');
    if (!caseWords) return undefined;
    const start = typeof spec.default === 'string' ? spec.default : 'g';
    const value = caseWords.value
        ? [...new Set([...start, 'i'])].join('')
        : start.replace(/i/g, '');
    return { key: 'flags', label: 'Flags', words: caseWords.words, value, shown: value };
}

const specCache = new WeakMap<z.ZodObject, Record<string, OptionSpec>>();

export function specsOf(options: z.ZodObject) {
    const known = specCache.get(options);
    if (known) return known;
    let specs: Record<string, OptionSpec> = {};
    try {
        const schema = z.toJSONSchema(options, { unrepresentable: 'any' }) as {
            properties?: Record<string, OptionSpec>;
        };
        specs = schema.properties ?? {};
    } catch {
        specs = {};
    }
    specCache.set(options, specs);
    return specs;
}

export const enumValues = (spec: OptionSpec) => (spec.enum ?? spec.items?.enum ?? []).map(String);
const isCount = (values: string[]) => values.length > 0 && values.every((v) => /^\d+$/.test(v));

export function sharedEnum(specs: Record<string, OptionSpec>, spec: OptionSpec) {
    const text = JSON.stringify(spec.enum ?? null);
    return (
        text !== 'null' &&
        Object.values(specs).filter((other) => JSON.stringify(other.enum ?? null) === text).length >
            1
    );
}

function pickOne(
    toolId: string,
    ask: string,
    key: string,
    spec: OptionSpec,
    specs: Record<string, OptionSpec>,
) {
    const field = fieldOf(toolId, key);
    const values = enumValues(spec);
    if (spec.type === 'array' && values.length) return pickSteps(ask, values, field, key, spec);
    if (isCount(values)) {
        const row = pickNumber(ask, field, key, { ...spec, type: 'integer' }, toolId);
        const text = String(row?.value ?? '');
        return row && values.includes(text) ? { ...row, value: text, shown: text } : undefined;
    }
    if (values.length) return pickChoice(ask, values, field, key, spec, sharedEnum(specs, spec));
    if (spec.type === 'boolean') return pickSwitch(ask, field, key);
    if (spec.type === 'integer' || spec.type === 'number')
        return pickNumber(ask, field, key, spec, toolId);
    if (key === 'flags' && field?.c) return pickFlags(ask, spec);
    return undefined;
}

export function readSettings(tool: ToolShape, ask: string): WordSetting[] {
    const specs = specsOf(tool.options);
    const swap = pickReplace(ask, new Set(Object.keys(specs)));
    const rest = swap.used.reduce((text, used) => text.replace(used, ' '.repeat(used.length)), ask);
    const taken = new Set(swap.rows.map((row) => row.key));
    const read = Object.entries(specs).flatMap(([key, spec]) => {
        if (taken.has(key)) return [];
        const row = pickOne(tool.id, rest, key, spec, specs);
        return row ? [row] : [];
    });
    return [...swap.rows, ...read];
}

export const valuesOf = (rows: WordSetting[]): Record<string, WordValue> =>
    Object.fromEntries(rows.map((row) => [row.key, row.value]));

export const requestValues = (tool: ToolShape, ask: string) => valuesOf(readSettings(tool, ask));

const languages = z.enum(['Bengali', 'English', 'French', 'German', 'Spanish']);
const translatorShape = {
    id: 'translator',
    options: z.object({
        from: languages.default('English'),
        to: languages.default('Spanish'),
        engine: z.enum(['Browser', 'Downloaded model']).default('Browser'),
    }),
};
const sortShape = {
    id: 'sort-lines',
    options: z.object({
        order: z.enum(['alphabetical', 'natural', 'length']).default('natural'),
        descending: z.boolean().default(false),
    }),
};
const tokenShape = {
    id: 'token-counter',
    options: z.object({
        context: z.number().int().min(1).max(10000000).default(128000),
        expectedOutput: z.number().int().min(0).max(10000000).default(0),
    }),
};
const cleanShape = {
    id: 'text-cleaner',
    options: z.object({
        steps: z
            .array(z.enum(['trim-lines', 'spaces', 'empty', 'duplicates', 'sort']))
            .default(['trim-lines', 'spaces', 'empty']),
    }),
};
const replaceShape = {
    id: 'find-and-replace',
    options: z.object({
        pattern: z.string().default(''),
        flags: z.string().default('g'),
        replace: z.string().default(''),
    }),
};
const phrasesShape = {
    id: 'key-phrase-extractor',
    options: z.object({ count: z.enum(['5', '10', '15']).default('10') }),
};

console.assert(
    JSON.stringify(requestValues(translatorShape, 'translate from english to bangla')) ===
        '{"from":"English","to":"Bengali"}' &&
        JSON.stringify(requestValues(translatorShape, 'Translate this from German into French')) ===
            '{"from":"German","to":"French"}' &&
        readSettings(translatorShape, 'translate from english to bangla')[1]?.words === 'bangla',
    'a language is read after from and to, also by its other name',
);
console.assert(
    JSON.stringify(requestValues(sortShape, 'sort these lines by length, descending')) ===
        '{"order":"length","descending":true}' &&
        JSON.stringify(requestValues(sortShape, 'sort alphabetically, not descending')) ===
            '{"order":"alphabetical","descending":false}' &&
        JSON.stringify(requestValues(sortShape, 'sort these lines')) === '{}',
    'choices and switches come from the words, a negation turns a switch off',
);
console.assert(
    JSON.stringify(
        requestValues(tokenShape, 'count tokens for a 32k context and 500 output tokens'),
    ) === '{"context":32000,"expectedOutput":500}' &&
        JSON.stringify(requestValues(tokenShape, 'context 0')) === '{"context":1}' &&
        JSON.stringify(requestValues(phrasesShape, 'top 5 key phrases')) === '{"count":"5"}' &&
        JSON.stringify(requestValues(phrasesShape, 'top 7 key phrases')) === '{}',
    'numbers next to their words are read, scaled and kept in range',
);
console.assert(
    requestValues(cleanShape, 'clean this, remove duplicates and keep empty lines').steps ===
        '["trim-lines","spaces","duplicates"]',
    'list steps are added by name and dropped by a negation',
);
console.assert(
    JSON.stringify(requestValues(replaceShape, "replace 'cat' with dog, ignore case")) ===
        '{"pattern":"cat","replace":"dog","flags":"gi"}',
    'replace this with that fills the find and replace fields',
);
