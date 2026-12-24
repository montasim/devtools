import { PDFDict, PDFName, type PDFDocument, type PDFPage, type PDFRef } from 'pdf-lib';

import type { Area } from '@/tools/images/options';
import { bytesFrom } from '@/tools/pdf/content';
import type { FontCodes } from '@/tools/pdf/font-codes';
import { turnsOf, visibleSize, visualPoint } from '@/tools/pdf/layout';
import {
    areaOf,
    codeHex,
    onPage,
    pageGlyphs,
    removeGlyphs,
    round,
    type Glyph,
    type Matrix,
    type Stream,
} from '@/tools/pdf/page-glyphs';
import type { TextWas } from '@/tools/pdf/options';
import { drawWords, penFor, textWidth, type Pen } from '@/tools/pdf/stamps';

type Char = { text: string; glyphs: Glyph[]; start: number; end: number };

export type TextLine = {
    page: number;
    chars: Char[];
    text: string;
    size: number;
    area: Area;
    color: string;
    font: string;
};

export type TextChange = { from: number; to: number; text: string };

const RIGHT_TO_LEFT = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const UNSEEN = new Set([3, 7]);

const scaleOf = ({ matrix: [a, b] }: Glyph) => Math.hypot(a, b);
const sizeOf = ({ matrix: [, , c, d] }: Glyph) => Math.hypot(c, d);

const hexPart = (value: number) =>
    Math.round(Math.min(1, Math.max(0, value)) * 255)
        .toString(16)
        .padStart(2, '0');

export function fillHex(fill: string) {
    const parts = (fill.match(/(?<![\w/.])[-\d.]+(?=\s)/g) ?? []).map(Number);
    if (parts.length === 1) return `#${hexPart(parts[0]).repeat(3)}`;
    if (parts.length === 3) return `#${parts.map(hexPart).join('')}`;
    if (parts.length === 4) {
        const [c, m, y, k] = parts;
        return `#${[c, m, y].map((part) => hexPart((1 - part) * (1 - k))).join('')}`;
    }
    return '#000000';
}

const FAMILY: [RegExp, string][] = [
    [/^Courier/, '"Courier New", monospace'],
    [/^Times/, '"Times New Roman", serif'],
    [/./, 'Arial, sans-serif'],
];

const cssFont = ({ bold, italic, standard }: FontCodes) =>
    `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}1em ${FAMILY.find(([test]) => test.test(standard))?.[1] ?? ''}`;

function lineOf(page: PDFPage, index: number, chars: Char[]): TextLine | undefined {
    const text = chars.map((char) => char.text).join('');
    if (!text.trim() || RIGHT_TO_LEFT.test(text)) return undefined;
    const glyphs = chars.flatMap((char) => char.glyphs);
    const [first] = glyphs;
    return {
        page: index,
        chars,
        text,
        size: Math.round(sizeOf(first) * 10) / 10,
        area: areaOf(page, glyphs),
        color: fillHex(first.fill),
        font: cssFont(first.font),
    };
}

export function linesFrom(page: PDFPage, index: number, glyphs: Glyph[]): TextLine[] {
    const rows: { across: number; angle: number; glyphs: { glyph: Glyph; at: number }[] }[] = [];
    for (const glyph of glyphs) {
        const [a, b, , , e, f] = glyph.matrix;
        const scale = scaleOf(glyph);
        if (!scale || !glyph.text || UNSEEN.has(glyph.mode)) continue;
        const [ux, uy] = [a / scale, b / scale];
        const across = f * ux - e * uy;
        const angle = Math.atan2(uy, ux);
        const at = e * ux + f * uy;
        const row = rows.findLast(
            (one) =>
                Math.abs(one.angle - angle) < 0.01 &&
                Math.abs(one.across - across) < sizeOf(glyph) * 0.3,
        );
        if (row) row.glyphs.push({ glyph, at });
        else rows.push({ across, angle, glyphs: [{ glyph, at }] });
    }
    return rows.flatMap((row) => {
        const sorted = row.glyphs.toSorted((one, two) => one.at - two.at);
        const lines: Char[][] = [];
        let chars: Char[] = [];
        for (const { glyph, at } of sorted) {
            const end = at + glyph.advance * scaleOf(glyph);
            const last = chars.at(-1);
            const size = sizeOf(glyph);
            if (last && last.text === glyph.text && at - last.start < size * 0.08) {
                last.glyphs.push(glyph);
                continue;
            }
            const gap = last ? at - last.end : 0;
            if (last && gap > size * 1.1) {
                lines.push(chars);
                chars = [];
            } else if (last && gap > size * 0.16 && !/\s$/.test(last.text + glyph.text))
                chars.push({ text: ' ', glyphs: [], start: last.end, end: at });
            chars.push({ text: glyph.text, glyphs: [glyph], start: at, end });
        }
        lines.push(chars);
        return lines.flatMap((line) => {
            while (line.length && !line[line.length - 1].text.trim()) line.pop();
            while (line.length && !line[0].text.trim()) line.shift();
            return line.length ? (lineOf(page, index, line) ?? []) : [];
        });
    });
}

