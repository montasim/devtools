import QRCode from 'qrcode';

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

type Bars = { digits: string; bits: string };

function numbersFor(value: string, length: number, name: string) {
    const raw = value.replace(/[\s-]/g, '');
    if (!/^\d+$/.test(raw) || (raw.length !== length && raw.length !== length + 1))
        throw new Error(
            `${name} needs ${length} digits, or ${length + 1} with the check digit. You typed ${raw.length}.`,
        );
    const body = raw.slice(0, length);
    const check = checkDigit(body);
    if (raw.length > length && raw[length] !== check)
        throw new Error(`The check digit should be ${check}, not ${raw[length]}.`);
    return body + check;
}

function eanBars(digits: string) {
    const parity = PARITY[Number(digits[0])] ?? '';
    const left = [...digits.slice(1, 7)]
        .map((d, i) => (parity[i] === 'L' ? L : G)[Number(d)])
        .join('');
    const right = [...digits.slice(7)].map((d) => R[Number(d)]).join('');
    return `101${left}01010${right}101`;
}

export function ean13(value: string): Bars {
    const digits = numbersFor(value, 12, 'EAN-13');
    return { digits, bits: eanBars(digits) };
}

export function upcA(value: string): Bars {
    const digits = numbersFor(value, 11, 'UPC-A');
    return { digits, bits: eanBars(`0${digits}`) };
}

export function ean8(value: string): Bars {
    const digits = numbersFor(value, 7, 'EAN-8');
    const left = [...digits.slice(0, 4)].map((d) => L[Number(d)]).join('');
    const right = [...digits.slice(4)].map((d) => R[Number(d)]).join('');
    return { digits, bits: `101${left}01010${right}101` };
}

const CODE_128 =
    '212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112'.split(
        ' ',
    );

const barsOf = (widths: string) =>
    [...widths].map((width, i) => (i % 2 ? '0' : '1').repeat(Number(width))).join('');

export function code128Values(value: string) {
    const codes: number[] = [];
    let digits = /^\d{4}|^\d\d$/.test(value);
    codes.push(digits ? 105 : 104);
    let at = 0;
    while (at < value.length) {
        const run = /^\d+/.exec(value.slice(at))?.[0].length ?? 0;
        if (digits && run >= 2) {
            codes.push(Number(value.slice(at, at + 2)));
            at += 2;
            continue;
        }
        if (digits) {
            codes.push(100);
            digits = false;
        }
        const ends = at + run === value.length;
        if (run % 2 === 0 && run >= (ends ? 4 : 6)) {
            codes.push(99);
            digits = true;
            continue;
        }
        codes.push(value.charCodeAt(at) - 32);
        at += 1;
    }
    codes.push(codes.reduce((sum, code, i) => sum + code * Math.max(1, i), 0) % 103, 106);
    return codes;
}

export function code128(value: string): Bars {
    if (!/^[ -~]+$/.test(value))
        throw new Error('Code 128 takes letters, digits and symbols from an English keyboard.');
    return {
        digits: value,
        bits: code128Values(value)
            .map((code) => barsOf(CODE_128[code] ?? ''))
            .join(''),
    };
}

const CODE_39 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. *$/+%';
const CODE_39_WIDE =
    '000110100 100100001 001100001 101100000 000110001 100110000 001110000 000100101 100100100 001100100 100001001 001001001 101001000 000011001 100011000 001011000 000001101 100001100 001001100 000011100 100000011 001000011 101000010 000010011 100010010 001010010 000000111 100000110 001000110 000010110 110000001 011000001 111000000 010010001 110010000 011010000 010000101 110000100 011000100 010010100 010101000 010100010 010001010 000101010'.split(
        ' ',
    );

export function code39(value: string): Bars {
    const text = value.toUpperCase();
    if (!/^[A-Z0-9 .$+/%-]+$/.test(text))
        throw new Error('Code 39 takes letters, digits, spaces and . $ + / % -');
    return {
        digits: text,
        bits: [...`*${text}*`]
            .map((char) =>
                barsOf(
                    [...(CODE_39_WIDE[CODE_39.indexOf(char)] ?? '')]
                        .map((wide) => (wide === '1' ? '3' : '1'))
                        .join(''),
                ),
            )
            .join('0'),
    };
}

