import { DEV_XFORM_TOOLS } from '@/components/page-types/dev-xform-tools';
import {
    AES_ROUNDS,
    CIPHER_NAMES,
    OPENSSL_ROUNDS,
    sealedCipher,
    sealedLength,
} from '@/lib/aes-text';
import type { Get } from '@/lib/csv-table';
import type { Conversion } from '@/lib/data-convert';
import { LANGUAGE_NAMES, SAMPLE_REQUEST, snippet } from '@/lib/http-snippet';
import { optimizeSvg, SAMPLE_EXPORT } from '@/lib/svg-optimize';

const text = (value: unknown) => (value === undefined || value === null ? '' : String(value));
const utf8 = (value: string) => new TextEncoder().encode(value);
const sizeOf = (value: string) => `UTF-8 · ${utf8(value).length.toLocaleString('en-GB')} B`;
const sample = (id: string) => DEV_XFORM_TOOLS[id];

function indentOf(get: Get) {
    const value = Math.round(Number(get('indent') ?? 2));
    return Number.isFinite(value) ? Math.min(8, Math.max(0, value)) : 2;
}

export function reindent(lines: string[], indent: number) {
    return lines.map((line) => {
        const lead = line.length - line.trimStart().length;
        return ' '.repeat((lead / 2) * indent) + line.trimStart();
    });
}

function base(
    id: string,
    from: string[],
    to: string[],
    valid?: string,
    detail?: string,
): Conversion {
    const tool = sample(id);
    return {
        from,
        to,
        valid: valid ?? tool?.valid ?? 'Done',
        detail: detail ?? tool?.detail ?? '',
        size: sizeOf(from.join('\n')),
        input: tool?.input,
        output: tool?.output,
    };
}

function formatted(id: string, label: string, yaml = false) {
    return (get: Get) => {
        const tool = sample(id);
        const indent = indentOf(get);
        return base(
            id,
            tool?.from ?? [],
            yaml
                ? (tool?.to ?? []).map((line) =>
                      line.startsWith('    ')
                          ? ' '.repeat(indent + 2) + line.trimStart()
                          : (reindent([line], indent)[0] ?? line),
                  )
                : reindent(tool?.to ?? [], indent),
            tool?.valid,
            indent ? `Indented with ${indent} spaces · ${label}` : `No indent · ${label}`,
        );
    };
}

const unwrapped = (id: string) => () => {
    const tool = sample(id);
    return base(id, tool?.from ?? [], tool?.to ?? []);
};

const base64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes: Uint8Array) {
    let bits = '';
    for (const byte of bytes) bits += byte.toString(2).padStart(8, '0');
    let out = '';
    for (let at = 0; at < bits.length; at += 5)
        out += BASE32[parseInt(bits.slice(at, at + 5).padEnd(5, '0'), 2)];
    return out.padEnd(Math.ceil(out.length / 8) * 8, '=');
}

const MORSE: Record<string, string> = {
    A: '.-',
    B: '-...',
    C: '-.-.',
    D: '-..',
    E: '.',
    F: '..-.',
    G: '--.',
    H: '....',
    I: '..',
    J: '.---',
    K: '-.-',
    L: '.-..',
    M: '--',
    N: '-.',
    O: '---',
    P: '.--.',
    Q: '--.-',
    R: '.-.',
    S: '...',
    T: '-',
    U: '..-',
    V: '...-',
    W: '.--',
    X: '-..-',
    Y: '-.--',
    Z: '--..',
};