export function changeBetween(line: TextLine, text: string): TextChange[] {
    if (line.text === text) return [];
    let from = 0;
    let head = '';
    while (from < line.chars.length && text.startsWith(head + line.chars[from].text)) {
        head += line.chars[from].text;
        from += 1;
    }
    let to = line.chars.length;
    let tail = '';
    while (
        to > from &&
        head.length + tail.length + line.chars[to - 1].text.length <= text.length &&
        text.endsWith(line.chars[to - 1].text + tail)
    ) {
        tail = line.chars[to - 1].text + tail;
        to -= 1;
    }
    return [{ from, to, text: text.slice(head.length, text.length - tail.length) }];
}

export function foundIn(line: TextLine, pattern: RegExp, replacement: string): TextChange[] {
    const starts: number[] = [];
    line.chars.reduce((at, char) => {
        starts.push(at);
        return at + char.text.length;
    }, 0);
    return [...line.text.matchAll(pattern)].map((match) => {
        const end = match.index + match[0].length;
        const from = starts.findLastIndex((start) => start <= match.index);
        const next = starts.findIndex((start) => start >= end);
        const to = next < 0 ? line.chars.length : next;
        const last = to < line.chars.length ? starts[to] : line.text.length;
        return {
            from,
            to,
            text: `${line.text.slice(starts[from], match.index)}${replacement}${line.text.slice(end, last)}`,
        };
    });
}

export const textPattern = (find: string, exactCase: boolean, wholeWords: boolean) => {
    const words = find
        .trim()
        .split(/\s+/)
        .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
        .join('\\s+');
    return new RegExp(
        wholeWords ? `(?<![\\p{L}\\p{N}_])${words}(?![\\p{L}\\p{N}_])` : words,
        exactCase ? 'gu' : 'giu',
    );
};

export type LineEdit = {
    line: TextLine;
    changes: TextChange[];
    color?: string;
    area?: Area;
};

export type Retyped = { lines: number; swapped: Set<string>; past: Set<number> };

export class TextEditor {
    private readonly fonts = new Map<PDFRef, FontCodes>();
    private readonly pages = new Map<
        number,
        { page: PDFPage; streams: Stream[]; lines: TextLine[]; hidden: boolean }
    >();
    private readonly tails = new Map<PDFPage, string[]>();
    private readonly pens = new Map<string, Promise<Pen>>();

    constructor(private readonly doc: PDFDocument) {}

    page(index: number) {
        const known = this.pages.get(index);
        if (known) return known;
        const page = this.doc.getPage(index);
        const { glyphs, streams } = pageGlyphs(this.doc, page, this.fonts);
        const lines = linesFrom(page, index, glyphs);
        const made = { page, streams, lines, hidden: glyphs.length > 0 && !lines.length };
        this.pages.set(index, made);
        return made;
    }

    lineAt(index: number, { x, y }: Area) {
        return this.page(index)
            .lines.map((line) => ({ line, off: Math.hypot(line.area.x - x, line.area.y - y) }))
            .toSorted((one, two) => one.off - two.off)
            .find((one) => one.off < 0.004)?.line;
    }

    private pen(font: FontCodes) {
        const known = this.pens.get(font.standard) ?? penFor(this.doc, font.standard);
        this.pens.set(font.standard, known);
        return known;
    }

    async apply(edits: LineEdit[]): Promise<Retyped> {
        const report: Retyped = { lines: 0, swapped: new Set(), past: new Set() };
        const seen = new Set<TextLine>();
        for (const index of new Set(edits.map((edit) => edit.line.page))) {
            const { page, streams } = this.page(index);
            const own = edits.filter(({ line }) => line.page === index && !seen.has(line));
            const gone = new Set<Glyph>();
            const drawn: (() => Promise<void> | void)[] = [];
            const keys = new Map<string, string>();
            for (const edit of own) {
                if (seen.has(edit.line)) continue;
                seen.add(edit.line);
                if (await this.lay(page, edit, gone, drawn, keys, report)) report.lines += 1;
            }
            removeGlyphs(this.doc, page, streams, gone);
            for (const draw of drawn) await draw();
        }
        this.finish();
        return report;
    }

