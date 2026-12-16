const L = [
    '0001101',
    '0011001',
    '0010011',
    '0111101',
    '0100011',
    '0110001',
    '0101111',
    '0111011',
    '0110111',
    '0001011',
];
const G = L.map((code) =>
    [...code]
        .map((bit) => (bit === '1' ? '0' : '1'))
        .reverse()
        .join(''),
);
const R = L.map((code) => [...code].map((bit) => (bit === '1' ? '0' : '1')).join(''));
const PARITY = [
    'LLLLLL',
    'LLGLGG',
    'LLGGLG',
    'LLGGGL',
    'LGLLGG',
    'LGGLLG',
    'LGGGLL',
    'LGLGLG',
    'LGLGGL',
    'LGGLGL',
];

export function checkDigit(digits: string) {
    const sum = [...digits]
        .reverse()
        .reduce((total, d, i) => total + Number(d) * (i % 2 ? 1 : 3), 0);
    return String((10 - (sum % 10)) % 10);
}

export function ean13(value: string) {
    const raw = value.replace(/\D/g, '');
    const twelve = (raw.length === 11 ? `0${raw}` : raw).slice(0, 12).padEnd(12, '0');
    const digits = twelve + checkDigit(twelve);
    const parity = PARITY[Number(digits[0])];
    const left = [...digits.slice(1, 7)]
        .map((d, i) => (parity[i] === 'L' ? L : G)[Number(d)])
        .join('');
    const right = [...digits.slice(7)].map((d) => R[Number(d)]).join('');
    return { digits, bits: `101${left}01010${right}101` };
}

const hash = (text: string) => {
    let h = 2166136261;
    for (const char of text) h = Math.imul(h ^ char.charCodeAt(0), 16777619);
    return () => {
        h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909);
        return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
};

export function pseudoBars(value: string) {
    const next = hash(value);
    const body = Array.from({ length: value.length * 11 }, () => (next() > 0.5 ? '1' : '0')).join(
        '',
    );
    return `11010010000${body}1100011101011`;
}

export function qrMatrix(value: string, size = 25) {
    const next = hash(value);
    const finder = (r: number, c: number) => {
        for (const [top, left] of [
            [0, 0],
            [0, size - 7],
            [size - 7, 0],
        ]) {
            const y = r - top,
                x = c - left;
            if (y >= -1 && y <= 7 && x >= -1 && x <= 7) {
                if (y < 0 || y > 6 || x < 0 || x > 6) return false;
                return (
                    y === 0 ||
                    y === 6 ||
                    x === 0 ||
                    x === 6 ||
                    (y >= 2 && y <= 4 && x >= 2 && x <= 4)
                );
            }
        }
        return undefined;
    };
    return Array.from({ length: size }, (_, r) =>
        Array.from(
            { length: size },
            (_, c) => finder(r, c) ?? (r === 6 || c === 6 ? (r + c) % 2 === 0 : next() > 0.5),
        ),
    );
}

console.assert(
    ean13('400638133393').digits === '4006381333931',
    'EAN-13 check digit of 400638133393 is 1',
);
console.assert(ean13('400638133393').bits.length === 95, 'EAN-13 has 95 modules');
console.assert(
    ean13('03600029145').digits === '0036000291452',
    'UPC-A 03600029145 gets check digit 2',
);
console.assert(
    qrMatrix('x')[0][0] && !qrMatrix('x')[1][1] && qrMatrix('x')[3][3],
    'QR finder square is drawn',
);

export type CodeToken = {
    text: string;
    kind: 'keyword' | 'string' | 'number' | 'comment' | 'tag' | 'plain';
};

const KEYWORDS: Record<string, string[]> = {
    javascript:
        'const let var function return if else for while class new import export from await async true false null undefined'.split(
            ' ',
        ),
    json: ['true', 'false', 'null'],
    css: ['important', 'media', 'root'],
    sql: 'select from where join on group by order insert into values update set delete create table and or not null as limit'.split(
        ' ',
    ),
    yaml: ['true', 'false', 'null'],
};
export const LANGUAGE_NAMES: Record<string, string> = {
    javascript: 'JavaScript',
    json: 'JSON',
    css: 'CSS',
    html: 'HTML',
    xml: 'XML',
    yaml: 'YAML',
    sql: 'SQL',
    markdown: 'Markdown',
    text: 'Plain text',
};