const ENCODERS: Record<string, (value: string) => string> = {
    'text-to-binary': (value) =>
        [...utf8(value)].map((byte) => byte.toString(2).padStart(8, '0')).join(' '),
    'text-to-ascii': (value) => [...value].map((char) => char.codePointAt(0)).join(' '),
    'text-to-octal': (value) =>
        [...utf8(value)].map((byte) => byte.toString(8).padStart(3, '0')).join(' '),
    'unicode-escape-converter': (value) =>
        [...value]
            .map((char) =>
                /[\x20-\x7e]/.test(char)
                    ? char
                    : [...Array(char.length).keys()]
                          .map(
                              (index) =>
                                  `\\u${char.charCodeAt(index).toString(16).toUpperCase().padStart(4, '0')}`,
                          )
                          .join(''),
            )
            .join(''),
    'text-to-code-points': (value) =>
        [...value]
            .map(
                (char) =>
                    `U+${(char.codePointAt(0) ?? 0).toString(16).toUpperCase().padStart(4, '0')}`,
            )
            .join(' '),
    base32: (value) => base32(utf8(value)),
    'morse-code-translator': (value) =>
        value
            .toUpperCase()
            .split(/\s+/)
            .map((word) =>
                [...word]
                    .map((char) => MORSE[char] ?? '')
                    .filter(Boolean)
                    .join(' '),
            )
            .join(' / '),
};

function twoWay(id: string, encode: (value: string) => string) {
    return (get: Get) => {
        const tool = sample(id);
        const plain = (tool?.from ?? []).join('\n');
        const coded = encode(plain);
        const decode =
            text(get('direction') ?? get('mode')) === 'Decode' || text(get('mode')) === 'Unescape';
        return {
            ...base(
                id,
                [decode ? coded : plain],
                [decode ? plain : coded],
                decode ? `Decoded · ${[...plain].length} characters` : tool?.valid,
                decode ? `${tool?.output} → ${tool?.input}` : `${tool?.input} → ${tool?.output}`,
            ),
            input: decode ? tool?.output : tool?.input,
            output: decode ? tool?.input : tool?.output,
        };
    };
}

const NAMED: Record<string, string> = {
    '&': 'amp',
    '<': 'lt',
    '>': 'gt',
    '"': 'quot',
    "'": 'apos',
    '—': 'mdash',
};

export function htmlEncode(value: string, mode: string) {
    return [...value]
        .map((char) => {
            if (!(char in NAMED) && /[\x20-\x7e]/.test(char)) return char;
            const code = char.codePointAt(0) ?? 0;
            if (mode === 'Decimal') return `&#${code};`;
            if (mode === 'Hex') return `&#x${code.toString(16).toUpperCase()};`;
            return NAMED[char] ? `&${NAMED[char]};` : `&#${code};`;
        })
        .join('');
}

const SQL_KEYWORDS =
    /\b(select|from|join|on|as|sum|where|group by|order by|desc|asc|limit|and|or)\b/gi;

const DIALECTS: Record<string, string> = {
    sql: 'Standard SQL',
    postgresql: 'PostgreSQL',
    mysql: 'MySQL',
    mariadb: 'MariaDB',
    sqlite: 'SQLite',
    tsql: 'SQL Server (T-SQL)',
    plsql: 'Oracle PL/SQL',
    bigquery: 'BigQuery',
    snowflake: 'Snowflake',
    redshift: 'Redshift',
    duckdb: 'DuckDB',
};

function keywordCase(line: string, mode: string) {
    if (mode === 'preserve') return line;
    return line.replace(SQL_KEYWORDS, (word) =>
        mode === 'lower' ? word.toLowerCase() : word.toUpperCase(),
    );
}

const TRACKING = /^(utm_.*|fbclid|gclid|msclkid|mc_eid|ref)$/;

export function cleanUrl(source: string, all: boolean, fragment: boolean, only = TRACKING) {
    const url = new URL(source);
    const removed = [...url.searchParams.keys()].filter((name) => all || only.test(name));
    for (const name of removed) url.searchParams.delete(name);
    if (fragment) url.hash = '';
    return { url: url.toString(), removed: removed.length };
}

const CRC_PRESETS: Record<string, CrcPreset> = {
    'CRC-8/SMBUS': { width: 8, poly: 0x07, init: 0, reflected: false, xorout: 0 },
    'CRC-16/ARC': { width: 16, poly: 0x8005, init: 0, reflected: true, xorout: 0 },
    'CRC-16/MODBUS': { width: 16, poly: 0x8005, init: 0xffff, reflected: true, xorout: 0 },
    'CRC-16/CCITT-FALSE': { width: 16, poly: 0x1021, init: 0xffff, reflected: false, xorout: 0 },
    'CRC-32/ISO-HDLC': {
        width: 32,
        poly: 0x04c11db7,
        init: 0xffffffff,
        reflected: true,
        xorout: 0xffffffff,
    },
    'CRC-32C': {
        width: 32,
        poly: 0x1edc6f41,
        init: 0xffffffff,
        reflected: true,
        xorout: 0xffffffff,
    },
};

