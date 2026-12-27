import { z } from 'zod';

import SETTINGS from '@/data/tool-settings.json' with { type: 'json' };
import { readNamed, type NamedField } from '@/lib/named-settings';
import { fieldShown, isSecretField, type SettingField } from '@/lib/tool-settings';

export type WordValue = string | number | boolean;
export type WordSetting = {
    key: string;
    label: string;
    words: string;
    value: WordValue;
    shown: string;
    score?: number;
    at?: number;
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
    anyOf?: { enum?: unknown[]; const?: unknown }[];
};
type Field = SettingField;
type Found = { index: number; words: string; negated: boolean; near: boolean; aimed: boolean };

const FIELDS = SETTINGS as Record<string, { f: Field[] }>;

const VALUE_NAMES: Record<string, string[]> = {
    Bengali: ['Bangla'],
    Close: ['strict\\p{L}*', 'tight\\p{L}*', 'near[\\s-]*duplicates?', 'almost\\s+the\\s+same'],
    Loose: ['relaxed', 'broad\\p{L}*', 'fuzzy'],
    'Downloaded model': ['offline', 'm2m100'],
    Browser: ['built[\\s-]*in'],
    Chinese: ['Mandarin'],
    Indonesian: ['Bahasa Indonesia', 'Bahasa'],
    Norwegian: ['Bokmål', 'Bokmal'],
    Ukrainian: ['Ukranian'],
    upper: ['all\\s+caps', 'capitals'],
    inverse: ['invert\\p{L}*', 'toggle\\p{L}*'],
    list: ['bullet\\p{L}*'],
    'not-outlier': [
        '(?:remove|drop|exclude|delete|without|no|hide|skip)\\s+(?:the\\s+|any\\s+|all\\s+)*outliers?',
    ],
    empty: ['blank\\s+lines?'],
    duplicates: ['dupes?'],
    numbers: ['line\\s+numbers?'],
    tags: ['html'],
    'trim-lines': ['trim\\p{L}*'],
    spaces: ['extra\\s+spaces?', 'double\\s+spaces?'],
    '.': ['dots?', 'full\\s+stops?'],
    '-': ['dash\\p{L}*', 'hyphen\\p{L}*'],
    _: ['underscores?'],
    ' ': ['spaces?'],
    'ecdsa-p256': ['ecdsa', 'p-?256'],
    ed25519: ['ed-?25519'],
    JPEG: ['jpg'],
    '\t': ['tabs?'],
    ',': ['commas?'],
    ';': ['semicolons?'],
    '|': ['pipes?'],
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
    fullNames: {
        on: ['names?', 'pii', 'personal\\s+(?:data|info\\p{L}*|details)'],
    },
    phones: { on: ['phones?'] },
    cards: { on: ['(?:credit|debit|bank)?\\s*cards?'] },
    ips: { on: ['ips?'] },
    urls: { on: ['links?', 'web\\s+address\\p{L}*'] },
    ssns: { on: ['ssns?', 'social\\s+security(?:\\s+numbers?)?'] },
    start: { off: ['without\\s+(?:the\\s+)?["“]?lorem\\s+ipsum'] },
    literal: { on: ['plain\\s+text\\s+match\\p{L}*', 'not\\s+(?:a\\s+)?regex'] },
    includeNumber: {
        on: [
            'with\\s+(?:a\\s+|one\\s+)?(?:number|digit)',
            'add\\p{L}*\\s+(?:a\\s+|one\\s+)?(?:number|digit)',
        ],
    },
    noLookAlikes: {
        on: [
            '(?:no|without)\\s+(?:any\\s+)?(?:look[\\s-]*alikes?|similar\\s+characters|ambiguous\\s+characters)',
        ],
    },
};

const NUMBER_WORDS: Record<string, string[]> = {
    readingSpeed: ['read\\p{L}*(?:\\s+(?:speed|rate|pace))?'],
    width: ['wide'],
    height: ['tall', 'high'],
    speakingSpeed: ['speak\\p{L}*(?:\\s+(?:speed|rate|pace))?', 'talk\\p{L}*'],
    phraseLength: ['phras\\p{L}*'],
    context: ['context(?:\\s+window)?'],
    expectedOutput: ['output(?:\\s+tokens?)?'],
    'lorem-ipsum.count': ['paragraph\\p{L}*', 'sentence\\p{L}*', 'words?', 'items?', 'bullets?'],
    'rsa-key-generator.size': ['bits?', 'rsa(?:\\s+keys?)?'],
};

