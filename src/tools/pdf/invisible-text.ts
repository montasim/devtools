import {
    beginText,
    degrees,
    endText,
    PDFHexString,
    popGraphicsState,
    pushGraphicsState,
    setCharacterSqueeze,
    setFontAndSize,
    setTextMatrix,
    setTextRenderingMode,
    showText,
    TextRenderingMode,
    type PDFDocument,
    type PDFPage,
    type PDFRef,
} from 'pdf-lib';

import { turnsOf, visibleSize, visualPoint } from '@/tools/pdf/layout';
import type { Run } from '@/tools/pdf/page-layout';

const ADVANCE = 500;

type Table = [string, number[]];

const u16 = (value: number) => [(value >> 8) & 255, value & 255];
const u32 = (value: number) => [...u16(value >>> 16), ...u16(value & 0xffff)];

const checksum = (bytes: number[]) => {
    let sum = 0;
    for (let at = 0; at < bytes.length; at += 4)
        sum =
            (sum +
                (((bytes[at] ?? 0) << 24) |
                    ((bytes[at + 1] ?? 0) << 16) |
                    ((bytes[at + 2] ?? 0) << 8) |
                    (bytes[at + 3] ?? 0))) >>>
            0;
    return sum;
};

export function blankFont() {
    const glyph = [...u16(1), ...u16(0), ...u16(0), ...u16(1), ...u16(1)];
    const outline = [...glyph, ...u16(0), ...u16(0), 0x37, 0];
    const tables: Table[] = [
        [
            'head',
            [
                ...u32(0x10000),
                ...u32(0x10000),
                ...u32(0),
                ...u32(0x5f0f3cf5),
                ...u16(3),
                ...u16(1000),
                ...Array<number>(16).fill(0),
                ...u16(0),
                ...u16(0),
                ...u16(1),
                ...u16(1),
                ...u16(0),
                ...u16(8),
                ...u16(2),
                ...u16(0),
                ...u16(0),
            ],
        ],
        [
            'hhea',
            [
                ...u32(0x10000),
                ...u16(800),
                ...u16(0xff38),
                ...u16(0),
                ...u16(ADVANCE),
                ...Array<number>(22).fill(0),
                ...u16(2),
            ],
        ],
        [
            'maxp',
            [
                ...u32(0x10000),
                ...u16(2),
                ...u16(1),
                ...u16(1),
                ...u16(0),
                ...u16(0),
                ...u16(2),
            ].concat(Array<number>(16).fill(0)),
        ],
        ['hmtx', [...u16(ADVANCE), ...u16(0), ...u16(ADVANCE), ...u16(0)]],
        ['loca', [...u16(0), ...u16(0), ...u16(Math.ceil(outline.length / 2))]],
        ['glyf', outline.length % 2 ? [...outline, 0] : outline],
    ];
    tables.sort(([a], [b]) => (a < b ? -1 : 1));
    const head = [...u32(0x10000), ...u16(tables.length), ...u16(64), ...u16(2), ...u16(32)];
    let at = head.length + tables.length * 16;
    const body: number[] = [];
    for (const [name, bytes] of tables) {
        head.push(...[...name].map((char) => char.charCodeAt(0)));
        head.push(...u32(checksum(bytes)), ...u32(at), ...u32(bytes.length));
        const padded = [...bytes, ...Array<number>((4 - (bytes.length % 4)) % 4).fill(0)];
        body.push(...padded);
        at += padded.length;
    }
    return Uint8Array.from([...head, ...body]);
}

const FIRST_RARE = 0xd800;
const MOST_RARE = 0x800;

const hex = (value: number) => value.toString(16).padStart(4, '0');

const units = (text: string) =>
    Array.from({ length: text.length }, (_, at) => hex(text.charCodeAt(at))).join('');

function toUnicode(rare: Map<string, number>) {
    const lines = [...rare].map(([char, code]) => `<${hex(code)}> <${units(char)}>`);
    const blocks = Array.from({ length: Math.ceil(lines.length / 100) }, (_, at) => {
        const part = lines.slice(at * 100, at * 100 + 100);
        return `${part.length} beginbfchar\n${part.join('\n')}\nendbfchar\n`;
    });
    return `/CIDInit /ProcSet findresource begin
12 dict begin
begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /Adobe-Identity-UCS def
/CMapType 2 def
1 begincodespacerange
<0000> <FFFF>
endcodespacerange
2 beginbfrange
<0001> <D7FF> <0001>
<E000> <FFFF> <E000>
endbfrange
${blocks.join('')}endcmap
CMapName currentdict /CMap defineresource pop
end
end`;
}