export function highlightCode(source: string, language: string): CodeToken[] {
    if (language === 'text') return [{ text: source, kind: 'plain' }];
    const words = KEYWORDS[language] ?? [];
    const markup = language === 'html' || language === 'xml';
    const pattern =
        language === 'markdown'
            ? /(^#{1,6} .*$)|(`[^`]*`)|(\*\*[^*]+\*\*)/gm
            : markup
              ? /(<!--[\s\S]*?-->)|("[^"]*"|'[^']*')|(<\/?[\w:-]+|\/?>)/g
              : /(\/\/.*$|\/\*[\s\S]*?\*\/|#.*$|--.*$)|("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/gm;
    const out: CodeToken[] = [];
    let at = 0;
    for (const m of source.matchAll(pattern)) {
        if (m.index > at) out.push({ text: source.slice(at, m.index), kind: 'plain' });
        const kind: CodeToken['kind'] =
            language === 'markdown'
                ? m[1]
                    ? 'keyword'
                    : m[2]
                      ? 'string'
                      : 'tag'
                : m[1]
                  ? 'comment'
                  : m[2]
                    ? 'string'
                    : markup
                      ? 'tag'
                      : m[3]
                        ? 'number'
                        : words.includes(language === 'sql' ? m[0].toLowerCase() : m[0])
                          ? 'keyword'
                          : 'plain';
        out.push({ text: m[0], kind });
        at = m.index + m[0].length;
    }
    if (at < source.length) out.push({ text: source.slice(at), kind: 'plain' });
    return out;
}

console.assert(
    highlightCode('const a = "b";', 'javascript')
        .map((t) => t.kind)
        .join() === 'keyword,plain,plain,plain,string,plain',
    'javascript tokens',
);
console.assert(highlightCode('const a', 'text').length === 1, 'plain text is one token');

type CodeValues = Record<string, string | number | boolean | undefined>;
const LEVELS: Record<string, [number, string]> = {
    L: [21, '7%'],
    M: [25, '15%'],
    Q: [29, '25%'],
    H: [33, '30%'],
};

export function codeFacts(kind: string, values: CodeValues) {
    const text = (key: string, fallback: string) =>
        values[key] === undefined || values[key] === '' ? fallback : String(values[key]);
    if (kind === 'qr') {
        const level = text('level', 'M');
        const [modules, share] = LEVELS[level] ?? [25, '15%'];
        const size = Number(values.size) || 320;
        return {
            status: `PNG ${size} × ${size} px · SVG scales to any size`,
            facts: [
                ['Error correction', `${level} · ${share}`],
                ['Modules', `${modules} × ${modules}`],
            ] as [string, string][],
        };
    }
    if (kind === 'barcode' && !['EAN-13', 'UPC-A'].includes(text('format', 'Code 128'))) {
        const raw = text('value', 'DEVTOOLS-12345');
        const format = text('format', 'Code 128');
        return {
            status: `${raw.length} ${raw.length === 1 ? 'character' : 'characters'}`,
            facts: [
                ['Format', format],
                [
                    'Check',
                    format === 'Code 128'
                        ? 'Modulo 103'
                        : format === 'Code 39'
                          ? 'None'
                          : 'Check digit',
                ],
            ] as [string, string][],
        };
    }
    const upc = kind === 'upc' || values.format === 'UPC-A';
    const code = ean13(text('value', upc ? '03600029145' : '400638133393'));
    const digits = upc ? code.digits.slice(1) : code.digits;
    return {
        status: `Check digit ${digits.slice(-1)} added`,
        facts: [
            ['Digits', digits],
            [upc ? 'Number system' : 'Prefix', upc ? digits.slice(0, 1) : digits.slice(0, 3)],
        ] as [string, string][],
    };
}

console.assert(
    codeFacts('ean', { value: '400638133393' }).status === 'Check digit 1 added',
    'ean check digit',
);
console.assert(
    codeFacts('qr', { level: 'H', size: 512 }).facts[1]?.[1] === '33 × 33',
    'qr modules follow level',
);