    private async lay(
        page: PDFPage,
        { line, changes, color, area }: LineEdit,
        gone: Set<Glyph>,
        drawn: (() => Promise<void> | void)[],
        keys: Map<string, string>,
        report: Retyped,
    ) {
        const scale = area ? area.height / line.area.height : 1;
        const moved =
            area &&
            (Math.abs(area.x - line.area.x) > 0.0005 ||
                Math.abs(area.y - line.area.y) > 0.0005 ||
                Math.abs(scale - 1) > 0.01);
        if (!changes.length && !moved && !color) return false;
        const first = line.chars.find((char) => char.glyphs.length)?.glyphs[0];
        if (!first) return false;
        const [a, b, , , e, f] = first.matrix;
        const [ux, uy] = [a / scaleOf(first), b / scaleOf(first)];
        const start = line.chars[0].start;
        const seen = visibleSize(page);
        const from = onPage(page, e, f);
        const visual = area
            ? {
                  x: area.x * seen.width + (from.x - line.area.x * seen.width) * scale,
                  y: area.y * seen.height + (from.y - line.area.y * seen.height) * scale,
              }
            : from;
        const origin = moved ? visualPoint(page, visual.x, seen.height - visual.y) : { x: e, y: f };
        const place = (along: number) => ({
            x: origin.x + ux * (along - start) * scale,
            y: origin.y + uy * (along - start) * scale,
        });
        const all = Boolean(moved || color);
        let shift = 0;
        let last = 0;
        const redraw = (chars: Char[]) => {
            for (const char of chars)
                for (const glyph of char.glyphs) {
                    if (!all && Math.abs(shift) < 0.001) continue;
                    gone.add(glyph);
                    const [ga, gb, gc, gd, ge, gf] = glyph.matrix;
                    const along = ge * ux + gf * uy + shift;
                    const lift = gf * ux - ge * uy - (f * ux - e * uy);
                    const at = place(along);
                    drawn.push(() =>
                        this.write(
                            page,
                            glyph,
                            [
                                ga * scale,
                                gb * scale,
                                gc * scale,
                                gd * scale,
                                at.x - uy * lift * scale,
                                at.y + ux * lift * scale,
                            ],
                            glyph.code,
                            keys,
                            color,
                        ),
                    );
                }
        };
        for (const change of changes) {
            redraw(line.chars.slice(last, change.from));
            const old = line.chars.slice(change.from, change.to);
            const before = line.chars[change.from - 1] as Char | undefined;
            const next = line.chars[change.from] as Char | undefined;
            const begin = old[0]?.start ?? before?.end ?? next?.start ?? start;
            const end = old.at(-1)?.end ?? begin;
            const style =
                old.find((char) => char.glyphs.length)?.glyphs[0] ??
                before?.glyphs[0] ??
                next?.glyphs[0] ??
                first;
            for (const char of old) for (const glyph of char.glyphs) gone.add(glyph);
            const width = await this.type(
                page,
                change.text,
                style,
                (along) => place(begin + shift + along),
                scale,
                drawn,
                keys,
                color,
                report,
            );
            shift += width - (end - begin);
            last = change.to;
        }
        redraw(line.chars.slice(last));
        const finish = place((line.chars.at(-1)?.end ?? start) + shift);
        const edge = onPage(page, finish.x, finish.y);
        if (edge.x > seen.width + 1 || edge.x < -1 || edge.y < -1 || edge.y > seen.height + 1)
            report.past.add(line.page);
        return true;
    }