export type BlankFont = { ref: PDFRef; map: PDFRef; rare: Map<string, number> };

export function invisibleFont(doc: PDFDocument): BlankFont {
    const { context } = doc;
    const name = 'BlankText';
    const file = context.register(
        context.flateStream(blankFont(), { Length1: blankFont().length }),
    );
    const map = new Uint8Array(131_072);
    for (let at = 1; at < map.length; at += 2) map[at] = 1;
    const descriptor = context.register(
        context.obj({
            Type: 'FontDescriptor',
            FontName: name,
            Flags: 4,
            FontBBox: [0, 0, 1, 1],
            ItalicAngle: 0,
            Ascent: 800,
            Descent: -200,
            CapHeight: 700,
            StemV: 80,
            FontFile2: file,
        }),
    );
    const child = context.register(
        context.obj({
            Type: 'Font',
            Subtype: 'CIDFontType2',
            BaseFont: name,
            CIDSystemInfo: {
                Registry: PDFHexString.of('41646F6265'),
                Ordering: PDFHexString.of('4964656E74697479'),
                Supplement: 0,
            },
            FontDescriptor: descriptor,
            DW: ADVANCE,
            CIDToGIDMap: context.register(context.flateStream(map)),
        }),
    );
    const rare = new Map<string, number>();
    const unicode = context.register(context.flateStream(toUnicode(rare)));
    const ref = context.register(
        context.obj({
            Type: 'Font',
            Subtype: 'Type0',
            BaseFont: name,
            Encoding: 'Identity-H',
            DescendantFonts: [child],
            ToUnicode: unicode,
        }),
    );
    return { ref, map: unicode, rare };
}

const RIGHT_TO_LEFT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const KEPT_ORDER = /[\p{Script=Latin}\p{Nd}]+(?:[.,:/-][\p{Script=Latin}\p{Nd}]+)*|[^]/gu;

export const isRightToLeft = (text: string) => RIGHT_TO_LEFT.test(text);

export const asDrawn = (text: string) =>
    isRightToLeft(text) ? (text.match(KEPT_ORDER) ?? []).reverse().join('') : text;

function codesOf(font: BlankFont, text: string) {
    const codes: number[] = [];
    for (const char of text) {
        if (char.length === 1) codes.push(char.charCodeAt(0));
        else {
            const known = font.rare.get(char) ?? FIRST_RARE + font.rare.size;
            if (known >= FIRST_RARE + MOST_RARE) continue;
            font.rare.set(char, known);
            codes.push(known);
        }
    }
    return codes;
}

export type Unseen = Pick<Run, 'text' | 'x' | 'y' | 'w' | 'size' | 'angle'>;

export function addInvisible(page: PDFPage, font: BlankFont, runs: Unseen[], end = ' ') {
    if (!runs.length) return;
    const known = font.rare.size;
    const kept = page.node
        .normalizedEntries()
        .Font.entries()
        .find(([, value]) => value === font.ref)?.[0];
    const key = kept ?? page.node.newFontDictionaryKey('Blank');
    if (!kept) page.node.setFontDictionary(key, font.ref);
    const { height } = visibleSize(page);
    const turn = degrees(turnsOf(page)).angle;
    page.pushOperators(
        pushGraphicsState(),
        beginText(),
        setTextRenderingMode(TextRenderingMode.Invisible),
    );
    for (const run of runs) {
        const { x, y } = visualPoint(page, run.x, height - run.y);
        const theta = ((turn - run.angle) * Math.PI) / 180;
        const codes = codesOf(font, asDrawn(run.text));
        if (!codes.length) continue;
        const natural = (codes.length * ADVANCE * run.size) / 1000;
        page.pushOperators(
            setFontAndSize(key.decodeText(), run.size),
            setCharacterSqueeze(Math.max(1, (run.w / natural) * 100)),
            setTextMatrix(
                Math.cos(theta),
                Math.sin(theta),
                -Math.sin(theta),
                Math.cos(theta),
                x,
                y,
            ),
            showText(PDFHexString.of([...codes.map(hex), units(end)].join(''))),
        );
    }
    page.pushOperators(endText(), popGraphicsState());
    if (font.rare.size > known)
        page.doc.context.assign(font.map, page.doc.context.flateStream(toUnicode(font.rare)));
}

console.assert(
    checksum([0, 0, 0, 1, 0, 0, 0, 2]) === 3 && units('é') === '00e9' && asDrawn('ab') === 'ab',
    'the blank font is written as a font file',
);
