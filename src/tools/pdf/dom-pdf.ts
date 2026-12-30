import {
    concatTransformationMatrix,
    isStandardFont,
    PDFDocument,
    PDFHexString,
    PDFName,
    PDFOperator,
    PDFOperatorNames,
    PDFString,
    popGraphicsState,
    pushGraphicsState,
    rgb,
    setCharacterSpacing,
    setCharacterSqueeze,
    type PDFFont,
    type PDFImage,
    type PDFPage,
} from 'pdf-lib';

import { ToolError, type RunContext } from '@/tools/define';
import {
    addInvisible,
    invisibleFont,
    isRightToLeft,
    type BlankFont,
    type Unseen,
} from '@/tools/pdf/invisible-text';
import { WORD_PICTURE } from '@/tools/pdf/page-layout';
import { canvasBlob } from '@/tools/pdf/raster';
import { standardFont } from '@/tools/pdf/standard-font';
import { covers, embedPicture, penFor, textPicture, type Pen } from '@/tools/pdf/stamps';

const TO_POINTS = 0.75;
const MAX_PAGES = 1000;

type Look = {
    size: number;
    color: string;
    font: string;
    key: string;
    line: number;
    spacing: number;
};

type Turn = { angle: number; x: number; y: number };

type Op = { top: number; bottom: number; left: number; right: number; turn?: Turn } & (
    | { kind: 'fill'; color: string }
    | { kind: 'image'; element: HTMLImageElement | SVGElement | HTMLCanvasElement }
    | { kind: 'word'; text: string; look: Look }
    | { kind: 'link'; href: string }
);

const SOLID = /^rgba?\(([^)]+)\)$/;

function solid(color: string) {
    const [r = 0, g = 0, b = 0, a = 1] = (SOLID.exec(color)?.[1] ?? '0,0,0,0')
        .split(/[\s,/]+/)
        .map(Number);
    const mixed = (value: number) => Math.round(value * a + 255 * (1 - a));
    return a > 0
        ? `#${[r, g, b].map((value) => mixed(value).toString(16).padStart(2, '0')).join('')}`
        : undefined;
}

const inkFor = (hex: string) => {
    const part = (at: number) => Number.parseInt(hex.slice(at, at + 2), 16) / 255;
    return rgb(part(1), part(3), part(5));
};

type Counts = Map<string, number>;

const pairs = (text: string): [string, number][] =>
    text === 'none'
        ? []
        : [...text.matchAll(/([\w-]+)\s+(-?\d+)/g)].map((m) => [m[1] ?? '', Number(m[2])]);

const letters = (value: number): string =>
    value > 0
        ? letters(Math.floor((value - 1) / 26)) + String.fromCharCode(97 + ((value - 1) % 26))
        : '';

function roman(value: number) {
    const steps: [number, string][] = [
        [100, 'c'],
        [90, 'xc'],
        [50, 'l'],
        [40, 'xl'],
        [10, 'x'],
        [9, 'ix'],
        [5, 'v'],
        [4, 'iv'],
        [1, 'i'],
    ];
    let left = value;
    return steps.reduce((text, [step, sign]) => {
        const times = Math.floor(left / step);
        left -= times * step;
        return text + sign.repeat(times);
    }, '');
}

function counted(value: number, style = 'decimal') {
    if (/lower-(alpha|latin)/.test(style)) return letters(value);
    if (/upper-(alpha|latin)/.test(style)) return letters(value).toUpperCase();
    if (style === 'lower-roman') return roman(value);
    if (style === 'upper-roman') return roman(value).toUpperCase();
    if (style === 'decimal-leading-zero') return String(value).padStart(2, '0');
    if (/disc|circle|square/.test(style)) return '•';
    return String(value);
}