    private async type(
        page: PDFPage,
        text: string,
        style: Glyph,
        place: (along: number) => { x: number; y: number },
        scale: number,
        drawn: (() => Promise<void> | void)[],
        keys: Map<string, string>,
        color: string | undefined,
        report: Retyped,
    ) {
        if (!text) return 0;
        const { font, show } = style;
        const across = scaleOf(style);
        const codes = [...text].map((char) => ({ char, code: font.codeOf(char) }));
        if (codes.every(({ char, code }) => code !== undefined || char === ' ')) {
            let along = 0;
            for (const { code } of codes) {
                if (code === undefined) {
                    along += 0.27 * across;
                    continue;
                }
                const at = place(along);
                const [a, b, c, d] = style.matrix;
                drawn.push(() =>
                    this.write(
                        page,
                        style,
                        [a * scale, b * scale, c * scale, d * scale, at.x, at.y],
                        code,
                        keys,
                        color,
                    ),
                );
                along += (font.width(code) / 1000 + show.spacing(code) / show.size) * across;
            }
            return along;
        }
        report.swapped.add(font.name || 'A font');
        const pen = await this.pen(font);
        const shown = color ?? fillHex(style.fill);
        const size = sizeOf(style) * scale;
        const at = place(0);
        const spot = onPage(page, at.x, at.y);
        const angle =
            (Math.atan2(style.matrix[1], style.matrix[0]) * 180) / Math.PI - turnsOf(page);
        drawn.push(() =>
            drawWords(page, pen, text, {
                x: spot.x,
                y: visibleSize(page).height - spot.y,
                size,
                color: shown,
                angle,
            }),
        );
        return (await textWidth(pen, text, shown)) * sizeOf(style);
    }

    private write(
        page: PDFPage,
        glyph: Glyph,
        matrix: Matrix,
        code: number,
        keys: Map<string, string>,
        color?: string,
    ) {
        const known = keys.get(glyph.fontRef.toString());
        const key = known ?? page.node.newFontDictionaryKey('Kept').decodeText();
        if (!known) {
            page.node.setFontDictionary(PDFName.of(key), glyph.fontRef);
            keys.set(glyph.fontRef.toString(), key);
        }
        const fill = color
            ? `${[1, 3, 5].map((at) => round(Number.parseInt(color.slice(at, at + 2), 16) / 255)).join(' ')} rg`
            : this.fillFor(page, glyph);
        const tail = this.tails.get(page) ?? [];
        tail.push(
            `q ${fill} BT /${key} 1 Tf ${matrix.map(round).join(' ')} Tm <${codeHex(glyph.font, code)}> Tj ET Q\n`,
        );
        this.tails.set(page, tail);
    }

    private fillFor(page: PDFPage, { fill, stream }: Glyph) {
        const name = /^\/(\S+) cs/.exec(fill)?.[1];
        if (!name || /^(?:Device|Pattern|Cal|Lab)/.test(name) || !stream.parent) return fill;
        const spaces = stream.resources?.lookup(PDFName.of('ColorSpace'));
        const space = spaces instanceof PDFDict ? spaces.get(PDFName.of(name)) : undefined;
        if (!space) return `${fillHexRgb(fill)} rg`;
        const own = page.node.Resources();
        const held = own?.lookup(PDFName.of('ColorSpace'));
        const target = held instanceof PDFDict ? held : this.doc.context.obj({});
        own?.set(PDFName.of('ColorSpace'), target);
        const made = `Kept${name}`;
        target.set(PDFName.of(made), space);
        return fill.replace(`/${name} cs`, `/${made} cs`);
    }

    private finish() {
        for (const [page, tail] of this.tails) {
            const ref = this.doc.context.register(
                this.doc.context.flateStream(bytesFrom(tail.join(''))),
            );
            page.node.normalize();
            page.node.wrapContentStreams(
                this.doc.context.getPushGraphicsStateContentStream(),
                this.doc.context.getPopGraphicsStateContentStream(),
            );
            page.node.addContentStream(ref);
        }
        this.tails.clear();
    }
}

const fillHexRgb = (fill: string) => {
    const hex = fillHex(fill);
    return [1, 3, 5].map((at) => round(Number.parseInt(hex.slice(at, at + 2), 16) / 255)).join(' ');
};

export const lineWas = (line: TextLine): TextWas => ({
    ...line.area,
    text: line.text,
    size: line.size,
    color: line.color,
    font: line.font,
});

const sample = (text: string) =>
    ({ text, chars: [...text].map((char) => ({ text: char })) }) as unknown as TextLine;
console.assert(
    JSON.stringify(changeBetween(sample('Total: 100'), 'Total: 250')) ===
        '[{"from":7,"to":9,"text":"25"}]' &&
        JSON.stringify(foundIn(sample('a cat, a Cat'), textPattern('cat', false, true), 'dog')) ===
            '[{"from":2,"to":5,"text":"dog"},{"from":9,"to":12,"text":"dog"}]' &&
        fillHex('0 0 0 1 k') === '#000000' &&
        fillHex('/Cs8 cs 1 0 0 scn') === '#ff0000',
    'only the letters that change are typed again',
);