type CrcPreset = { width: number; poly: number; init: number; reflected: boolean; xorout: number };

const reflect = (value: number, width: number) => {
    let out = 0;
    for (let bit = 0; bit < width; bit++) if ((value >>> bit) & 1) out |= 1 << (width - 1 - bit);
    return out >>> 0;
};

function crc(bytes: Uint8Array, preset: CrcPreset) {
    const { width, poly, init, reflected, xorout } = preset;
    const mask = width === 32 ? 0xffffffff : (1 << width) - 1;
    const top = 2 ** (width - 1);
    const reversed = reflect(poly, width);
    let value = init >>> 0;
    for (const byte of bytes) {
        if (reflected) {
            value = (value ^ byte) >>> 0;
            for (let bit = 0; bit < 8; bit++)
                value = value & 1 ? ((value >>> 1) ^ reversed) >>> 0 : value >>> 1;
        } else {
            value = (value ^ (byte << (width - 8))) >>> 0;
            for (let bit = 0; bit < 8; bit++)
                value = (value & top ? ((value << 1) ^ poly) & mask : (value << 1) & mask) >>> 0;
        }
    }
    return ((value ^ xorout) & mask) >>> 0;
}

const hexBytes = (bytes: Uint8Array) =>
    [...bytes].map((byte) => byte.toString(16).toUpperCase().padStart(2, '0')).join(' ');

const hexDigits = (value: number, width: number) =>
    value
        .toString(16)
        .toUpperCase()
        .padStart(width / 4, '0');