export function generated(content: string, counts: Counts) {
    if (!content || content === 'none' || content === 'normal') return '';
    return [...content.matchAll(/"((?:[^"\\]|\\.)*)"|counters?\(([^)]*)\)/g)]
        .map(([, text, counter]) => {
            if (counter) {
                const [name = '', style] = counter.split(',').map((part) => part.trim());
                return counted(counts.get(name) ?? 0, style);
            }
            return (text ?? '')
                .replace(/\\([0-9a-f]{1,6})\s?/gi, (_, code: string) =>
                    String.fromCodePoint(Number.parseInt(code, 16)),
                )
                .replace(/\\(.)/g, '$1');
        })
        .join('')
        .replace(/[\uf0b7\uf0a7\uf0d8]/g, '•')
        .trim();
}

const BROWSER_MARKS = new Set(['disc', 'circle', 'square', 'none']);

export function turnOf(transform: string) {
    const [a = 1, b = 0] = (/^matrix\(([^)]+)\)$/.exec(transform)?.[1] ?? '')
        .split(',')
        .map(Number);
    return Math.abs(b) > 0.001 || a < 0 ? Math.atan2(b, a) : 0;
}

function readSheet(root: HTMLElement, counts: Counts) {
    const view = root.ownerDocument.defaultView;
    if (!view)
        throw new ToolError('This document can’t be laid out', 'Reload the page and try again.');
    const origin = root.getBoundingClientRect();
    const ops: Op[] = [];
    const atoms: { top: number; bottom: number }[] = [];
    const breaks: number[] = [];
    const place = (rect: DOMRect) => ({
        top: rect.top - origin.top,
        bottom: rect.bottom - origin.top,
        left: rect.left - origin.left,
        right: rect.right - origin.left,
    });
    const range = root.ownerDocument.createRange();
    const addWords = (node: Text, look: Look, line: string, capital: string) => {
        for (const match of node.data.matchAll(/\S+/g)) {
            const from = match.index;
            const parts: [number, number][] = [];
            range.setStart(node, from);
            range.setEnd(node, from + match[0].length);
            if (range.getClientRects().length > 1) {
                let start = from;
                let top: number | undefined;
                for (let at = from; at < from + match[0].length; at++) {
                    range.setStart(node, at);
                    range.setEnd(node, at + 1);
                    const here = range.getBoundingClientRect().top;
                    if (top !== undefined && Math.abs(here - top) > 2) {
                        parts.push([start, at]);
                        start = at;
                    }
                    top = here;
                }
                parts.push([start, from + match[0].length]);
            } else parts.push([from, from + match[0].length]);
            for (const [start, end] of parts) {
                range.setStart(node, start);
                range.setEnd(node, end);
                const rect = range.getBoundingClientRect();
                if (!rect.width || !rect.height) continue;
                const raw = node.data.slice(start, end);
                const text =
                    capital === 'uppercase'
                        ? raw.toUpperCase()
                        : capital === 'lowercase'
                          ? raw.toLowerCase()
                          : raw;
                const at = place(rect);
                ops.push({ kind: 'word', text, look, ...at });
                atoms.push(at);
                const base = at.bottom - rect.height * 0.12;
                const thick = Math.max(1, look.size / 16);
                if (line.includes('underline'))
                    ops.push({
                        kind: 'fill',
                        color: look.color,
                        ...at,
                        top: base,
                        bottom: base + thick,
                    });
                if (line.includes('line-through')) {
                    const middle = (at.top + at.bottom) / 2 + thick;
                    ops.push({
                        kind: 'fill',
                        color: look.color,
                        ...at,
                        top: middle,
                        bottom: middle + thick,
                    });
                }
            }
        }
    };
    const visit = (element: Element, line: string) => {
        const style = view.getComputedStyle(element);
        const angle = turnOf(style.transform);
        if (angle && element instanceof view.HTMLElement) {
            const kept = element.style.transform;
            const start = ops.length;
            element.style.transform = 'none';
            const { left, right, top, bottom } = place(element.getBoundingClientRect());
            visit(element, line);
            element.style.transform = kept;
            const turn = { angle, x: (left + right) / 2, y: (top + bottom) / 2 };
            for (const op of ops.slice(start)) op.turn ??= turn;
            return;
        }
        if (style.display === 'none' || style.visibility === 'hidden') return;
        for (const [name, value] of pairs(style.counterReset)) counts.set(name, value);
        for (const [name, value] of pairs(style.counterSet)) counts.set(name, value);
        for (const [name, value] of pairs(style.counterIncrement))
            counts.set(name, (counts.get(name) ?? 0) + value);
        const at = place(element.getBoundingClientRect());
        const sized = at.right > at.left && at.bottom > at.top;
        if (/page|left|right|always/.test(style.breakBefore)) breaks.push(at.top);
        if (sized) {
            const back = solid(style.backgroundColor);
            if (back && !(element === root && back === '#ffffff'))
                ops.push({ kind: 'fill', color: back, ...at });
            const edge = (side: 'Top' | 'Right' | 'Bottom' | 'Left') => {
                const width = Number.parseFloat(style[`border${side}Width`]);
                const color = solid(style[`border${side}Color`]);
                if (!width || !color || /none|hidden/.test(style[`border${side}Style`])) return;
                const box = { ...at };
                if (side === 'Top') box.bottom = box.top + width;
                if (side === 'Bottom') box.top = box.bottom - width;
                if (side === 'Left') box.right = box.left + width;
                if (side === 'Right') box.left = box.right - width;
                ops.push({ kind: 'fill', color, ...box });
            };
            for (const side of ['Top', 'Right', 'Bottom', 'Left'] as const) edge(side);
        }
        const tag = element.localName;
        const href = tag === 'a' ? (element as HTMLAnchorElement).href : '';
        if (/^(https?|mailto|tel):/.test(href))
            for (const rect of element.getClientRects())
                ops.push({ kind: 'link', href, ...place(rect) });
        if (tag === 'img' || tag === 'svg' || tag === 'canvas') {
            if (sized) {
                ops.push({
                    kind: 'image',
                    element: element as HTMLImageElement | SVGElement | HTMLCanvasElement,
                    ...at,
                });
                atoms.push(at);
            }
            return;
        }
        if (tag === 'tr' || style.breakInside === 'avoid') atoms.push(at);
        const lines =
            style.textDecorationLine === 'none' ? line : `${line} ${style.textDecorationLine}`;
        const size = Number.parseFloat(style.fontSize);
        const bold = Number(style.fontWeight) >= 600;
        const italic = style.fontStyle !== 'normal';
        const look: Look = {
            size,
            color: solid(style.color) ?? '#000000',
            font: `${italic ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px ${style.fontFamily}`,
            key: JSON.stringify([style.fontFamily, bold, italic]),
            line: 0,
            spacing: Number.parseFloat(style.letterSpacing) || 0,
        };
        const before = generated(view.getComputedStyle(element, '::before').content, counts);
        const own =
            tag === 'li' && style.listStyleType !== 'none'
                ? BROWSER_MARKS.has(style.listStyleType)
                    ? '•'
                    : `${counted(listNumber(element), style.listStyleType)}.`
                : '';
        const mark = before || own;
        const start = ops.length;
        for (const child of element.childNodes) {
            if (child.nodeType === Node.TEXT_NODE)
                addWords(child as Text, look, lines, style.textTransform);
            else if (child.nodeType === Node.ELEMENT_NODE) visit(child as Element, lines);
        }
        if (mark) {
            const first = ops.slice(start).find((op) => op.kind === 'word');
            const width = Array.from(mark).length * size * 0.55;
            const indent = Number.parseFloat(style.textIndent) || 0;
            const inner = at.left + (Number.parseFloat(style.paddingLeft) || 0) + indent;
            const left = before ? inner : at.left - width - size * 0.35;
            const top = first?.top ?? at.top;
            ops.push({
                kind: 'word',
                text: mark,
                look,
                top,
                bottom: first?.bottom ?? top + size * 1.15,
                left,
                right: left + width,
            });
        }
        if (/page|left|right|always/.test(style.breakAfter)) breaks.push(at.bottom);
    };
    visit(root, '');
    return { ops, atoms, breaks: breaks.filter((at) => at > 1).sort((a, b) => a - b) };
}