const ONE_OF: Record<string, string> = {
    'password-generator.count': 'password',
    'passphrase-generator.count': 'pass\\s*phrase',
    'uuid-generator.count': '(?:uuid|guid|id)',
};

const WORDS_AFTER: Record<string, string[]> = {
    'password-generator.length': ['char\\p{L}*', 'digits?', 'letters?', 'long'],
    'password-generator.count': ['passwords?'],
    'passphrase-generator.words': ['words?'],
    'passphrase-generator.count': ['passphrases?', 'pass\\s+phrases?'],
    'uuid-generator.count': ['uuids?', 'guids?', 'ids?'],
    'pin-generator.size': ['digits?', 'long'],
    'random-string-generator.size': ['char\\p{L}*', 'letters?', 'long'],
    'random-hex-generator.size': ['bytes?'],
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
        .join('[\\s&/_"“”‘’-]*');

const bareLabel = (label: string) => label.replace(/\s*\([^)]*\)\s*$/, '');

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
        phrase(bareLabel(label)),
        phrase(humanKey(key)),
        ...(LABEL_NAMES[label.toLowerCase()] ?? []),
    ].filter(Boolean);
}

export const choiceLabel = (field: Field | undefined, values: unknown[], value: string) =>
    field?.c?.find((choice) => choice.toLowerCase() === value.toLowerCase()) ??
    (field?.c?.length === values.length ? field.c[values.indexOf(value)] : undefined) ??
    value;

function valueBody(value: string, shown: string) {
    const symbol =
        /[\p{L}\p{N}]/u.test(value) || !value.trim()
            ? ''
            : value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return [...new Set([phrase(value), phrase(shown), symbol, ...(VALUE_NAMES[value] ?? [])])]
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
        const symbol = !/[\p{L}\p{N}]/u.test(value);
        const tight =
            shared ||
            value === spec.default ||
            (value.length < 3 && !symbol && !/^\p{L}\d+$/u.test(value));
        return found(ask, valueBody(value, shown), labels)
            .filter((hit) => !hit.negated)
            .filter((hit) => !symbol || hit.near || hit.aimed)
            .filter((hit) =>
                !tight ? true : shared ? labelFirst.test(ask.slice(0, hit.index)) : hit.near,
            )
            .map((hit) => ({ ...hit, value, shown }));
    });
    const inLabel = labels.flatMap((label) =>
        [...findAll(ask, label)].map((each) => [each.index, each.index + each.words.length]),
    );
    const kept = hits.filter(
        (hit) =>
            !inLabel.some(([from = 0, to = 0]) => hit.index >= from && hit.index < to) &&
            !hits.some(
                (other) =>
                    other.value !== hit.value &&
                    other.words.length > hit.words.length &&
                    other.index <= hit.index &&
                    other.index + other.words.length >= hit.index + hit.words.length,
            ),
    );
    hits.splice(0, hits.length, ...kept);
    const distinct = (list: typeof hits) => [...new Set(list.map((hit) => hit.value))];
    let chosen = distinct(hits);
    if (chosen.length > 1 && distinct(hits.filter((hit) => hit.near)).length)
        chosen = distinct(hits.filter((hit) => hit.near));
    const exact = hits.filter((hit) => hit.words.toLowerCase() === hit.value.toLowerCase());
    if (chosen.length > 1 && distinct(exact).length === 1) chosen = distinct(exact);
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
    const on = [phrase(bareLabel(field?.l ?? humanKey(key))), ...(extra.on ?? [])].join('|');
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
    const unit =
        field?.u && /^\p{L}{2,}$/u.test(field.u) ? [`${escape(field.u.replace(/s$/, ''))}s?`] : [];
    const after = [anchors, ...unit, ...(WORDS_AFTER[`${toolId}.${key}`] ?? [])]
        .filter(Boolean)
        .join('|');
    const shapes = [
        ...(anchors ? [`(?:${anchors})\\s*(?:of|to|at|=|:|is|as|about|around)?\\s*${NUMBER}`] : []),
        `${NUMBER}[\\s-]*(?:[\\p{L}\\p{N}]+[\\s-]+)?(?:${after})`,
    ];
    const hits = shapes.flatMap((body) =>
        [...findAll(ask, body)].map(({ index, words, groups }) => ({
            words,
            at: index + words.indexOf(groups[0] ?? ''),
            value: readNumber(groups[0] ?? '', groups[1]),
        })),
    );
    const single = ONE_OF[`${toolId}.${key}`];
    const ones = single
        ? [
              ...findAll(
                  ask,
                  `(?:a|an|one|single)\\s+(?:[\\p{L}\\p{N}-]+\\s+){0,3}?${single}(?!s)`,
              ),
          ].map(({ index, words }) => ({ words, at: index, value: 1 }))
        : [];
    const inOne = (at: number) => ones.some((one) => at > one.at && at < one.at + one.words.length);
    const counted = hits.filter((each) => !inOne(each.at));
    const chosenHits = counted.length ? counted : ones;
    const numbers = new Set(chosenHits.map((each) => each.value));
    const hit = chosenHits[0];
    if (numbers.size !== 1 || !hit || !Number.isFinite(hit.value)) return undefined;
    const whole = spec.type === 'integer' ? Math.round(hit.value) : hit.value;
    const value = Math.min(spec.maximum ?? Infinity, Math.max(spec.minimum ?? -Infinity, whole));
    return {
        key,
        label: field?.l ?? humanKey(key),
        words: hit.words,
        value,
        shown: String(value),
        at: hit.at,
    };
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

