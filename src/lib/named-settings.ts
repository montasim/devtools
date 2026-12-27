export type NamedValue = { value: string; names: string[]; pattern?: string };
export type NamedField = {
    key: string;
    label: string;
    names: string[];
    kind: 'choice' | 'switch' | 'number' | 'color' | 'text' | 'pages';
    values?: NamedValue[];
    unit?: string;
    whole?: boolean;
    least?: number;
    most?: number;
};
export type NamedRow = {
    key: string;
    label: string;
    words: string;
    value: string | number | boolean;
    shown: string;
};
type Read = { value: NamedRow['value']; shown: string; length: number; before?: number };

const END = '(?![\\p{L}\\p{N}])';
const JOIN = /^\s*(?:(?:=|:|→)\s*|(?:set\s+to|is|to|of|as|at)\s+)?/iu;
const OFF = /(?:without|no|not|don['’]?t|do\s+not|disable|never)\s+(?:(?:the|any|an?|use)\s+)*$/iu;
const KEPT = /(?:keep|leave|skip)\s+(?:(?:the|any|all)\s+)?$/iu;
const ON = /(?:with|enable|use|using|and|also|plus|,)\s+(?:(?:the|an?)\s+)?$/iu;
const TURN = /(?:turn|switch|set)\s+(on|off)\s+(?:the\s+)?$/iu;
const STATE =
    /^\s*(?:(?:=|:|is|to|set\s+to|turned)\s*(yes|no|on|off|true|false|enabled|disabled)|(on|off|true|false|enabled|disabled))(?![\p{L}\p{N}])/iu;
const NUMBER = /^([-−+]?(?:\d{1,3}(?:,\d{3})+|\d+)?(?:\.\d+)?(?:e[-+]?\d+)?)([km](?![\p{L}]))?/iu;
const QUOTED = /^(?:"([^"]*)"|“([^”]*)”|‘([^’]*)’|'([^']*)')/u;
const TOKEN = /^(?=[^\s,;]*[\d@/:=.])[^\s,;"“]+/u;
const PAGES = /^\d+(?:\s*[-–]\s*\d+)?(?:\s*,\s*\d+(?:\s*[-–]\s*\d+)?)*/u;
const LOOSE =
    /^(?:find|search|text|replace|from|to|name|title|message|body|content|number|numbers|value|expression|topic|label|code|start|end|range|file|pages?|at)$/i;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const spoken = (text: string) =>
    text
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .map(escape)
        .join(/["“]/.test(text) ? '[^\\p{L}\\p{N}=:]*' : '[^\\p{L}\\p{N}"“=:]*');

const written = (text: string) => {
    if (!/[\p{L}\p{N}]/u.test(text)) return escape(text.trim());
    const body = text
        .trim()
        .split(/[\s_]+/)
        .map(escape)
        .join('[\\s_-]*');
    return /[\p{L}\p{N}]$/u.test(text.trim()) ? `${body}${END}` : body;
};

function readChoice(field: NamedField, after: string): Read | undefined {
    const options = (field.values ?? [])
        .flatMap(({ value, names, pattern }) => [
            ...[...new Set(names)]
                .filter((name) => name.trim())
                .map((name) => ({
                    value,
                    shown: names.at(-1) ?? value,
                    name,
                    body: written(name),
                })),
            ...(pattern
                ? [{ value, shown: names.at(-1) ?? value, name: '', body: `(?:${pattern})${END}` }]
                : []),
        ])
        .sort((a, b) => b.name.length - a.name.length);
    for (const { value, shown, body } of options) {
        const hit = after.match(new RegExp(`^["“'‘]?${body}["”'’]?`, 'iu'));
        if (hit) return { value, shown, length: hit[0].length };
    }
    return undefined;
}

function readNumber(field: NamedField, after: string): Read | undefined {
    const [words, digits = '', scale = ''] = after.match(NUMBER) ?? [];
    if (!words || !/\d/.test(digits) || /^(?:[:/x×-]\s?\d|\.\d)/i.test(after.slice(words.length)))
        return undefined;
    const scaled = scale && !field.unit?.toLowerCase().startsWith(scale.toLowerCase());
    const times = scaled ? (scale.toLowerCase() === 'k' ? 1000 : 1e6) : 1;
    const said = Number(digits.replace(/,/g, '').replace('−', '-')) * times;
    if (!Number.isFinite(said)) return undefined;
    const value = Math.min(
        field.most ?? Infinity,
        Math.max(field.least ?? -Infinity, field.whole ? Math.round(said) : said),
    );
    return { value, shown: String(value), length: words.length };
}

const AHEAD = /(?<![\p{L}\p{N}.,])\d(?:[\d.,]*\d)?[^\S\r\n]+$/u;

function readAhead(field: NamedField, ahead: string): Read | undefined {
    const read = readNumber(field, ahead);
    return read && { ...read, length: 0, before: ahead.length };
}

function readColor(after: string, colors: Record<string, string>): Read | undefined {
    const [words] =
        after.match(
            new RegExp(`^(?:#[0-9a-f]{3,8}|${Object.keys(colors).join('|')})${END}`, 'iu'),
        ) ?? [];
    if (!words) return undefined;
    const said = colors[words.toLowerCase()] ?? words.toLowerCase();
    const value = said.length === 4 ? said.replace(/[^#]/g, '$&$&') : said;
    return { value, shown: value, length: words.length };
}

function readText(
    field: NamedField,
    name: string,
    after: string,
    joined: string,
    listed: boolean,
): Read | undefined {
    const quoted = after.match(QUOTED);
    if (quoted) {
        const value = quoted.slice(1).find((part) => part !== undefined) ?? '';
        return { value, shown: value, length: quoted[0].length };
    }
    const pages = field.kind === 'pages' ? after.match(PAGES)?.[0] : undefined;
    const rest = listed && /[=:]/.test(joined) ? after.match(/^[^,;\n]+/)?.[0] : undefined;
    const token = LOOSE.test(name) ? undefined : after.match(TOKEN)?.[0].replace(/[.:!?]+$/, '');
    const words = pages ?? rest ?? token;
    const value = words?.trim();
    return words && value ? { value, shown: value, length: words.length } : undefined;
}

function readSwitch(name: string, before: string, after: string): Read | undefined {
    const state = after.match(STATE);
    const turned = before.match(TURN);
    const off = before.match(OFF);
    const said = (state?.[1] ?? state?.[2] ?? turned?.[1])?.toLowerCase();
    if (!said && !off && (KEPT.test(before) || !(name.includes(' ') || ON.test(before))))
        return undefined;
    const on = said ? !['off', 'no', 'false', 'disabled'].includes(said) : !off;
    return {
        value: on,
        shown: on ? 'On' : 'Off',
        length: state?.[0].length ?? 0,
        before: state ? 0 : (turned?.[0].length ?? off?.[0].length ?? 0),
    };
}

export function readNamed(
    fields: NamedField[],
    ask: string,
    colors: Record<string, string>,
    listed = true,
) {
    const rows: NamedRow[] = [];
    let rest = ask;
    const labels = fields
        .flatMap((field) =>
            [...new Set(field.names)]
                .filter((name) => /[\p{L}\p{N}]/u.test(name))
                .map((name) => ({ field, name, body: spoken(name) })),
        )
        .sort((a, b) => b.name.length - a.name.length);
    for (const { field, name, body } of labels) {
        if (rows.some((row) => row.key === field.key)) continue;
        const letter = name.length === 1;
        const mark = name.match(/[^\p{L}\p{N}\s)]*$/u)?.[0];
        const pattern = new RegExp(
            `(?<![\\p{L}\\p{N}])${body}${END}${mark ? `(?:\\s*${escape(mark)})?` : ''}`,
            letter ? 'gu' : 'giu',
        );
        for (const hit of rest.matchAll(pattern)) {
            const from = hit.index;
            const end = from + hit[0].length;
            const before = rest.slice(0, from);
            if (letter && !before.trim()) continue;
            const tail = rest.slice(end);
            const joined = tail.match(JOIN)?.[0] ?? '';
            const after = tail.slice(joined.length);
            const ahead =
                field.kind === 'number' && / per /i.test(name) && !readNumber(field, after)
                    ? before.match(AHEAD)?.[0]
                    : undefined;
            if (field.kind !== 'switch' && !ahead && (!joined || OFF.test(before))) continue;
            const read = ahead
                ? readAhead(field, ahead)
                : field.kind === 'switch'
                  ? readSwitch(name, before, tail)
                  : field.kind === 'choice'
                    ? (readChoice(field, tail.trimStart()) ?? readChoice(field, after))
                    : field.kind === 'number'
                      ? readNumber(field, after)
                      : field.kind === 'color'
                        ? readColor(after, colors)
                        : readText(field, name, after, joined, listed);
            if (!read) continue;
            const start = from - (read.before ?? 0);
            const near = tail.trimStart();
            const spare = tail.length - near.length;
            const plain = field.kind === 'choice' && Boolean(readChoice(field, near));
            const gap = field.kind === 'switch' || ahead ? 0 : plain ? spare : joined.length;
            const stop = end + gap + read.length;
            rows.push({
                key: field.key,
                label: field.label,
                words: rest
                    .slice(field.kind === 'choice' ? stop - read.length : start, stop)
                    .trim(),
                value: read.value,
                shown: read.shown,
            });
            rest = `${rest.slice(0, start)}${' '.repeat(stop - start)}${rest.slice(stop)}`;
            break;
        }
    }
    const order = fields.map((field) => field.key);
    rows.sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    return { rows, rest };
}

const shape: NamedField[] = [
    { key: 'shadow', label: 'Drop shadow', names: ['Drop shadow'], kind: 'switch' },
    { key: 'tilt', label: 'Tilt left or right', names: ['Tilt left or right'], kind: 'number' },
    { key: 'color', label: 'Ink', names: ['Ink'], kind: 'color' },
    { key: 'pay', label: 'Pay', names: ['Pay'], kind: 'number' },
    { key: 'days', label: 'Days per week', names: ['Days per week'], kind: 'number' },
    { key: 'title', label: 'Window title', names: ['Window title'], kind: 'text' },
    { key: 'second', label: 'Second language', names: ['Second language'], kind: 'choice' },
    { key: 'first', label: 'Language', names: ['Language'], kind: 'choice' },
].map((field) => ({
    ...field,
    kind: field.kind as NamedField['kind'],
    values: ['English', 'Chinese (Simplified)'].map((value) => ({ value, names: [value] })),
}));
const said = (ask: string) =>
    readNamed(shape, ask, { red: '#ff0000' })
        .rows.map((row) => `${row.key}=${String(row.value)}`)
        .sort()
        .join();

console.assert(
    said('drop shadow off') === 'shadow=false' &&
        said('without drop shadow, tilt left or right -35') === 'shadow=false,tilt=-35' &&
        said('turn off drop shadow') === 'shadow=false' &&
        said('with drop shadow and ink red') === 'color=#ff0000,shadow=true' &&
        said('second language Chinese (Simplified), language English') ===
            'first=English,second=Chinese (Simplified)' &&
        said('window title "My app"') === 'title=My app' &&
        said('pay 30 hourly, 4 days per week') === 'days=4,pay=30' &&
        said('days per week 6') === 'days=6' &&
        said('pay 30, days per week 5') === 'days=5,pay=30' &&
        said('make it nicer') === '',
    'a setting said by its own name takes exactly the value after it',
);
