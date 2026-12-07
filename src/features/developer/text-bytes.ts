import { MORSE_MAP } from '@/features/json/engine/encode/fancy-styles';
import { base32Decode, base32Encode } from '@/features/security/totp';

const encoder = new TextEncoder();
const hex = (value: number, width = 2) => value.toString(16).toUpperCase().padStart(width, '0');

function asText(bytes: Uint8Array) {
    try {
        return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    } catch {
        throw new Error('These bytes are not valid UTF-8 text.');
    }
}

export function convertBytes(input: string, base: 2 | 8 | 10 | 16, decode: boolean) {
    if (!decode) {
        const width = base === 2 ? 8 : base === 8 ? 3 : base === 16 ? 2 : 1;
        return Array.from(encoder.encode(input), (byte) =>
            byte.toString(base).toUpperCase().padStart(width, '0'),
        ).join(' ');
    }
    const values = input
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean);
    const digits = {
        2: /^(?:0b)?[01]{1,8}$/i,
        8: /^(?:0o)?[0-7]{1,3}$/i,
        10: /^\d{1,3}$/,
        16: /^(?:0x)?[\da-f]{1,2}$/i,
    };
    const clean =
        values.length === 1
            ? values[0].replace(base === 16 ? /^0x/i : base === 2 ? /^0b/i : /^$/, '')
            : '';
    const step = base === 16 ? 2 : base === 2 ? 8 : 0;
    const groups =
        step && clean.length > step && clean.length % step === 0
            ? Array.from({ length: clean.length / step }, (_, index) =>
                  clean.slice(index * step, (index + 1) * step),
              )
            : values;
    return asText(
        Uint8Array.from(groups, (token) => {
            if (!digits[base].test(token)) throw new Error('Invalid byte: ' + token);
            const prefix = base === 16 ? /^0x/i : base === 8 ? /^0o/i : base === 2 ? /^0b/i : /^$/;
            const value = Number.parseInt(token.replace(prefix, ''), base);
            if (value > 255) throw new Error('Byte values must be between 0 and 255.');
            return value;
        }),
    );
}

const scalar = (value: number) => {
    if (value > 0x10ffff || (value >= 0xd800 && value <= 0xdfff))
        throw new Error('Use a Unicode scalar value from U+0000 through U+10FFFF.');
    return String.fromCodePoint(value);
};

export function unicodePoints(input: string, decode: boolean) {
    if (!decode)
        return Array.from(input, (character) => 'U+' + hex(character.codePointAt(0)!, 4)).join(' ');
    return input
        .trim()
        .split(/[\s,]+/)
        .filter(Boolean)
        .map((token) => {
            if (!/^(?:U\+|0x)?[\da-f]{1,6}$/i.test(token))
                throw new Error('Invalid code point: ' + token);
            return scalar(Number.parseInt(token.replace(/^(?:U\+|0x)/i, ''), 16));
        })
        .join('');
}

export function unicodeEscapes(input: string, decode: boolean) {
    if (!decode)
        return input
            .split('')
            .map((character) => '\\u' + hex(character.charCodeAt(0), 4))
            .join('');
    return input.replace(
        /\\(\\|u\{([\da-f]{1,6})\}|u([\da-f]{4})|x([\da-f]{2})|[ux])/gi,
        (_, token: string, point?: string, unit?: string, byte?: string) => {
            if (token === '\\') return '\\';
            if (point) return scalar(Number.parseInt(point, 16));
            if (unit || byte) return String.fromCharCode(Number.parseInt(unit ?? byte ?? '', 16));
            throw new Error('Use a complete Unicode escape, such as \\u0041 or \\u{1F600}.');
        },
    );
}

export function base32(input: string, decode: boolean) {
    if (!decode) {
        const output = base32Encode(encoder.encode(input));
        return output.padEnd(Math.ceil(output.length / 8) * 8, '=');
    }
    const clean = input.replace(/\s/g, '').toUpperCase();
    if (!clean) return '';
    const compact = clean.replace(/=+$/, '');
    if (
        !/^[A-Z2-7]+={0,6}$/.test(clean) ||
        (clean !== compact && clean !== compact.padEnd(Math.ceil(compact.length / 8) * 8, '='))
    )
        throw new Error('Use Base32 letters A–Z and 2–7 with optional RFC 4648 padding.');
    const bytes = base32Decode(compact);
    if (base32Encode(bytes) !== compact) throw new Error('Invalid Base32 length or trailing bits.');
    return asText(bytes);
}

export const rot13 = (input: string) =>
    input.replace(/[A-Za-z]/g, (character) => {
        const code = character.charCodeAt(0);
        const base = code < 97 ? 65 : 97;
        return String.fromCharCode(base + ((code - base + 13) % 26));
    });

const morseTokens = {
    ...MORSE_MAP,
    '.': '.-.-.-',
    ',': '--..--',
    '?': '..--..',
    "'": '.----.',
    '!': '-.-.--',
    '/': '-..-.',
    '(': '-.--.',
    ')': '-.--.-',
    '&': '.-...',
    ':': '---...',
    ';': '-.-.-.',
    '=': '-...-',
    '+': '.-.-.',
    '-': '-....-',
    _: '..--.-',
    '"': '.-..-.',
    $: '...-..-',
    '@': '.--.-.',
};
const fromMorse = new Map(
    Object.entries(morseTokens).map(([character, token]) => [token, character.toUpperCase()]),
);
export function morse(input: string, decode: boolean) {
    if (!decode)
        return input
            .trim()
            .split(/\s+/)
            .map((word) =>
                Array.from(word.toLowerCase(), (character) => {
                    const token = (morseTokens as Record<string, string>)[character];
                    if (!token || !Object.hasOwn(morseTokens, character))
                        throw new Error('No Morse code for ' + character + '.');
                    return token;
                }).join(' '),
            )
            .join(' / ');
    return input
        .trim()
        .replaceAll('·', '.')
        .replace(/[–—]/g, '-')
        .split(/\s*\/\s*|\s{3,}/)
        .map((word) =>
            word
                .trim()
                .split(/\s+/)
                .filter(Boolean)
                .map((token) => {
                    const character = fromMorse.get(token);
                    if (!character) throw new Error('Unknown Morse sequence: ' + token);
                    return character;
                })
                .join(''),
        )
        .join(' ');
}