const RUNS: Record<string, (get: Get) => Conversion> = {
    checksum: (get) => {
        const plain = (sample('checksum')?.from ?? []).join('\n');
        const bytes = utf8(plain);
        const name = text(get('preset')) || 'CRC-32/ISO-HDLC';
        const preset = CRC_PRESETS[name] ?? CRC_PRESETS['CRC-32/ISO-HDLC'];
        const asHex = text(get('encoding')) === 'hex';
        if (!preset) return base('checksum', [plain], []);
        const value = crc(bytes, preset);
        return {
            ...base(
                'checksum',
                [asHex ? hexBytes(bytes) : plain],
                [`Hex      ${hexDigits(value, preset.width)}`, `Decimal  ${value}`],
                name,
                `Poly 0x${hexDigits(preset.poly, preset.width)} · ${preset.reflected ? 'reflected' : 'not reflected'} · xorout 0x${hexDigits(preset.xorout, preset.width)}`,
            ),
            input: asHex ? 'Hex bytes' : 'Text',
            size: `${asHex ? 'Hex' : 'UTF-8'} · ${bytes.length} B`,
        };
    },
    'asn-1-inspector': (get) => {
        const tool = sample('asn-1-inspector');
        const hex = (tool?.from ?? []).join(' ');
        const bytes = Uint8Array.from(hex.split(/\s+/).map((pair) => parseInt(pair, 16)));
        const format = text(get('format')) || 'hex';
        const from =
            format === 'base64'
                ? [base64(bytes)]
                : format === 'pem'
                  ? [
                        '-----BEGIN ALGORITHM IDENTIFIER-----',
                        base64(bytes),
                        '-----END ALGORITHM IDENTIFIER-----',
                    ]
                  : [hex];
        return {
            ...base(
                'asn-1-inspector',
                from,
                tool?.to ?? [],
                'Valid DER',
                `Input read as ${format === 'pem' ? 'PEM' : format === 'base64' ? 'Base64' : 'hex'}`,
            ),
            input: format === 'pem' ? 'PEM' : format === 'base64' ? 'DER (Base64)' : 'DER (hex)',
            size: `DER · ${bytes.length} B`,
        };
    },
    'svg-optimizer': (get) => {
        const svg = text(get('svg')).trim() || SAMPLE_EXPORT;
        const on = (key: string) => get(key) !== false;
        const removed = (
            [
                ['comments', 'comments'],
                ['metadata', 'metadata'],
                ['editor-data', 'editor data'],
                ['empty-groups', 'empty groups'],
                ['xml-declaration', 'XML declaration'],
                ['doctype', 'doctype'],
            ] as const
        )
            .filter(([key]) => on(key))
            .map(([, label]) => label);
        const precision = Number(get('precision') ?? 2);
        const to = optimizeSvg(svg, {
            precision: Number.isFinite(precision) ? precision : 2,
            beautify: get('beautify') === true,
            comments: on('comments'),
            metadata: on('metadata'),
            editorData: on('editor-data'),
            emptyGroups: on('empty-groups'),
            xmlDeclaration: on('xml-declaration'),
            doctype: on('doctype'),
        });
        const before = utf8(svg).length;
        const after = utf8(to.join('\n')).length;
        if (!/<svg[\s>]/.test(svg))
            return base(
                'svg-optimizer',
                svg.split('\n'),
                [],
                'Not SVG',
                'There is no <svg> element',
            );
        return base(
            'svg-optimizer',
            svg.split('\n'),
            to,
            `${Math.max(0, Math.round((1 - after / before) * 100))}% smaller · ${after.toLocaleString('en-GB')} B`,
            `${removed.length ? 'Removed ' + removed.join(', ') : 'Nothing removed'} · ${Number.isFinite(precision) ? precision : 2} decimals`,
        );
    },
    'encrypt-text': (get) => {
        const plain = (sample('encrypt-text')?.from ?? []).join('\n');
        const cipher = (text(get('cipher')) || 'gcm').toLowerCase();
        const password = text(get('password'));
        const name = CIPHER_NAMES[cipher] ?? cipher;
        return {
            ...base(
                'encrypt-text',
                [plain],
                password ? [] : ['Enter a password in the settings to encrypt the text.'],
                `${name} · new salt and IV each time`,
                cipher === 'openssl'
                    ? `Salted__ format · PBKDF2-SHA256, ${OPENSSL_ROUNDS.toLocaleString('en')} rounds`
                    : `Key from the password with PBKDF2-SHA256, ${AES_ROUNDS.toLocaleString('en')} rounds`,
            ),
            size: `Base64 · ${Math.ceil(sealedLength(plain, cipher) / 3) * 4} B`,
            secret: password ? { mode: 'encrypt', text: plain, password, cipher } : undefined,
        };
    },
    'decrypt-text': (get) => {
        const sealed = (sample('decrypt-text')?.from ?? []).join('');
        const cipher = sealedCipher(sealed);
        const password = text(get('password'));
        return {
            ...base(
                'decrypt-text',
                [sealed],
                password ? [] : ['Enter the password in the settings to decrypt the text.'],
                cipher
                    ? `${CIPHER_NAMES[cipher] ?? cipher} · read from the text`
                    : 'Unknown format',
                'This sample was encrypted with the password “north gate”',
            ),
            size: `Base64 · ${sealed.length} B`,
            secret:
                password && cipher
                    ? { mode: 'decrypt', text: sealed, password, cipher }
                    : undefined,
        };
    },
    'base64-encoder': (get) => {
        const tool = sample('base64-encoder');
        const plain = (tool?.from ?? []).join('\n');
        const safe = get('urlSafe') === true;
        const standard = base64(utf8(plain));
        const out = safe
            ? standard.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
            : standard;
        return base(
            'base64-encoder',
            [plain],
            [out],
            `${utf8(plain).length} bytes → ${out.length} characters`,
            safe ? 'URL-safe alphabet (- and _) · no padding' : 'Standard alphabet · padded with =',
        );
    },
    'url-encoder': (get) => {
        const plain = (sample('url-encoder')?.from ?? []).join('\n');
        const full = text(get('mode')) === 'Full URL';
        const out = full ? encodeURI(plain) : encodeURIComponent(plain);
        return base(
            'url-encoder',
            [plain],
            [out],
            `${(out.match(/%[0-9A-F]{2}/g) ?? []).length} escapes`,
            full
                ? 'Full URL mode: :/?&= are kept so the link still works'
                : 'Component mode: every reserved character is escaped',
        );
    },
    'html-encoder': (get) => {
        const plain = (sample('html-encoder')?.from ?? []).join('\n');
        const mode = text(get('mode')) || 'Named';
        const out = htmlEncode(plain, mode);
        return base(
            'html-encoder',
            [plain],
            [out],
            `${(out.match(/&[^;]+;/g) ?? []).length} characters escaped`,
            mode === 'Named' ? 'Named entities where they exist' : `${mode} character references`,
        );
    },
    'sql-formatter': (get) => {
        const tool = sample('sql-formatter');
        const mode = text(get('keywordCase')) || 'upper';
        const indent = indentOf(get);
        const dialect = DIALECTS[text(get('dialect')) || 'sql'] ?? 'Standard SQL';
        return base(
            'sql-formatter',
            tool?.from ?? [],
            reindent(tool?.to ?? [], indent).map((line) => keywordCase(line, mode)),
            `1 statement · ${dialect}`,
            `Keywords ${mode === 'preserve' ? 'as typed' : `in ${mode} case`} · ${indent ? `${indent}-space indent` : 'no indent'}`,
        );
    },
    'sql-minifier': (get) => {
        const tool = sample('sql-minifier');
        const dialect = DIALECTS[text(get('dialect')) || 'sql'] ?? 'Standard SQL';
        const out = (tool?.to ?? []).join('\n');
        return base(
            'sql-minifier',
            tool?.from ?? [],
            tool?.to ?? [],
            `1 statement · ${dialect}`,
            `${utf8((tool?.from ?? []).join('\n')).length} B → ${utf8(out).length} B`,
        );
    },
    'yaml-formatter': formatted('yaml-formatter', 'flow lists expanded', true),
    'xml-formatter': formatted('xml-formatter', '7 elements'),
    'html-formatter': formatted('html-formatter', 'inline tags kept on their line'),
    'css-formatter': formatted('css-formatter', '3 rules · 1 media query'),
    'javascript-formatter': formatted('javascript-formatter', 'semicolons added'),
    'graphql-formatter': formatted('graphql-formatter', '1 operation'),
    'xml-validator': unwrapped('xml-validator'),
    'html-minifier': unwrapped('html-minifier'),
    'css-minifier': unwrapped('css-minifier'),
    ...Object.fromEntries(Object.entries(ENCODERS).map(([id, encode]) => [id, twoWay(id, encode)])),
    'regex-escape': twoWay('regex-escape', (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')),
    'url-cleaner': (get) => {
        const source = (sample('url-cleaner')?.from ?? []).join('');
        const all = get('allParams') === true;
        const fragment = get('removeFragment') === true;
        const clean = cleanUrl(source, all, fragment);
        return base(
            'url-cleaner',
            [source],
            [clean.url],
            `${clean.removed} ${all ? '' : 'tracking '}parameters removed`,
            [
                all ? 'Every query parameter removed' : 'Only tracking parameters removed',
                fragment ? 'fragment removed' : 'fragment kept',
            ].join(' · '),
        );
    },
    'curl-converter': (get) => {
        const language = text(get('language')) || 'fetch';
        const out = snippet(language, SAMPLE_REQUEST, get('rustAsync') === true);
        const name = LANGUAGE_NAMES[language] ?? language;
        return {
            ...base(
                'curl-converter',
                sample('curl-converter')?.from ?? [],
                out,
                `Parsed · ${SAMPLE_REQUEST.method} with ${SAMPLE_REQUEST.headers.length} headers`,
                `Written as ${name}`,
            ),
            output: name,
        };
    },
    'github-url-parser': (get) => {
        const tool = sample('github-url-parser');
        const ref = text(get('ref')).trim() || 'canary';
        const path = 'packages/next/src/server/config.ts';
        return base(
            'github-url-parser',
            tool?.from ?? [],
            [
                'owner     vercel',
                'repo      next.js',
                'kind      file (blob)',
                `ref       ${ref}`,
                `path      ${path}`,
                'lines     120–140',
                `raw       https://raw.githubusercontent.com/vercel/next.js/${encodeURI(ref)}/${path}`,
                `link      https://github.com/vercel/next.js/blob/${encodeURI(ref)}/${path}#L120-L140`,
                'clone     git clone https://github.com/vercel/next.js.git',
            ],
            'Recognised · file link',
            ref === 'canary' ? 'Ref from the link' : `Ref replaced with ${ref}`,
        );
    },
    'env-files': (get) => {
        const tool = sample('env-files');
        const show = get('include-the-values') === true;
        const values: Record<string, string> = {
            API_URL: 'https://api.example.com',
            API_KEY: 'sk_live_••••',
            PORT: '3000',
            DEBUG: 'true',
            EMPTY: '',
        };
        const out = (tool?.to ?? []).map((line) => {
            const name = line.match(/^[✓⚠] (\w+)/)?.[1];
            return show && name && values[name] ? `${line}  = ${values[name]}` : line;
        });
        return base(
            'env-files',
            tool?.from ?? [],
            out,
            tool?.valid,
            show ? 'Values shown · secrets stay masked' : 'Keys only · values hidden',
        );
    },
    'msgpack-cbor-protobuf': (get) => {
        const tool = sample('msgpack-cbor-protobuf');
        const hex = (tool?.from ?? []).join(' ');
        const bytes = Uint8Array.from(hex.split(/\s+/).map((pair) => parseInt(pair, 16)));
        const as = text(get('as')) || 'auto';
        const shown = as === 'base64' ? base64(bytes) : hex;
        return {
            ...base(
                'msgpack-cbor-protobuf',
                [shown],
                tool?.to ?? [],
                `MessagePack · ${bytes.length} bytes`,
                as === 'auto'
                    ? 'Input read as hex (detected)'
                    : `Input read as ${as === 'hex' ? 'hex' : 'Base64'}`,
            ),
            input: as === 'base64' ? 'MessagePack (Base64)' : 'MessagePack (hex)',
        };
    },
};

export function devConvert(id: string, get: Get) {
    return RUNS[id]?.(get);
}

const get = (values: Record<string, unknown>) => (key: string) => values[key];
console.assert(base32(utf8('Hi Ada')) === 'JBUSAQLEME======', 'base32');
console.assert(
    ENCODERS['morse-code-translator']?.('SOS ADA') === '... --- ... / .- -.. .-',
    'morse',
);
console.assert(ENCODERS['unicode-escape-converter']?.('é😀') === '\\u00E9\\uD83D\\uDE00', 'escape');
console.assert(htmlEncode('<&>', 'Hex') === '&#x3C;&#x26;&#x3E;', 'hex entities');
console.assert(
    devConvert('yaml-formatter', get({ indent: 4 }))?.to[4] === '      value: "8080"',
    'yaml list items keep their keys aligned',
);
console.assert(reindent(['a', '  b', '    c'], 4).join('|') === 'a|    b|        c', 'reindent');
console.assert(
    devConvert('text-to-binary', get({ direction: 'Decode' }))?.to[0] === 'Hi Ada',
    'decode swaps',
);
console.assert(
    cleanUrl('https://a.b/?utm_source=x&id=1#c', false, true).url === 'https://a.b/?id=1',
    'url cleaner',
);
console.assert(
    Object.entries({
        'CRC-8/SMBUS': 0xf4,
        'CRC-16/ARC': 0xbb3d,
        'CRC-16/MODBUS': 0x4b37,
        'CRC-16/CCITT-FALSE': 0x29b1,
        'CRC-32/ISO-HDLC': 0xcbf43926,
        'CRC-32C': 0xe3069283,
    }).every(([name, check]) => {
        const preset = CRC_PRESETS[name];
        return preset !== undefined && crc(utf8('123456789'), preset) === check;
    }),
    'CRC check values',
);