export const COLORS: Record<string, string> = {
    white: '#ffffff',
    black: '#000000',
    red: '#ff0000',
    green: '#00aa44',
    blue: '#0055ff',
    yellow: '#ffdd00',
    orange: '#ff8800',
    pink: '#ff66aa',
    purple: '#8833cc',
    gray: '#808080',
    grey: '#808080',
};
const COLOR = `(#[0-9a-f]{6}|${Object.keys(COLORS).join('|')})`;

const PAGES =
    /\bpages?\s+(\d+(?:\s*(?:-|–|to|,|and|&)\s*\d+)*)|\b(?:the\s+)?first\s+(?:(\d+)\s+)?pages?\b/i;

function pagesIn(ask: string) {
    const hit = ask.match(PAGES);
    if (!hit) return undefined;
    const listed = hit[1]
        ?.replace(/\s*(?:-|–|to)\s*/gi, '-')
        .replace(/\s*(?:,|and|&)\s*(?:and\s*)?/gi, ', ');
    return { words: hit[0], pages: listed ?? (hit[2] ? `1-${hit[2]}` : '1') };
}

console.assert(
    pagesIn('delete pages 1 to 3 and 5')?.pages === '1-3, 5' &&
        pagesIn('keep the first 2 pages')?.pages === '1-2' &&
        pagesIn('add page numbers') === undefined,
    'the pages a message names are read',
);

