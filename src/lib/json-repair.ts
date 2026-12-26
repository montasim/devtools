import { countOf } from '@/lib/text-tools';

const CLOSING: Record<string, string> = { '"': '"', "'": "'", '“': '”', '‘': '’' };
const SPACE = /\s/;
const NAME = /[\p{L}_$](?:[\p{L}\p{M}\p{N}_$-]|\u200c|\u200d)*|\d+/uy;
const COLON_NEXT = /^(?:\s|\/\*[\s\S]*?\*\/|(?:\/\/|#).*\n)*:/;
const WORDS: Record<string, string> = {
    True: 'true',
    False: 'false',
    None: 'null',
    undefined: 'null',
    NaN: 'null',
    Infinity: 'null',
};

function textInside(source: string, start: number, quote: string) {
    let out = '';
    let at = start;
    while (at < source.length) {
        const char = source.charAt(at);
        if (char === quote) return { text: `"${out}"`, end: at + 1 };
        if (char === '\n' || char === '\r') return undefined;
        if (char === '\\') {
            const next = source.charAt(at + 1);
            const code = /^x([\da-f]{2})/i.exec(source.slice(at + 1, at + 4))?.[1];
            if (code) out += `\\u00${code}`;
            else out += next === "'" ? "'" : char + next;
            at += code ? 4 : 2;
        } else {
            out += char === '"' ? '\\"' : char;
            at++;
        }
    }
    return undefined;
}

export function repairJson(source: string) {
    const out: string[] = [];
    const found = { comment: 0, comma: 0, quoted: 0, key: 0, word: 0 };
    let last = -1;
    let before = -1;
    let at = 0;
    const put = (text: string) => {
        before = last;
        last = out.push(text) - 1;
    };
    while (at < source.length) {
        const char = source.charAt(at);
        if (SPACE.test(char)) {
            out.push(char === '\n' || char === '\r' ? char : ' ');
            at++;
            continue;
        }
        if (char === '#' || source.startsWith('//', at)) {
            const end = source.indexOf('\n', at);
            at = end < 0 ? source.length : end;
            found.comment++;
            continue;
        }
        if (source.startsWith('/*', at)) {
            const end = source.indexOf('*/', at + 2);
            if (end < 0) {
                put(source.slice(at));
                break;
            }
            out.push(` ${source.slice(at, end).replace(/[^\n]/g, '')}`);
            at = end + 2;
            found.comment++;
            continue;
        }
        const quote = CLOSING[char];
        if (quote === '"') {
            let end = at + 1;
            while (end < source.length && source[end] !== '"') end += source[end] === '\\' ? 2 : 1;
            put(source.slice(at, end + 1));
            at = end + 1;
            continue;
        }
        const inside = quote ? textInside(source, at + 1, quote) : undefined;
        if (inside) {
            put(inside.text);
            at = inside.end;
            found.quoted++;
            continue;
        }
        if (/[}\]]/.test(char) && out[last] === ',' && !'{[,'.includes(out[before] ?? '')) {
            out[last] = '';
            found.comma++;
        }
        if (source.startsWith('-Infinity', at)) {
            put('null');
            at += 9;
            found.word++;
            continue;
        }
        NAME.lastIndex = at;
        const name = NAME.exec(source)?.[0];
        if (name) {
            at += name.length;
            const isKey =
                COLON_NEXT.test(source.slice(at, at + 200)) && '{,'.includes(out[last] ?? '-');
            const word = WORDS[name];
            if (isKey) found.key++;
            else if (word) found.word++;
            put(isKey ? `"${name}"` : (word ?? name));
            continue;
        }
        put(char);
        at++;
    }
    const fixes = [
        found.comment ? `${countOf(found.comment, 'comment')} removed` : '',
        found.comma ? `${countOf(found.comma, 'trailing comma')} removed` : '',
        found.quoted ? `${countOf(found.quoted, 'text')} put in double quotes` : '',
        found.key ? `${countOf(found.key, 'key')} put in double quotes` : '',
        found.word ? `${countOf(found.word, 'word')} such as None written as JSON` : '',
    ].filter(Boolean);
    return { text: out.join(''), fixes };
}

console.assert(
    repairJson("{// x\n a: 'it\\'s \"b\"', 'n': [True, None,], 1: 2.5,}").text.replace(
        /\s/g,
        '',
    ) === '{"a":"it\'s\\"b\\"","n":[true,null],"1":2.5}',
    'comments, commas, quotes, keys and words are repaired',
);
console.assert(
    repairJson('{নাম /* x */: -Infinity}').text.replace(/\s/g, '') === '{"নাম":null}',
    'keys in any script, comments after a key and -Infinity',
);
console.assert(
    repairJson('{"a": "// None, # }", "b": [1e5, -2]}').fixes.length === 0,
    'valid JSON is left alone',
);