function listNumber(element: Element) {
    const list = element.parentElement;
    const start = Number(list?.getAttribute('start') ?? 1);
    const items = [...(list?.children ?? [])].filter((item) => item.localName === 'li');
    return start + items.indexOf(element);
}

export function cutPages(
    total: number,
    room: { first: number; next: number },
    atoms: { top: number; bottom: number }[],
    breaks: number[],
) {
    const pages: [number, number][] = [];
    let start = 0;
    while (start < total - 1 && pages.length < MAX_PAGES) {
        const limit = start + (pages.length ? room.next : room.first);
        const forced = breaks.find((at) => at > start + 1 && at <= limit && at < total - 1);
        let end = forced ?? limit;
        if (forced === undefined && limit < total) {
            const inside = atoms.filter((atom) => atom.top > start + 1 && atom.top < limit);
            for (let moved = true; moved;) {
                moved = false;
                for (const atom of inside)
                    if (atom.top < end - 0.5 && atom.bottom > end + 0.5) {
                        end = atom.top;
                        moved = true;
                    }
            }
        }
        pages.push([start, Math.min(end, total)]);
        start = end;
    }
    return pages.length ? pages : [[0, total] as [number, number]];
}

const measured = new Map<string, number>();

function descentShare(font: string, owner: Document) {
    const kept = measured.get(font);
    if (kept !== undefined) return kept;
    const brush = owner.createElement('canvas').getContext('2d');
    if (!brush) return 0.2;
    brush.font = font;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = brush.measureText('Hg');
    const share = up + down > 0 ? down / (up + down) : 0.2;
    measured.set(font, share);
    return share;
}