console.assert(ean13('400638133393').digits === '4006381333931', 'EAN-13 check digit is 1');
console.assert(ean13('400638133393').bits.length === 95, 'EAN-13 has 95 modules');
console.assert(ean8('9638507').digits === '96385074', 'EAN-8 check digit is 4');
console.assert(upcA('03600029145').digits === '036000291452', 'UPC-A check digit is 2');
console.assert(
    CODE_128.length === 107 && new Set(CODE_128).size === 107 && CODE_39_WIDE.length === 44,
    'every barcode symbol is there',
);
console.assert(
    code128Values('Wikipedia').join() === '104,55,73,75,73,80,69,68,73,65,88,106',
    'Code 128 checksum of Wikipedia is 88',
);
console.assert(
    code128Values('12345678').slice(0, 5).join() === '105,12,34,56,78',
    'digits are packed in pairs',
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

const SLASHES = String.raw`\/\/.*$|\/\*[\s\S]*?\*\/`;
const COMMENTS: Record<string, string> = {
    javascript: SLASHES,
    json: SLASHES,
    css: String.raw`\/\*[\s\S]*?\*\/`,
    yaml: String.raw`(?<=^|\s)#.*$`,
    sql: String.raw`--.*$|\/\*[\s\S]*?\*\/`,
};
const VALUES = /("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/
    .source;

export function highlightCode(source: string, language: string): CodeToken[] {
    if (language === 'text') return [{ text: source, kind: 'plain' }];
    const words = KEYWORDS[language] ?? [];
    const markup = language === 'html' || language === 'xml';
    const pattern =
        language === 'markdown'
            ? /(^#{1,6} .*$)|(`[^`]*`)|(\*\*[^*]+\*\*)/gm
            : markup
              ? /(<!--[\s\S]*?-->)|("[^"]*"|'[^']*')|(<\/?[\w:-]+|\/?>)/g
              : new RegExp(`(${COMMENTS[language] ?? SLASHES})|${VALUES}`, 'gm');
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
const comments = (source: string, language: string) =>
    highlightCode(source, language)
        .filter((token) => token.kind === 'comment')
        .map((token) => token.text)
        .join();
console.assert(
    comments('a{color:#fff;margin:0} /* x */', 'css') === '/* x */' &&
        comments('url: https://x.io/b#c # note', 'yaml') === '# note' &&
        comments('select 1 -- one', 'sql') === '-- one' &&
        comments('a-- // two', 'javascript') === '// two',
    'each language has its own comments',
);

export type CodeTheme = {
    back: string;
    ink: string;
    keyword: string;
    string: string;
    number: string;
    tag: string;
    comment: string;
};

const themeOf = (colours: string): CodeTheme => {
    const [back = '', ink = '', keyword = '', string = '', number = '', tag = '', comment = ''] =
        colours.split(' ').map((colour) => `#${colour}`);
    return { back, ink, keyword, string, number, tag, comment };
};

export const CODE_THEMES: Record<string, CodeTheme> = {
    light: themeOf('ffffff 1f2328 8250df 0a3069 0550ae 116329 59636e'),
    dark: themeOf('1e1e2e cdd6f4 cba6f7 a6e3a1 fab387 89b4fa 9399b2'),
    paper: themeOf('fdf6e3 4a5a61 6c5b00 1f6f68 b02a26 1b6496 6b7a80'),
    rose: themeOf('fff5f7 4c1d2f b4234f 7a5200 7c3aed 0f6b6b 84606c'),
    midnight: themeOf('0d1117 e6edf3 ff7b72 a5d6ff 79c0ff 7ee787 9198a1'),
    nord: themeOf('2e3440 e5e9f0 81a1c1 a3be8c d9a7cf 88c0d0 a5afc0'),
    dracula: themeOf('282a36 f8f8f2 ff79c6 f1fa8c bd93f9 8be9fd a3acd0'),
    monokai: themeOf('272822 f8f8f2 ff6595 e6db74 ae81ff 66d9ef a59f85'),
    ocean: themeOf('0b2239 d6e9f8 7dc4ff 9fe8c5 ffc78a 8fdcf0 8fa9c0'),
    forest: themeOf('12241b dcefe3 8fe0a8 f2d58a ffb48f 9adbd3 8fae9c'),
};

export function codeLines(tokens: CodeToken[]) {
    const lines: CodeToken[][] = [[]];
    for (const token of tokens)
        token.text.split('\n').forEach((text, i) => {
            if (i) lines.push([]);
            if (text) lines.at(-1)?.push({ ...token, text });
        });
    return lines;
}

console.assert(
    codeLines([
        { text: 'a\n\nb', kind: 'comment' },
        { text: ' c', kind: 'plain' },
    ])
        .map((line) => line.length)
        .join() === '1,0,2',
    'tokens split into numbered lines',
);

type CodeValues = Record<string, string | number | boolean | undefined>;
const LEVELS: Record<string, string> = { L: '7%', M: '15%', Q: '25%', H: '30%' };

export type CodeImage = {
    svg: string;
    width: number;
    height: number;
    status: string;
    facts: [string, string][];
};
export type CodeState = { need: string } | { problem: string } | CodeImage;

const escape = (text: string) => text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
const color = (value: unknown, fallback: string) =>
    /^#[0-9a-f]{3,8}$/i.test(String(value)) ? String(value) : fallback;

const columnsOf = (text: string) =>
    [...text].reduce((sum, char) => sum + (/[\u1100-\u115f\u2e80-\uffdc]/.test(char) ? 2 : 1), 0);

const MOST_COLUMNS = 88;

function wrapped(line: CodeToken[], room: number) {
    const rows: CodeToken[][] = [[]];
    let used = 0;
    for (const token of line)
        for (const part of token.text.match(/\s+|[^\s]+/g) ?? []) {
            let rest = part;
            while (rest) {
                const wide = columnsOf(rest);
                if (used + wide > room && used && (wide <= room || used >= room)) {
                    rows.push([]);
                    used = 0;
                    if (!rest.trim()) break;
                }
                let piece = rest;
                while (columnsOf(piece) > room - used && piece.length > 1)
                    piece = piece.slice(0, -1);
                const last = rows.at(-1)?.at(-1);
                if (last?.kind === token.kind) last.text += piece;
                else rows.at(-1)?.push({ ...token, text: piece });
                used += columnsOf(piece);
                rest = rest.slice(piece.length);
            }
        }
    return rows;
}

function codeShot(values: CodeValues): CodeState {
    const source = String(values.source ?? '')
        .replace(/\r\n?/g, '\n')
        .replace(/\t/g, '    ')
        .replace(/\s+$/, '');
    if (!source) return { need: 'Paste some code in the settings' };
    const name = String(values.theme ?? 'light');
    const theme = CODE_THEMES[name] ?? themeOf('ffffff 1f2328 8250df 0a3069 0550ae 116329 59636e');
    const language = String(values.language ?? 'javascript');
    const lines = codeLines(highlightCode(source, language));
    const columns = Math.min(
        MOST_COLUMNS,
        Math.max(44, ...source.split('\n').map((line) => columnsOf(line))),
    );
    const numbered = values.lineNumbers === true || values.lineNumbers === 'true';
    const [cell, row, side, top] = [8.5, 24, 22, 48];
    const gutter = numbered ? (String(lines.length).length + 2) * cell : 0;
    const rows = lines.flatMap((line, at) =>
        wrapped(line, columns).map((tokens, part) => ({
            tokens,
            label: part ? '' : String(at + 1),
        })),
    );
    const width = Math.ceil(side * 2 + gutter + columns * cell);
    const height = top + rows.length * row + 18;
    const text = (x: number, y: number, fill: string, body: string, more = '') =>
        `<text x="${x}" y="${y}" fill="${fill}" xml:space="preserve"${more}>${body}</text>`;
    const body = rows
        .map(({ tokens, label }, i) => {
            const y = top + i * row + 16;
            const spans = tokens
                .map(
                    ({ text: part, kind }) =>
                        `<tspan${kind === 'plain' ? '' : ` fill="${theme[kind]}"`}${kind === 'comment' ? ' font-style="italic"' : ''}>${escape(part)}</tspan>`,
                )
                .join('');
            return `${numbered && label ? text(side + gutter - cell * 2, y, theme.comment, label, ' text-anchor="end"') : ''}${text(side + gutter, y, theme.ink, spans)}`;
        })
        .join('');
    const title = String(values.filename ?? '').trim();
    const small = ' font-size="12" font-family="system-ui, sans-serif"';
    const lights = ['#ff5f57', '#febc2e', '#28c840']
        .map((fill, i) => `<circle cx="${side + 5 + i * 16}" cy="22" r="5" fill="${fill}"/>`)
        .join('');
    return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="ui-monospace, Consolas, Menlo, 'DejaVu Sans Mono', monospace" font-size="14"><rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${theme.back}" stroke="#000000" stroke-opacity="0.12"/>${lights}${title ? text(side + 54, 26, theme.comment, escape(title), small) : ''}${text(width - side, 26, theme.comment, LANGUAGE_NAMES[language] ?? '', `${small} text-anchor="end"`)}${body}</svg>`,
        width,
        height,
        status: `PNG ${width * 2} × ${height * 2} px · SVG scales to any size`,
        facts: [
            ['Lines', String(lines.length)],
            ['PNG', `${width * 2} × ${height * 2} px`],
        ],
    };
}

const within = (value: unknown, least: number, most: number, fallback: number) =>
    Math.min(most, Math.max(least, Math.round(Number(value ?? fallback)) || fallback));

export function qrPayload(values: CodeValues): { text: string } | { need: string } {
    const get = (key: string) => String(values[key] ?? '').trim();
    const type = get('content-type') || 'URL';
    if (type === 'Wi-Fi') {
        const quote = (value: string) => value.replace(/([\\;,:"])/g, '\\$1');
        const security = get('wifi-security') || 'WPA';
        const open = security === 'None';
        if (!get('wifi-ssid')) return { need: 'Type the network’s name' };
        if (!open && !get('wifi-password')) return { need: 'Type the network’s password' };
        return {
            text: `WIFI:T:${open ? 'nopass' : security};S:${quote(get('wifi-ssid'))};${open ? '' : `P:${quote(String(values['wifi-password']))};`}${String(values['wifi-hidden']) === 'true' ? 'H:true;' : ''};`,
        };
    }
    if (type === 'Contact') {
        const clean = (value: string) =>
            value.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
        const name = get('contact-name');
        if (!name) return { need: 'Type the contact’s full name' };
        const parts = name.split(/\s+/);
        const last = parts.length > 1 ? (parts.pop() ?? '') : '';
        return {
            text: [
                'BEGIN:VCARD',
                'VERSION:3.0',
                `N:${clean(last)};${clean(parts.join(' '))};;;`,
                `FN:${clean(name)}`,
                ...[
                    ['ORG', 'contact-organization'],
                    ['TEL', 'contact-phone'],
                    ['EMAIL', 'contact-email'],
                    ['URL', 'contact-website'],
                ].flatMap(([label, key]) => (get(key) ? [`${label}:${clean(get(key))}`] : [])),
                'END:VCARD',
            ].join('\n'),
        };
    }
    if (type === 'Email') {
        if (!get('email-address')) return { need: 'Type the email address' };
        const query = ['subject', 'body']
            .filter((key) => get(`email-${key}`))
            .map((key) => `${key}=${encodeURIComponent(get(`email-${key}`))}`)
            .join('&');
        return { text: `mailto:${get('email-address')}${query ? `?${query}` : ''}` };
    }
    if (type === 'Phone' || type === 'SMS') {
        const number = get('phone-number').replace(/[\s().-]/g, '');
        if (!number) return { need: 'Type the phone number' };
        if (!/^\+?[\d*#]{2,20}$/.test(number))
            return { need: 'Type a phone number such as +1 555 0100' };
        return {
            text:
                type === 'Phone'
                    ? `tel:${number}`
                    : `SMSTO:${number}:${String(values['sms-message'] ?? '')}`,
        };
    }
    if (type === 'Location') {
        const read = (key: string, limit: number) => {
            const value = get(key);
            return value && Math.abs(Number(value)) <= limit ? Number(value) : undefined;
        };
        const latitude = read('latitude', 90);
        const longitude = read('longitude', 180);
        if (latitude === undefined) return { need: 'Type a latitude from −90 to 90' };
        if (longitude === undefined) return { need: 'Type a longitude from −180 to 180' };
        return { text: `geo:${latitude},${longitude}` };
    }
    return get('content')
        ? { text: get('content') }
        : { need: type === 'Text' ? 'Type the text' : 'Type or paste a link' };
}

const FINDER = 7;
const ROUND_LEAST = 4.8;

function alignmentAt(version: number) {
    if (version < 2) return () => false;
    const size = version * 4 + 17;
    const count = Math.floor(version / 7) + 2;
    const step = version === 32 ? 26 : Math.ceil((size - 13) / (2 * count - 2)) * 2;
    const middles = [6, ...Array.from({ length: count - 1 }, (_, i) => size - 7 - i * step)];
    const near = (at: number) => middles.find((middle) => Math.abs(middle - at) <= 2);
    return (row: number, column: number) => {
        const [y, x] = [near(row), near(column)];
        if (y === undefined || x === undefined) return false;
        const edge = size - 7;
        return !((y === 6 && (x === 6 || x === edge)) || (y === edge && x === 6));
    };
}

function roundPath(
    size: number,
    version: number,
    margin: number,
    on: (row: number, column: number) => boolean,
) {
    const eyes = [
        [0, 0],
        [0, size - FINDER],
        [size - FINDER, 0],
    ] as const;
    const inEye = (row: number, column: number) =>
        eyes.some(
            ([top, left]) =>
                row >= top && row < top + FINDER && column >= left && column < left + FINDER,
        );
    const inAlignment = alignmentAt(version);
    let dots = '';
    for (let row = 0; row < size; row++)
        for (let column = 0; column < size; column++)
            if (on(row, column) && !inEye(row, column))
                dots += inAlignment(row, column)
                    ? `M${column + margin} ${row + margin}h1v1h-1z`
                    : `M${column + margin + 0.04} ${row + margin + 0.5}a.46.46 0 1 0 .92 0a.46.46 0 1 0-.92 0`;
    return { dots, eyes: eyes.map(([top, left]) => ({ x: left + margin, y: top + margin })) };
}

function qrImage(values: CodeValues): CodeState {
    const payload = qrPayload(values);
    if ('need' in payload) return payload;
    const level = String(values.level ?? 'M') as 'L' | 'M' | 'Q' | 'H';
    const margin = Math.min(10, Math.max(0, Number(values.margin ?? 2) || 0));
    const { modules, version } = QRCode.create(payload.text, { errorCorrectionLevel: level });
    const span = modules.size + margin * 2;
    const dark = color(values.dark, '#000000');
    const size = Math.min(2048, Math.max(64, Number(values.size) || 320));
    const roundFrom = Math.ceil((span * ROUND_LEAST) / 10) * 10;
    const wantsRound = values.dots === 'Round';
    const round = wantsRound && size >= roundFrom;
    const rounded = roundPath(modules.size, version, margin, (row, column) =>
        Boolean(modules.get(row, column)),
    );
    let path = '';
    for (let row = 0; row < modules.size; row++)
        for (let column = 0; column < modules.size; column++)
            if (modules.get(row, column)) path += `M${column + margin} ${row + margin}h1v1h-1z`;
    return {
        svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${span} ${span}" width="${size}" height="${size}" shape-rendering="${round ? 'geometricPrecision' : 'crispEdges'}"><rect width="${span}" height="${span}" fill="${color(values.light, '#ffffff')}"/><path fill="${dark}" d="${round ? rounded.dots : path}"/>${round ? rounded.eyes.map(({ x, y }) => `<rect x="${x + 0.5}" y="${y + 0.5}" width="6" height="6" rx="1.8" fill="none" stroke="${dark}"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="1" fill="${dark}"/>`).join('') : ''}</svg>`,
        width: size,
        height: size,
        status:
            wantsRound && !round
                ? `Drawn with square dots: round ones need a PNG size of ${roundFrom} px to scan`
                : `PNG ${size} × ${size} px · SVG scales to any size`,
        facts: [
            ['Error correction', `${level} · ${LEVELS[level] ?? ''}`],
            ['Modules', `${modules.size} × ${modules.size}`],
            ['Version', String(version)],
            ['Characters', String([...payload.text].length)],
        ],
    };
}

const BARCODES: Record<string, (value: string) => Bars> = {
    'EAN-13': ean13,
    'EAN-8': ean8,
    'UPC-A': upcA,
    'Code 39': code39,
    'Code 128': code128,
};

export function codeImage(kind: string, values: CodeValues): CodeState {
    try {
        if (kind === 'qr') return qrImage(values);
        if (kind === 'shot') return codeShot(values);
        const format =
            kind === 'ean'
                ? 'EAN-13'
                : kind === 'upc'
                  ? 'UPC-A'
                  : String(values.format ?? 'Code 128');
        const value = String(values.value ?? '').trim();
        if (!value)
            return { need: format.startsWith('Code') ? 'Type the content' : 'Type the digits' };
        const { digits, bits } = (BARCODES[format] ?? code128)(value);
        const labels = values.labels !== 'Hide';
        const bar = within(values.barWidth, 1, 10, 4);
        const tall = within(values.barHeight, 20, 600, 200);
        const quiet = 11;
        const width = (bits.length + quiet * 2) * bar;
        const height = tall + (labels ? 24 : 10) * bar;
        const ink = color(values.dark, '#000000');
        let path = '';
        for (const run of bits.matchAll(/1+/g))
            path += `M${(run.index + quiet) * bar} ${5 * bar}h${run[0].length * bar}v${tall}h-${run[0].length * bar}z`;
        return {
            svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" shape-rendering="crispEdges"><rect width="${width}" height="${height}" fill="${color(values.light, '#ffffff')}"/><path fill="${ink}" d="${path}"/>${labels ? `<text x="${width / 2}" y="${tall + 18 * bar}" text-anchor="middle" font-size="${10 * bar}" fill="${ink}" font-family="monospace" xml:space="preserve">${escape(digits)}</text>` : ''}</svg>`,
            width,
            height,
            status: format.startsWith('Code')
                ? `${digits.length} ${digits.length === 1 ? 'character' : 'characters'}`
                : `${digits} · check digit ${digits.slice(-1)}`,
            facts: [
                ['Format', format],
                ['Content', digits],
                ['PNG', `${width} × ${height} px`],
            ],
        };
    } catch (error) {
        const detail = error instanceof Error ? error.message : '';
        return {
            problem: /too big|amount of data/i.test(detail)
                ? 'This is too much for one QR code. Shorten it, or choose a lower level.'
                : detail,
        };
    }
}

console.assert(
    wrapped([{ text: 'aa bbb cccccccc', kind: 'plain' }], 6)
        .map((row) => row.map((token) => token.text).join(''))
        .join('|') === 'aa bbb|cccccc|cc',
    'long code wraps at spaces, then inside words',
);
const shot = codeImage('shot', { source: 'a < b\n\n// "c"', language: 'text', lineNumbers: true });
console.assert(
    'svg' in shot &&
        shot.svg.includes('a &#60; b') &&
        shot.svg.split('text-anchor="end"').length === 5,
    'code is escaped and every line is numbered',
);
const wide = codeImage('ean', {
    value: '400638133393',
    barWidth: 2,
    barHeight: 100,
    dark: '#112233',
});
console.assert(
    'svg' in wide &&
        wide.width === 234 &&
        wide.height === 148 &&
        wide.svg.includes('fill="#112233"'),
    'a barcode follows its bar size and color',
);
const dotted = codeImage('qr', { content: 'a', dots: 'Round' });
console.assert(
    'svg' in dotted && dotted.svg.split('stroke=').length === 4,
    'round dots keep three corner squares',
);
const packed = { content: 'abc123XYZ-'.repeat(47), dots: 'Round' };
const [small, large] = [codeImage('qr', packed), codeImage('qr', { ...packed, size: 640 })];
console.assert(
    'svg' in small &&
        !small.svg.includes('stroke=') &&
        small.status.startsWith('Drawn with square') &&
        'svg' in large &&
        large.svg.includes('stroke='),
    'round dots too small to scan are drawn square, and the status says so',
);
console.assert('need' in codeImage('qr', {}), 'an empty QR code asks for its content');
console.assert(
    'problem' in codeImage('ean', { value: '123' }) &&
        'problem' in codeImage('ean', { value: '4006381333932' }),
    'a short number and a wrong check digit are reported',
);
console.assert(
    JSON.stringify(
        qrPayload({ 'content-type': 'Wi-Fi', 'wifi-ssid': 'a;b', 'wifi-password': 'p:1' }),
    ) === JSON.stringify({ text: 'WIFI:T:WPA;S:a\\;b;P:p\\:1;;' }),
    'Wi-Fi names are escaped',
);
console.assert(
    JSON.stringify([
        qrPayload({ 'content-type': 'SMS', 'phone-number': '+1 (555) 0100', 'sms-message': 'Hi' }),
        qrPayload({ 'content-type': 'Location', latitude: '51.5', longitude: '-0.12' }),
    ]) === JSON.stringify([{ text: 'SMSTO:+15550100:Hi' }, { text: 'geo:51.5,-0.12' }]) &&
        'need' in qrPayload({ 'content-type': 'Location', latitude: '91', longitude: '0' }),
    'messages and places are written the way phones read them',
);