function pickPicture(tool: ToolShape, ask: string, specs: Record<string, OptionSpec>) {
    const design = Boolean(specs.primary ?? specs.foreground ?? specs.frequency);
    if (!('input' in tool) || (tool.input !== 'files' && !design)) return [];
    const rows: WordSetting[] = [];
    const add = (key: string, words: string, value: WordValue) => {
        if (!specs[key] || rows.some((row) => row.key === key)) return;
        const shown = typeof value === 'boolean' ? (value ? 'On' : 'Off') : String(value);
        rows.push({ key, label: labelOf(tool.id, key), words: words.trim(), value, shown });
    };
    const method = (words: string, inUnit: string, inResize: string) => {
        add('unit', words, inUnit);
        add('resize', words, inResize);
    };
    const quoted = ask.match(/"([^"]+)"|“([^”]+)”|‘([^’]+)’|(?<!\p{L})'([^']+)'/u);
    if (quoted) {
        add('text', quoted[0], firstOf(quoted.slice(1)));
        add('label', quoted[0], firstOf(quoted.slice(1)));
    }
    const pages = pagesIn(ask);
    if (
        pages &&
        !(/^(?:delete-pages|remove-pages-by-range)$/.test(tool.id) && /\bkeep\b/i.test(ask))
    )
        add('range', pages.words, pages.pages);
    const saying = quoted ? undefined : ask.match(/\b(?:says?|saying|reads?|reading)\s+(.+)$/i);
    if (saying) add('text', saying[0], saying[1] ?? '');
    const sign =
        ask.match(/()(\p{Extended_Pictographic}(?:\u200d\p{Extended_Pictographic}|\ufe0f)*)/u) ??
        ask.match(/(?<!\p{L})(letters?|initials)\s+([\p{L}\p{N}]{1,3})(?!\p{L})/iu);
    if (sign) add('label', sign[0], sign[2] ?? '');
    const said = quoted ? ask.replace(quoted[0], ' ') : ask;
    const both = said.match(/(\d{1,5})\s*(?:px)?\s*(?:x|×|by)\s*(\d{1,5})(?:\s*px)?/i);
    const one = said.match(
        /(\d{2,5})\s*(?:px|pixels?)(?:\s+(wide|width|tall|high|height))?|(width|height)\s+(?:of\s+)?(\d{2,5})/i,
    );
    const percent = said.match(
        /(?<!quality\s*(?:of|at|to|=|:)?\s*)(\d{1,3})\s*(?:%|percent)(?!\s*quality)/i,
    );
    if (both) {
        add('columns', both[0], Number(both[1]));
        add('rows', both[0], Number(both[2]));
        method(both[0], 'Pixels', 'Exact size');
        add('width', both[0], Number(both[1]));
        add('height', both[0], Number(both[2]));
    } else if (one) {
        const size = Number(one[1] ?? one[4]);
        const side = (one[2] ?? one[3] ?? '').toLowerCase();
        const tall = /^(?:tall|h)/.test(side);
        method(one[0], 'Pixels', side ? 'Exact size' : 'Longest side');
        if (!side) add('longest', one[0], size);
        if (!design || !tall) add('width', one[0], tall ? 0 : size);
        if (!design || tall) add('height', one[0], tall ? size : 0);
    } else if (percent && (specs.unit || specs.resize)) {
        method(percent[0], 'Percent', 'Percent');
        add('percent', percent[0], Number(percent[1]));
    }
    const shape = said.match(/(\d{1,2})\s*:\s*(\d{1,2})/);
    const ratio = shape ? `${shape[1]}:${shape[2]}` : '';
    if (shape && enumValues(specs.ratio ?? {}).includes(ratio)) add('ratio', shape[0], ratio);
    const square = said.match(/\bsquare\b/i);
    if (square) add('ratio', square[0], '1:1');
    const face = said.match(/\bfaces?\b/i);
    if (face && !NEGATION.test(said.slice(0, face.index))) add('faces', face[0], true);
    const degrees = said.match(/(-?\d{1,3})\s*(?:°|deg(?:rees?)?)/i);
    const left = /\b(?:left|anti-?clockwise|counter-?clockwise)\b/i.test(said);
    const over = said.match(/\bupside[\s-]*down\b/i);
    if (degrees) {
        const turned = (((Number(degrees[1]) * (left ? -1 : 1)) % 360) + 540) % 360;
        add('angle', degrees[0], turned - 180 === -180 ? 180 : turned - 180);
    } else if (over) add('angle', over[0], 180);
    else if (left) add('angle', 'left', -90);
    if (over || degrees || left) {
        const about = Math.abs(Number(degrees?.[1] ?? 0));
        const turn =
            over || about === 180
                ? 'Upside down'
                : left !== (about === 270)
                  ? '90° left'
                  : '90° right';
        add('turn', over?.[0] ?? degrees?.[0] ?? 'left', turn);
    }
    const flip = said.match(/\b(?:flip|mirror)\w*\b.*?\b(vertical|horizontal)\w*/i);
    if (flip) {
        const vertical = flip[1]?.toLowerCase() === 'vertical';
        add('flipX', flip[0], !vertical);
        add('flipY', flip[0], vertical);
    }
    const behind = said.match(
        new RegExp(
            `\\b(?:on|onto|with|to|in)\\s+(?:an?\\s+|the\\s+)?${COLOR}\\s+background|background\\s+(?:to\\s+|is\\s+)?${COLOR}`,
            'i',
        ),
    );
    const ink = said.match(new RegExp(`(?<![\\p{L}])${COLOR}(?![\\p{L}])`, 'iu'));
    const hex = (name = '') => COLORS[name.toLowerCase()] ?? name.toLowerCase();
    if (behind) {
        const words = `${hex(behind[1] ?? behind[2])}`;
        if (tool.id !== 'remove-white-background') {
            add('replace', behind[0], true);
            add('transparent', behind[0], false);
            add('background', behind[0], words);
        }
    } else if (ink && specs.text) add('color', ink[0], hex(ink[1]));
    if (design) {
        const named = (behind ? said.replace(behind[0], ' ') : said).matchAll(
            new RegExp(`(?<![\\p{L}])${COLOR}(?![\\p{L}])`, 'giu'),
        );
        const keys = ['foreground', 'primary', 'secondary', 'middle', 'fourth'].filter(
            (key) => specs[key],
        );
        [...named].forEach((match, index) => {
            const key = keys[index];
            if (key) add(key, match[0], hex(match[1]));
        });
    }
    return rows;
}