async function pictureOf(doc: PDFDocument, op: Extract<Op, { kind: 'image' }>) {
    const { element } = op;
    const canvas = document.createElement('canvas');
    let source: CanvasImageSource & { width?: unknown } = element as HTMLImageElement;
    let width = op.right - op.left;
    let height = op.bottom - op.top;
    if (element.localName === 'svg') {
        const image = new Image();
        const copy = element.cloneNode(true) as SVGElement;
        copy.setAttribute('width', String(width));
        copy.setAttribute('height', String(height));
        copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
        await image.decode().catch(() => undefined);
        source = image;
        width *= 3;
        height *= 3;
    } else if (element.localName === 'img') {
        const image = element as HTMLImageElement;
        if (!image.naturalWidth) return undefined;
        width = image.naturalWidth;
        height = image.naturalHeight;
    }
    const scale = Math.min(1, 3000 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    try {
        canvas.getContext('2d')?.drawImage(source, 0, 0, canvas.width, canvas.height);
        const image = await embedPicture(doc, await canvasBlob(canvas, 'image/png'));
        await image.embed();
        return image;
    } catch {
        return undefined;
    }
}

export type PdfExtras = {
    fontFor: (family: string, bold: boolean, italic: boolean) => ArrayBuffer | undefined;
};

type Hidden = { page: PDFPage; run: Unseen; isSpaced: boolean };

export function joined(last: Hidden, next: Hidden): Hidden | undefined {
    const [a, b] = [last.run, next.run];
    const gap = a.x - (b.x + b.w);
    const follows =
        last.page === next.page &&
        isRightToLeft(a.text) &&
        isRightToLeft(b.text) &&
        Math.abs(a.y - b.y) < 0.5 &&
        a.size === b.size &&
        gap > -a.size * 0.2 &&
        gap < a.size * 2;
    if (!follows) return undefined;
    const text = `${a.text}${last.isSpaced ? ' ' : ''}${b.text}`;
    return { ...next, run: { ...a, text, x: b.x, w: a.x + a.w - b.x } };
}

function writeHidden(kit: Kit) {
    const { hidden, blank } = kit;
    kit.hidden = undefined;
    if (hidden && blank) addInvisible(hidden.page, blank, [hidden.run], hidden.isSpaced ? ' ' : '');
}

type Kit = {
    doc: PDFDocument;
    owner: Document;
    extras?: PdfExtras;
    pens: Map<string, Pen>;
    letters: Map<PDFFont, Set<number>>;
    pictures: Map<Element, PDFImage>;
    blank?: BlankFont;
    hidden?: Hidden;
};

async function penOf(kit: Kit, look: Look) {
    const kept = kit.pens.get(look.key);
    if (kept) return kept;
    const [family = '', bold = false, italic = false] = JSON.parse(look.key) as [
        string,
        boolean,
        boolean,
    ];
    const slant = `${italic ? 'italic ' : ''}${bold ? 'bold' : ''}`.trim();
    const bytes = kit.extras?.fontFor(family, bold, italic);
    const pen = bytes
        ? {
              doc: kit.doc,
              font: await kit.doc.embedFont(bytes, { subset: true, features: PLAIN_LETTERS }),
              drawn: new Map<string, PDFImage>(),
              family,
              slant,
          }
        : await penFor(kit.doc, standardFont(family, bold, italic), family, slant);
    if (bytes) kit.letters.set(pen.font, new Set(pen.font.getCharacterSet()));
    kit.pens.set(look.key, pen);
    return pen;
}

const PLAIN_LETTERS = { liga: false, clig: false, dlig: false, calt: false, hlig: false };

function canDraw(kit: Kit, font: PDFFont, text: string) {
    const known = kit.letters.get(font);
    return known
        ? Array.from(text).every((char) => known.has(char.codePointAt(0) ?? 0))
        : covers(font, text);
}

const SAME: Record<string, string> = { '\u00a0': ' ', '\u2011': '-', '\u200b': '', '\ufeff': '' };

const drawnWidth = (font: PDFFont, text: string, size: number) =>
    isStandardFont(font.name)
        ? Array.from(text).reduce((sum, char) => sum + font.widthOfTextAtSize(char, size), 0)
        : font.widthOfTextAtSize(text, size);

async function drawWord(
    kit: Kit,
    page: PDFPage,
    op: Extract<Op, { kind: 'word' }>,
    at: { x: number; bottom: number; width: number; height: number },
    scale: number,
    isSpaced: boolean,
) {
    const pen = await penOf(kit, op.look);
    const text = op.text.replace(/[\u00a0\u2011\u200b\ufeff]/g, (char) => SAME[char] ?? '');
    if (!text) return;
    const size = op.look.size * scale;
    const base = at.bottom + at.height * descentShare(op.look.font, kit.owner);
    if (!canDraw(kit, pen.font, text)) {
        const image = await textPicture(pen, text, op.look.color);
        page.pushOperators(
            PDFOperator.of(PDFOperatorNames.BeginMarkedContent, [PDFName.of(WORD_PICTURE)]),
        );
        page.drawImage(image, {
            x: at.x,
            y: base - size * 0.35,
            width: at.width,
            height: size * 1.35,
        });
        page.pushOperators(PDFOperator.of(PDFOperatorNames.EndMarkedContent));
        kit.blank ??= invisibleFont(kit.doc);
        const y = page.getHeight() - base;
        const run = { text, x: at.x, y, w: at.width, size, angle: 0 };
        const next = { page, run, isSpaced };
        const both = kit.hidden && joined(kit.hidden, next);
        if (!both) writeHidden(kit);
        kit.hidden = both ?? next;
        if (op.turn) writeHidden(kit);
        return;
    }
    writeHidden(kit);
    const isReal = kit.letters.has(pen.font);
    const spacing = isReal ? op.look.spacing * scale : 0;
    const natural = drawnWidth(pen.font, text, size) + spacing * Array.from(text).length;
    const squeeze = natural ? Math.min(160, Math.max(60, (at.width / natural) * 100)) : 100;
    page.pushOperators(pushGraphicsState(), setCharacterSqueeze(squeeze));
    if (spacing) page.pushOperators(setCharacterSpacing(spacing));
    page.drawText(isReal && isSpaced ? `${text} ` : text, {
        x: at.x,
        y: base,
        size,
        font: pen.font,
        color: inkFor(op.look.color),
    });
    page.pushOperators(popGraphicsState());
}

const endsWord = (op: Extract<Op, { kind: 'word' }>, next?: Op) =>
    !next ||
    next.top > op.bottom ||
    next.bottom < op.top ||
    next.left < op.left ||
    next.left - op.right > op.look.size * 0.12;

function addLink(page: PDFPage, href: string, box: Record<'x' | 'y' | 'width' | 'height', number>) {
    const { context } = page.doc;
    page.node.addAnnot(
        context.register(
            context.obj({
                Type: 'Annot',
                Subtype: 'Link',
                Rect: [box.x, box.y, box.x + box.width, box.y + box.height],
                Border: [0, 0, 0],
                A: { Type: 'Action', S: 'URI', URI: PDFString.of(href) },
            }),
        ),
    );
}

export type Sheet = { root: HTMLElement; height: number; title?: string };

function addOutline(doc: PDFDocument, entries: { title: string; page: number }[]) {
    if (!entries.length) return;
    const { context, catalog } = doc;
    const root = context.nextRef();
    const refs = entries.map(() => context.nextRef());
    for (const [index, { title, page }] of entries.entries())
        context.assign(
            refs[index],
            context.obj({
                Title: PDFHexString.fromText(title),
                Parent: root,
                Dest: [doc.getPage(page).ref, PDFName.of('Fit')],
                ...(index ? { Prev: refs[index - 1] } : {}),
                ...(index < refs.length - 1 ? { Next: refs[index + 1] } : {}),
            }),
        );
    context.assign(
        root,
        context.obj({
            Type: 'Outlines',
            First: refs[0],
            Last: refs[refs.length - 1],
            Count: refs.length,
        }),
    );
    catalog.set(PDFName.of('Outlines'), root);
    catalog.set(PDFName.of('PageMode'), PDFName.of('UseOutlines'));
}

const WORK_MS = 50;

function pauses() {
    let since = performance.now();
    return async () => {
        if (document.hidden || performance.now() - since < WORK_MS) return;
        await new Promise((resolve) => setTimeout(resolve));
        since = performance.now();
    };
}

export async function domPdf(sheets: Sheet[], context: RunContext, title = '', extras?: PdfExtras) {
    const doc = await PDFDocument.create();
    if (extras) doc.registerFontkit((await import('@/tools/pdf/font-subset')).wholeLetters);
    if (title) doc.setTitle(title);
    const kit: Kit = {
        doc,
        owner: sheets[0]?.root.ownerDocument ?? document,
        ...(extras ? { extras } : {}),
        pens: new Map(),
        letters: new Map(),
        pictures: new Map(),
    };
    const counts: Counts = new Map();
    const pause = pauses();
    let words = 0;
    const entries: { title: string; page: number }[] = [];
    for (const [done, sheet] of sheets.entries()) {
        await pause();
        context.signal.throwIfAborted();
        const { root } = sheet;
        if (sheet.title) entries.push({ title: sheet.title, page: doc.getPageCount() });
        const style = root.ownerDocument.defaultView?.getComputedStyle(root);
        const top = Number.parseFloat(style?.paddingTop ?? '0') || 0;
        const bottom = Number.parseFloat(style?.paddingBottom ?? '0') || 0;
        const side = Number.parseFloat(style?.paddingRight ?? '0') || 0;
        const { ops, atoms, breaks } = readSheet(root, counts);
        const texts = ops.filter((op) => op.kind === 'word');
        const following = new Map(texts.map((op, at) => [op, texts[at + 1]]));
        words += texts.length;
        const own = root.offsetWidth;
        const widest = ops.reduce((most, op) => (op.turn ? most : Math.max(most, op.right)), 0);
        const width = widest > own + 2 ? widest + side : own;
        const height = (sheet.height * width) / own;
        const scale = (own / width) * TO_POINTS;
        const inked = ops
            .filter((op) => op.kind !== 'fill' || op.color !== '#ffffff')
            .filter((op) => op.bottom - op.top < root.scrollHeight - 1 || op.kind !== 'fill')
            .reduce((most, op) => Math.max(most, op.bottom), 0);
        const fits = inked <= height + 1 && !breaks.some((at) => at < inked - 1);
        const cuts = fits
            ? ([[0, height]] as [number, number][])
            : cutPages(
                  inked,
                  { first: height - bottom, next: height - top - bottom },
                  atoms,
                  breaks,
              );
        for (const [index, [from, to]] of cuts.entries()) {
            context.signal.throwIfAborted();
            const page = doc.addPage([own * TO_POINTS, sheet.height * TO_POINTS]);
            const shift = index ? top - from : 0;
            for (const op of ops) {
                if (op.bottom <= from + 0.5 || op.top >= to - 0.5) continue;
                if (op.kind !== 'fill' && op.top < from - 0.5) continue;
                await pause();
                const upper = Math.max(op.top, from) + shift;
                const lower = Math.min(op.bottom, to) + shift;
                const box = {
                    x: op.left * scale,
                    y: (height - lower) * scale,
                    width: (op.right - op.left) * scale,
                    height: (lower - upper) * scale,
                };
                if (op.turn) {
                    writeHidden(kit);
                    const [cos, sin] = [Math.cos(-op.turn.angle), Math.sin(-op.turn.angle)];
                    const x = op.turn.x * scale;
                    const y = (height - op.turn.y - shift) * scale;
                    page.pushOperators(
                        pushGraphicsState(),
                        concatTransformationMatrix(
                            cos,
                            sin,
                            -sin,
                            cos,
                            x - x * cos + y * sin,
                            y - x * sin - y * cos,
                        ),
                    );
                }
                if (op.kind === 'fill') page.drawRectangle({ ...box, color: inkFor(op.color) });
                else if (op.kind === 'word')
                    await drawWord(
                        kit,
                        page,
                        op,
                        { x: box.x, bottom: box.y, width: box.width, height: box.height },
                        scale,
                        endsWord(op, following.get(op)),
                    );
                else if (op.kind === 'link') {
                    if (extras) addLink(page, op.href, box);
                } else {
                    const image = kit.pictures.get(op.element) ?? (await pictureOf(doc, op));
                    if (image) {
                        kit.pictures.set(op.element, image);
                        page.drawImage(image, box);
                    }
                }
                if (op.turn) page.pushOperators(popGraphicsState());
            }
            writeHidden(kit);
        }
        context.progress(done + 1, sheets.length);
    }
    addOutline(doc, entries);
    return { bytes: await doc.save(), pages: doc.getPageCount(), words };
}

console.assert(
    turnOf('matrix(0, -1, 1, 0, 0, 0)') === -Math.PI / 2 && turnOf('none') === 0,
    'turned text keeps its angle',
);
console.assert(
    JSON.stringify(cutPages(250, { first: 100, next: 100 }, [{ top: 90, bottom: 110 }], [150])) ===
        JSON.stringify([
            [0, 90],
            [90, 150],
            [150, 250],
        ]),
    'pages end between lines and at asked breaks',
);
console.assert(
    generated('counter(a, lower-alpha) ")\\9 "', new Map([['a', 28]])) === 'ab)' &&
        roman(49) === 'xlix',
    'list numbers drawn by styles are worked out',
);
{
    const page = {} as PDFPage;
    const word = (text: string, x: number) => ({
        page,
        run: { text, x, y: 10, w: 30, size: 10, angle: 0 },
        isSpaced: true,
    });
    console.assert(
        joined(word('مرحبا', 100), word('بالعالم', 67))?.run.text === 'مرحبا بالعالم' &&
            !joined(word('আমার', 100), word('সোনার', 133)),
        'Arabic words on one line are one piece of hidden text',
    );
}
