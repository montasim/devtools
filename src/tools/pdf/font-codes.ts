import {
    decodePDFRawStream,
    PDFArray,
    PDFDict,
    PDFName,
    PDFNumber,
    PDFRawStream,
    StandardFontEmbedder,
    StandardFonts,
    type PDFObject,
} from 'pdf-lib';

import { latin } from '@/tools/pdf/content';
import { standardFont } from '@/tools/pdf/standard-font';

export type FontCodes = {
    dict: PDFDict;
    name: string;
    wide: boolean;
    bold: boolean;
    italic: boolean;
    standard: StandardFonts;
    width: (code: number) => number;
    text: (code: number) => string;
    codeOf: (char: string) => number | undefined;
    used: Set<number>;
};

const key = (name: string) => PDFName.of(name);
const dictAt = (dict: PDFDict | undefined, name: string) => {
    const value = dict?.lookup(key(name));
    return value instanceof PDFDict ? value : undefined;
};
const numberAt = (dict: PDFDict | undefined, name: string) => {
    const value = dict?.lookup(key(name));
    return value instanceof PDFNumber ? value.asNumber() : undefined;
};
const nameOf = (value: PDFObject | undefined) =>
    value instanceof PDFName ? value.decodeText() : '';

const wordOf = (hex: string) =>
    String.fromCharCode(
        ...(hex.match(/.{1,4}/g) ?? []).map((part) => Number.parseInt(part.padEnd(4, '0'), 16)),
    );

export function readCMap(source: string) {
    const map = new Map<number, string>();
    for (const [, body = ''] of source.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))
        for (const [, from = '', to = ''] of body.matchAll(/<([\da-f\s]+)>\s*<([\da-f\s]*)>/gi))
            map.set(Number.parseInt(from.replace(/\s/g, ''), 16), wordOf(to.replace(/\s/g, '')));
    for (const [, body = ''] of source.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))
        for (const [, low = '', high = '', to, list] of body.matchAll(
            /<([\da-f]+)>\s*<([\da-f]+)>\s*(?:<([\da-f\s]*)>|\[([^\]]*)\])/gi,
        )) {
            const start = Number.parseInt(low, 16);
            const end = Math.min(Number.parseInt(high, 16), start + 65_535);
            if (list !== undefined)
                [...list.matchAll(/<([\da-f]*)>/gi)].forEach(([, hex = ''], index) =>
                    map.set(start + index, wordOf(hex)),
                );
            else if (to) {
                const text = wordOf(to.replace(/\s/g, ''));
                const last = text.charCodeAt(text.length - 1);
                for (let code = start; code <= end; code++)
                    map.set(code, text.slice(0, -1) + String.fromCharCode(last + code - start));
            }
        }
    return map;
}

let names: Map<string, string> | undefined;

function glyphNames() {
    if (names) return names;
    names = new Map();
    for (const font of [StandardFonts.Helvetica, StandardFonts.Symbol]) {
        const { encoding } = StandardFontEmbedder.for(
            font as unknown as Parameters<typeof StandardFontEmbedder.for>[0],
        );
        for (const point of encoding.supportedCodePoints) {
            const { name } = encoding.encodeUnicodeCodePoint(point);
            if (!names.has(name)) names.set(name, String.fromCodePoint(point));
        }
    }
    for (const [name, text] of [
        ['fi', 'fi'],
        ['fl', 'fl'],
        ['ff', 'ff'],
        ['ffi', 'ffi'],
        ['ffl', 'ffl'],
    ])
        names.set(name, text);
    return names;
}

export function glyphText(name: string) {
    const known = glyphNames().get(name.split('.')[0] ?? '');
    if (known) return known;
    const code = /^(?:uni|u)([\dA-F]{4,6})$/i.exec(name)?.[1];
    return code ? String.fromCodePoint(Number.parseInt(code, 16)) : '';
}

export function simpleTexts(encoding: PDFObject | undefined) {
    const base =
        encoding instanceof PDFDict
            ? nameOf(encoding.lookup(key('BaseEncoding')))
            : nameOf(encoding);
    const decoder = new TextDecoder(base === 'MacRomanEncoding' ? 'macintosh' : 'windows-1252');
    const texts = Array.from({ length: 256 }, (_, code) =>
        code < 32 ? '' : decoder.decode(Uint8Array.of(code)),
    );
    if (!base) {
        texts[39] = '’';
        texts[96] = '‘';
    }
    const differences =
        encoding instanceof PDFDict ? encoding.lookup(key('Differences')) : undefined;
    const named = new Map<number, string>();
    if (differences instanceof PDFArray) {
        let code = 0;
        for (const item of differences.asArray()) {
            if (item instanceof PDFNumber) code = item.asNumber();
            else if (item instanceof PDFName) {
                named.set(code, item.decodeText());
                texts[code] = glyphText(item.decodeText());
                code += 1;
            }
        }
    }
    return { texts, named, base };
}