const CLOCK =
    '((?:\\d+:)?\\d+:\\d{1,2}(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)\\s*(s|secs?|seconds?|m|mins?|minutes?)?';
const SPAN = new RegExp(
    bounded(`(?:from\\s+|between\\s+)?${CLOCK}\\s*(?:to|-|–|until|and)\\s*${CLOCK}`),
    'iu',
);
const OPENING = new RegExp(bounded(`first\\s+${CLOCK}`), 'iu');

function secondsOf(clock: string, unit = '') {
    const seconds = clock.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
    return unit.toLowerCase().startsWith('m') && !clock.includes(':') ? seconds * 60 : seconds;
}

function pickSpan(ask: string, specs: Record<string, OptionSpec>): WordSetting[] {
    if (![specs.start?.type, specs.end?.type].every((type) => type === 'number')) return [];
    const span = SPAN.exec(ask);
    const opening = span ? null : OPENING.exec(ask);
    const [words, from = '0', fromUnit, to = '0', toUnit] =
        span ?? (opening ? [opening[0], '0', '', opening[1], opening[2]] : []);
    if (!words) return [];
    const start = secondsOf(from, fromUnit ?? toUnit);
    const end = secondsOf(to, toUnit);
    if (end <= start) return [];
    return [
        { key: 'start', label: 'Start', words, value: start, shown: String(start) },
        { key: 'end', label: 'End', words, value: end, shown: String(end) },
    ];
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

export const enumValues = (spec: OptionSpec) => [
    ...new Set(
        (
            spec.enum ??
            spec.items?.enum ??
            spec.anyOf?.flatMap((part) => part.enum ?? ('const' in part ? [part.const] : [])) ??
            []
        ).map(String),
    ),
];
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

const AMOUNT = '(-?\\d[\\d,]*(?:\\.\\d+)?)';
const PERCENT = '\\s*(?:%|per\\s?cent(?:age)?)';
const PERCENT_ASKS: [string, RegExp][] = [
    ['Percent of', new RegExp(`${AMOUNT}${PERCENT}\\s+of\\s+${AMOUNT}`, 'i')],
    [
        'What percent',
        new RegExp(`${AMOUNT}\\s+(?:is|as)\\s+(?:what|a)${PERCENT}\\s+of\\s+${AMOUNT}`, 'i'),
    ],
    [
        'What percent',
        new RegExp(
            `what${PERCENT}\\s+(?:is|of)\\s+${AMOUNT}\\s+(?:of|is|out of)\\s+${AMOUNT}`,
            'i',
        ),
    ],
    ['Percent change', new RegExp(`change\\s+from\\s+${AMOUNT}\\s+to\\s+${AMOUNT}`, 'i')],
];

function pickPercent(id: string, ask: string): WordSetting[] {
    if (id !== 'percentage-calculator') return [];
    for (const [mode, pattern] of PERCENT_ASKS) {
        const hit = ask.match(pattern);
        if (!hit) continue;
        const [first, second] = [hit[1], hit[2]].map((text) => Number(text?.replaceAll(',', '')));
        const flipped = /^what\s*(?:%|per\s?cent(?:age)?)\s+of/i.test(hit[0]);
        const values = { mode, a: flipped ? second : first, b: flipped ? first : second };
        return Object.entries(values).map(([key, value]) => ({
            key,
            label: labelOf(id, key),
            words: hit[0],
            value: value ?? 0,
            shown: String(value),
        }));
    }
    return [];
}

const blanked = (ask: string, used: string[]) =>
    used.reduce((text, part) => text.replace(part, ' '.repeat(part.length)), ask);

const UNREADABLE = new Set(['canvas', 'file', 'button', 'list', 'stops', 'range', 'password']);
const SIZED = new Set([
    'width',
    'height',
    'longest',
    'percent',
    'columns',
    'rows',
    'background',
    'flipX',
    'flipY',
]);

function namedField(field: SettingField, spec: OptionSpec | undefined): NamedField | undefined {
    const values = enumValues(spec ?? {});
    const choices = values.length ? values : (field.c ?? []);
    const type = spec?.type;
    if (UNREADABLE.has(field.k) || type === 'array' || type === 'object') return undefined;
    const kind =
        type === 'boolean' || (field.k === 'switch' && !values.length)
            ? 'switch'
            : choices.length && field.k !== 'text'
              ? 'choice'
              : type === 'number' || type === 'integer' || field.k === 'number'
                ? 'number'
                : field.k === 'color'
                  ? 'color'
                  : field.fmt === 'pages'
                    ? 'pages'
                    : 'text';
    if (['text', 'pages'].includes(kind) && isSecretField(field)) return undefined;
    return {
        key: field.key,
        label: field.l,
        names: [field.l, bareLabel(field.l)],
        kind,
        unit: field.u,
        whole: type === 'integer',
        least: spec?.minimum ?? field.min,
        most: spec?.maximum ?? (typeof field.max === 'number' ? field.max : undefined),
        values: choices.map((value) => ({
            value,
            names: [value, bareLabel(value), choiceLabel(field, choices, value)],
            pattern: VALUE_NAMES[value]?.join('|'),
        })),
    };
}

function modeFor(row: WordSetting, rows: WordSetting[], fields: SettingField[]): WordSetting[] {
    const field = fields.find((each) => each.key === row.key);
    const values = valuesOf(rows);
    if (!field?.when || fieldShown(field, fields, values)) return [];
    const [, label = '', wanted = ''] =
        /^(.+?) (?:=|is) ([^(>]+?)\s*(?:\(.*\))?$/.exec(field.when) ?? [];
    const mode = fields.find((each) => each.l.toLowerCase() === label.toLowerCase());
    if (!mode || mode.key in values || /format/i.test(mode.l) || /^(?:not |set$)/.test(wanted))
        return [];
    const first = (wanted.split(/,| or /)[0] ?? '').trim().toLowerCase();
    const value =
        mode.k === 'switch'
            ? first === 'on'
            : mode.c?.find((choice) => choice.toLowerCase().startsWith(first));
    if (value === undefined) return [];
    const shown = typeof value === 'boolean' ? (value ? 'On' : 'Off') : value;
    return [{ key: mode.key, label: mode.l, words: row.words, value, shown }];
}

export function namedSettings(
    tool: { id: string; options?: z.ZodObject; input?: string },
    ask: string,
    listed = true,
) {
    const specs = tool.options ? specsOf(tool.options) : undefined;
    const swap = pickReplace(ask, new Set(Object.keys(specs ?? {})));
    const asked = blanked(ask, swap.used);
    const panel = (FIELDS[tool.id]?.f ?? []).filter(
        (field) => !(tool.input === 'text' && ['text', 'input'].includes(field.key)),
    );
    const own = Object.keys(specs ?? {})
        .filter((key) => !panel.some((field) => field.key === key))
        .map((key): SettingField => ({ key, l: humanKey(key), k: '' }));
    const fields = [...panel, ...own].flatMap(
        (field) => namedField(field, specs?.[field.key]) ?? [],
    );
    const taken = new Set(fields.flatMap((field) => field.names.map((name) => name.toLowerCase())));
    for (const field of fields) {
        const short = humanKey(field.key).toLowerCase();
        if (short.length > 2 && !taken.has(short)) field.names.push(short);
    }
    const { rows, rest } = readNamed(fields, asked, COLORS, listed);
    const settled: WordSetting[] = [
        ...swap.rows,
        ...rows.filter((row) => !swap.rows.some((other) => other.key === row.key)),
    ];
    for (const row of settled) settled.push(...modeFor(row, settled, panel));
    return { rows: settled, rest };
}

export function readSettings(tool: ToolShape, ask: string): WordSetting[] {
    const named = namedSettings(tool, ask);
    const keys = new Set(named.rows.map((row) => row.key));
    const guessed = guessSettings(tool, named.rest, ask, named.rows);
    return [...named.rows, ...guessed.filter((row) => !keys.has(row.key))];
}

function guessSettings(
    tool: ToolShape,
    ask: string,
    whole: string,
    named: WordSetting[],
): WordSetting[] {
    const specs = specsOf(tool.options);
    const rest = ask;
    const sized = named
        .filter((row) => !SIZED.has(row.key))
        .reduce((text, row) => text.replace(row.words, ' '), whole);
    const picture = pickPicture(tool, sized, specs);
    const span = pickSpan(rest, specs);
    const percent = pickPercent(tool.id, rest);
    const taken = new Set([...picture, ...span, ...percent].map((row) => row.key));
    const read = Object.entries(specs).flatMap(([key, spec]) => {
        if (taken.has(key)) return [];
        const row = pickOne(tool.id, rest, key, spec, specs);
        return row ? [row] : [];
    });
    const closest = read.filter(
        (row) =>
            row.at === undefined ||
            !read.some(
                (other) =>
                    other !== row && other.at === row.at && other.words.length < row.words.length,
            ),
    );
    return [...picture, ...span, ...percent, ...closest];
}

export const valuesOf = (rows: WordSetting[]): Record<string, WordValue> =>
    Object.fromEntries(rows.map((row) => [row.key, row.value]));

export const requestValues = (tool: ToolShape, ask: string) => valuesOf(readSettings(tool, ask));

const languages = z.enum(['Bengali', 'English', 'French', 'German', 'Spanish']);
const designShape = {
    id: 'mesh-gradient-generator',
    input: 'none',
    options: z.object({
        width: z.number().default(1200),
        height: z.number().default(630),
        primary: z.string().default('#6366f1'),
        secondary: z.string().default('#22c55e'),
        background: z.string().default('#ffffff'),
    }),
};

console.assert(
    JSON.stringify(
        requestValues(designShape, 'a 1920x1080 mesh from purple to pink on a black background'),
    ) ===
        '{"width":1920,"height":1080,"background":"#000000","primary":"#8833cc","secondary":"#ff66aa"}',
    'sizes and colors are read for drawn designs',
);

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
        order: z.enum(['alphabetical', 'natural', 'numeric', 'length']).default('natural'),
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
const uuidShape = {
    id: 'uuid-generator',
    options: z.object({
        version: z
            .enum(['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'nil', 'max'])
            .default('v4'),
        namespace: z.string().default('6ba7b810-9dad-11d1-80b4-00c04fd430c8'),
        name: z.string().default('devtools'),
        count: z.number().int().min(1).max(1000).default(5),
    }),
};
const passwordShape = {
    id: 'password-generator',
    options: z.object({
        length: z.number().int().min(4).max(128).default(16),
        count: z.number().int().min(1).max(50).default(1),
    }),
};
const passphraseShape = {
    id: 'passphrase-generator',
    options: z.object({
        words: z.number().int().min(3).max(12).default(4),
        count: z.number().int().min(1).max(50).default(5),
    }),
};

console.assert(
    JSON.stringify(requestValues(uuidShape, 'generate 6 uuid')) === '{"count":6}' &&
        JSON.stringify(requestValues(uuidShape, '20 v7 uuids')) === '{"version":"v7","count":20}' &&
        JSON.stringify(requestValues(uuidShape, 'make a uuid')) === '{"count":1}' &&
        JSON.stringify(requestValues(passwordShape, 'give me 10 digit password')) ===
            '{"length":10}' &&
        JSON.stringify(requestValues(passwordShape, '3 passwords of 24 characters')) ===
            '{"length":24,"count":3}' &&
        JSON.stringify(requestValues(passphraseShape, 'a 5 word passphrase')) ===
            '{"words":5,"count":1}',
    'item words count, size words measure, and the closer word wins a shared number',
);

const redactShape = {
    id: 'text-redactor',
    options: z.object({
        phones: z.boolean().default(true),
        urls: z.boolean().default(false),
        ssns: z.boolean().default(false),
        fullNames: z.boolean().default(false),
    }),
};

console.assert(
    JSON.stringify(requestValues(redactShape, 'redact this text, hide names and links')) ===
        '{"urls":true,"fullNames":true}' &&
        JSON.stringify(requestValues(redactShape, 'hide social security numbers, keep phones')) ===
            '{"phones":false,"ssns":true}' &&
        JSON.stringify(requestValues(redactShape, 'redact this text')) === '{}',
    'private details are hidden by their everyday names',
);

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
        '{"descending":true,"order":"length"}' &&
        JSON.stringify(requestValues(sortShape, 'sort alphabetically, not descending')) ===
            '{"descending":false,"order":"alphabetical"}' &&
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

const pictureShape = {
    id: 'image-resizer',
    input: 'files',
    options: z.object({
        unit: z.enum(['Pixels', 'Percent', 'Preset']).default('Pixels'),
        width: z.number().default(0),
        height: z.number().default(0),
        percent: z.number().default(50),
        angle: z.number().default(0),
        faces: z.boolean().default(false),
        text: z.string().default(''),
    }),
};

console.assert(
    JSON.stringify(requestValues(pictureShape, 'resize to 800 px wide')) ===
        '{"unit":"Pixels","width":800,"height":0}' &&
        JSON.stringify(requestValues(pictureShape, 'make it 640 x 480')) ===
            '{"unit":"Pixels","width":640,"height":480}' &&
        JSON.stringify(requestValues(pictureShape, 'shrink to 25%')) ===
            '{"unit":"Percent","percent":25}' &&
        JSON.stringify(requestValues(pictureShape, 'rotate 90 degrees left')) === '{"angle":-90}' &&
        JSON.stringify(requestValues(pictureShape, 'Blur every face')) === '{"faces":true}' &&
        JSON.stringify(requestValues(pictureShape, 'add "Sale 50%"')) === '{"text":"Sale 50%"}',
    'sizes, turns, faces and quoted text are read for pictures',
);

const clipShape = {
    id: 'trim-video',
    input: 'files',
    options: z.object({ start: z.number().default(0), end: z.number().default(0) }),
};

console.assert(
    [
        'trim this video from 1 to 3 seconds',
        'cut 0:30 - 1:05',
        'keep the first 5 seconds',
        'keep 1 to 2 minutes',
        'trim it',
    ]
        .map((ask) => Object.values(requestValues(clipShape, ask)).join('-'))
        .join() === '1-3,30-65,0-5,60-120,',
    'a start and an end are read from the words for clips',
);

const percentShape = {
    id: 'percentage-calculator',
    options: z.object({ mode: z.string(), a: z.number(), b: z.number() }),
};

console.assert(
    [
        'what is 15 percent of 200',
        '7.5% of 1,200',
        '30 is what percent of 120',
        'what percent of 120 is 30',
        'percent change from 80 to 100',
    ]
        .map((ask) => Object.values(requestValues(percentShape, ask)).join('-'))
        .join() ===
        'Percent of-15-200,Percent of-7.5-1200,What percent-30-120,What percent-30-120,Percent change-80-100',
    'the two numbers of a percentage question are read in the right order',
);