function wideWidths(list: PDFObject | undefined, all: number) {
    const map = new Map<number, number>();
    if (list instanceof PDFArray)
        for (let at = 0; at < list.size();) {
            const first = list.lookup(at);
            const second = list.lookup(at + 1);
            const start = first instanceof PDFNumber ? first.asNumber() : 0;
            if (second instanceof PDFArray) {
                second.asArray().forEach((_, index) => {
                    const width = second.lookup(index);
                    if (width instanceof PDFNumber) map.set(start + index, width.asNumber());
                });
                at += 2;
            } else {
                const width = list.lookup(at + 2);
                const end = second instanceof PDFNumber ? second.asNumber() : start;
                if (width instanceof PDFNumber)
                    for (let code = start; code <= Math.min(end, start + 65_535); code++)
                        map.set(code, width.asNumber());
                at += 3;
            }
        }
    return (code: number) => map.get(code) ?? all;
}

export function fontCodes(dict: PDFDict): FontCodes {
    const name = nameOf(dict.lookup(key('BaseFont'))) || nameOf(dict.lookup(key('Name')));
    const wide = nameOf(dict.lookup(key('Subtype'))) === 'Type0';
    const children = dict.lookup(key('DescendantFonts'));
    const child = children instanceof PDFArray ? children.lookup(0) : undefined;
    const own = wide && child instanceof PDFDict ? child : dict;
    const descriptor = dictAt(own, 'FontDescriptor');
    const flags = numberAt(descriptor, 'Flags') ?? 0;
    const bold = /bold|black|heavy|demi/i.test(name) || (numberAt(descriptor, 'StemV') ?? 0) > 130;
    const italic = /italic|oblique/i.test(name) || (flags & 64) > 0;
    const family = flags & 1 ? 'Courier' : flags & 2 ? 'Times' : 'Arial';
    const plain = name.replace(/^[A-Z]{6}\+/, '');
    const standard = standardFont(
        /arial|helvet|times|courier|sans|serif|mono|roman/i.test(plain) ? plain : family,
        bold,
        italic,
    );
    const stream = dict.lookup(key('ToUnicode'));
    const mapped =
        stream instanceof PDFRawStream
            ? readCMap(latin(decodePDFRawStream(stream).decode()))
            : undefined;
    const { texts, named } = simpleTexts(wide ? undefined : dict.lookup(key('Encoding')));
    const text = (code: number) => mapped?.get(code) ?? (wide ? '' : (texts[code] ?? ''));
    let width: FontCodes['width'];
    const widths = dict.lookup(key('Widths'));
    if (wide) width = wideWidths(own.lookup(key('W')), numberAt(own, 'DW') ?? 1000);
    else if (widths instanceof PDFArray) {
        const first = numberAt(dict, 'FirstChar') ?? 0;
        const missing = numberAt(descriptor, 'MissingWidth') ?? 0;
        const scale =
            nameOf(dict.lookup(key('Subtype'))) === 'Type3'
                ? (() => {
                      const matrix = dict.lookup(key('FontMatrix'));
                      const across = matrix instanceof PDFArray ? matrix.lookup(0) : undefined;
                      return across instanceof PDFNumber ? across.asNumber() * 1000 : 1;
                  })()
                : 1;
        width = (code) => {
            const value =
                code >= first && code < first + widths.size()
                    ? widths.lookup(code - first)
                    : undefined;
            return (value instanceof PDFNumber ? value.asNumber() : missing) * scale;
        };
    } else {
        const embedder = StandardFontEmbedder.for(
            standard as unknown as Parameters<typeof StandardFontEmbedder.for>[0],
        );
        width = (code) => {
            const glyph = named.get(code);
            if (glyph) return embedder.font.getWidthOfGlyph(glyph) ?? 250;
            try {
                return embedder.widthOfTextAtSize(texts[code] || ' ', 1000);
            } catch {
                return 500;
            }
        };
    }
    const used = new Set<number>();
    const subset = /^[A-Z]{6}\+/.test(name);
    let back: Map<string, number> | undefined;
    const codeOf = (char: string) => {
        if (!back) {
            back = new Map();
            const codes = mapped?.size
                ? [...mapped.keys()]
                : wide
                  ? []
                  : texts.map((_, code) => code);
            for (const code of codes) {
                const shown = text(code);
                if (shown && !back.has(shown)) back.set(shown, code);
            }
        }
        const code = back.get(char);
        if (code === undefined) return undefined;
        return subset && !mapped?.size && !used.has(code) ? undefined : code;
    };
    return { dict, name: plain, wide, bold, italic, standard, width, text, codeOf, used };
}

const map = readCMap(
    'beginbfchar <0003> <0020> <0005> <00660069> endbfchar beginbfrange <0010> <0012> <0041> <0020> <0021> [<0061> <0062>] endbfrange',
);
console.assert(
    map.get(5) === 'fi' &&
        map.get(18) === 'C' &&
        map.get(33) === 'b' &&
        glyphText('eacute') === 'é',
    'codes in fonts are matched with letters',
);
