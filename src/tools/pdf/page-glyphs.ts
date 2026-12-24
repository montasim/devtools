import {
    decodePDFRawStream,
    PDFArray,
    PDFDict,
    PDFName,
    PDFNumber,
    PDFRawStream,
    PDFRef,
    type PDFDocument,
    type PDFPage,
} from 'pdf-lib';

import type { Area } from '@/tools/images/options';
import { bytesFrom, contentOf, latin, tokensOf } from '@/tools/pdf/content';
import { fontCodes, type FontCodes } from '@/tools/pdf/font-codes';
import { turnsOf, visibleSize } from '@/tools/pdf/layout';

export type Matrix = [number, number, number, number, number, number];

export type Glyph = {
    stream: Stream;
    show: Show;
    code: number;
    font: FontCodes;
    fontRef: PDFRef;
    text: string;
    matrix: Matrix;
    advance: number;
    fill: string;
    mode: number;
};

type Show = {
    from: number;
    to: number;
    before: string;
    size: number;
    spacing: (code: number) => number;
    font: FontCodes;
    parts: (number | Glyph)[];
};

export type Stream = {
    content: string;
    resources?: PDFDict;
    parent?: { stream: Stream; name: string; dict: PDFDict };
    shows: Show[];
};

const IDENTITY: Matrix = [1, 0, 0, 1, 0, 0];

export const multiply = (a: Matrix, b: Matrix): Matrix => [
    a[0] * b[0] + a[1] * b[2],
    a[0] * b[1] + a[1] * b[3],
    a[2] * b[0] + a[3] * b[2],
    a[2] * b[1] + a[3] * b[3],
    a[4] * b[0] + a[5] * b[2] + b[4],
    a[4] * b[1] + a[5] * b[3] + b[5],
];

const ESCAPES: Record<string, string> = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' };

export function stringBytes(token: string) {
    if (token.startsWith('<')) {
        const hex = token.slice(1, -1).replace(/[^\da-f]/gi, '');
        return (hex.length % 2 ? `${hex}0` : hex).replace(/../g, (pair) =>
            String.fromCharCode(Number.parseInt(pair, 16)),
        );
    }
    return token
        .slice(1, -1)
        .replace(
            /\\([0-7]{1,3})|\\(\r\n|\r|\n)|\\([\s\S])|\r\n?/g,
            (_, octal?: string, joined?: string, char?: string) =>
                octal
                    ? String.fromCharCode(Number.parseInt(octal, 8) & 255)
                    : joined
                      ? ''
                      : char
                        ? (ESCAPES[char] ?? char)
                        : '\n',
        );
}

const FILLS = new Set(['g', 'rg', 'k', 'sc', 'scn']);
const DEEPEST = 6;

type State = {
    ctm: Matrix;
    space: string;
    fill: string;
    font?: FontCodes;
    fontRef?: PDFRef;
    size: number;
    letter: number;
    word: number;
    stretch: number;
    leading: number;
    rise: number;
    mode: number;
};

const within = (dict: PDFDict | undefined, name: string) => {
    const value = dict?.lookup(PDFName.of(name));
    return value instanceof PDFDict ? value : undefined;
};

export function pageGlyphs(doc: PDFDocument, page: PDFPage, fonts: Map<PDFRef, FontCodes>) {
    const glyphs: Glyph[] = [];
    const streams: Stream[] = [];
    const walk = (stream: Stream, start: State, depth: number) => {
        streams.push(stream);
        const tokens = tokensOf(stream.content);
        let state = { ...start };
        const saved: State[] = [];
        let text: Matrix = IDENTITY;
        let line: Matrix = IDENTITY;
        let operands = 0;
        const move = (x: number, y: number) => {
            line = multiply([1, 0, 0, 1, x, y], line);
            text = line;
        };
        for (const [index, token] of tokens.entries()) {
            if (!token.op) continue;
            const args = tokens.slice(operands, index).map((one) => one.text);
            const from = tokens[operands]?.from ?? token.from;
            operands = index + 1;
            const n = (at: number) => Number(args[at]) || 0;
            const op = token.text;
            if (op === 'q') saved.push({ ...state });
            else if (op === 'Q') state = saved.pop() ?? state;
            else if (op === 'cm')
                state.ctm = multiply([n(0), n(1), n(2), n(3), n(4), n(5)], state.ctm);
            else if (op === 'cs') {
                state.space = `${args.join(' ')} cs`;
                state.fill = state.space;
            } else if (FILLS.has(op))
                state.fill = `${op.startsWith('sc') ? `${state.space} ` : ''}${args.join(' ')} ${op}`;
            else if (op === 'BT') {
                text = IDENTITY;
                line = IDENTITY;
            } else if (op === 'Tf') {
                const name = PDFName.of((args[0] ?? '/').slice(1));
                const holder = within(stream.resources, 'Font');
                const dict = holder?.lookup(name);
                const raw = holder?.get(name);
                state.size = n(1);
                if (dict instanceof PDFDict && holder) {
                    const ref = raw instanceof PDFRef ? raw : doc.context.register(dict);
                    if (ref !== raw) holder.set(name, ref);
                    const known = fonts.get(ref) ?? fontCodes(dict);
                    fonts.set(ref, known);
                    state.font = known;
                    state.fontRef = ref;
                }
            } else if (op === 'Tc') state.letter = n(0);
            else if (op === 'Tw') state.word = n(0);
            else if (op === 'Tz') state.stretch = n(0) / 100;
            else if (op === 'TL') state.leading = n(0);
            else if (op === 'Ts') state.rise = n(0);
            else if (op === 'Tr') state.mode = n(0);
            else if (op === 'Td') move(n(0), n(1));
            else if (op === 'TD') {
                state.leading = -n(1);
                move(n(0), n(1));
            } else if (op === 'Tm') {
                line = [n(0), n(1), n(2), n(3), n(4), n(5)];
                text = line;
            } else if (op === 'T*') move(0, -state.leading);
            else if (op === 'Do') {
                const name = (args[0] ?? '/').slice(1);
                const form = within(stream.resources, 'XObject')?.lookup(PDFName.of(name));
                if (
                    !(form instanceof PDFRawStream) ||
                    form.dict.lookup(PDFName.of('Subtype')) !== PDFName.of('Form') ||
                    depth >= DEEPEST
                )
                    continue;
                const own = form.dict.lookup(PDFName.of('Matrix'));
                const matrix = (
                    own instanceof PDFArray
                        ? own
                              .asArray()
                              .map((_, at) => own.lookup(at))
                              .map((value) => (value instanceof PDFNumber ? value.asNumber() : 0))
                        : IDENTITY
                ) as Matrix;
                walk(
                    {
                        content: latin(decodePDFRawStream(form).decode()),
                        resources: within(form.dict, 'Resources') ?? stream.resources,
                        parent: { stream, name, dict: form.dict },
                        shows: [],
                    },
                    { ...state, ctm: multiply(matrix, state.ctm) },
                    depth + 1,
                );
            } else if (op === 'Tj' || op === 'TJ' || op === "'" || op === '"') {
                let before = '';
                if (op === '"') {
                    state.word = n(0);
                    state.letter = n(1);
                    before = `${args[0]} Tw ${args[1]} Tc `;
                }
                if (op === "'" || op === '"') {
                    before += 'T* ';
                    move(0, -state.leading);
                }
                const { font, fontRef, size, letter, word, stretch, rise } = state;
                if (!font || !fontRef || !size) continue;
                const show: Show = {
                    from,
                    to: token.to,
                    before,
                    size,
                    spacing: (code) => letter + (!font.wide && code === 32 ? word : 0),
                    font,
                    parts: [],
                };
                const step = (by: number) => {
                    text = multiply([1, 0, 0, 1, by, 0], text);
                };
                for (const part of op === '"' ? args.slice(2) : args) {
                    if (part === '[' || part === ']') continue;
                    if (!/^[(<]/.test(part)) {
                        const shift = Number(part) || 0;
                        show.parts.push(shift);
                        step((-shift / 1000) * size * stretch);
                        continue;
                    }
                    const bytes = stringBytes(part);
                    for (let at = 0; at < bytes.length; at += font.wide ? 2 : 1) {
                        const code = font.wide
                            ? bytes.charCodeAt(at) * 256 + (bytes.charCodeAt(at + 1) || 0)
                            : bytes.charCodeAt(at);
                        font.used.add(code);
                        const advance = (font.width(code) / 1000) * size;
                        const matrix = multiply(
                            multiply([size * stretch, 0, 0, size, 0, rise], text),
                            state.ctm,
                        );
                        const glyph: Glyph = {
                            stream,
                            show,
                            code,
                            font,
                            fontRef,
                            text: font.text(code),
                            matrix,
                            advance: font.width(code) / 1000,
                            fill: state.fill,
                            mode: state.mode,
                        };
                        show.parts.push(glyph);
                        glyphs.push(glyph);
                        step((advance + show.spacing(code)) * stretch);
                    }
                }
                stream.shows.push(show);
            }
        }
    };
    walk(
        { content: contentOf(page), resources: page.node.Resources(), shows: [] },
        {
            ctm: IDENTITY,
            space: '',
            fill: '0 g',
            size: 0,
            letter: 0,
            word: 0,
            stretch: 1,
            leading: 0,
            rise: 0,
            mode: 0,
        },
        0,
    );
    return { glyphs, streams };
}

export const codeHex = (font: FontCodes, code: number) =>
    code.toString(16).padStart(font.wide ? 4 : 2, '0');

export const round = (value: number) => String(Math.round(value * 10_000) / 10_000);

function shownWithout(show: Show, gone: ReadonlySet<Glyph>) {
    let words = '';
    let made = '';
    let shift = 0;
    const settle = () => {
        if (words) made += `<${words}>`;
        words = '';
    };
    for (const part of show.parts) {
        if (typeof part === 'number') shift += part;
        else if (gone.has(part))
            shift -= part.advance * 1000 + (show.spacing(part.code) / show.size) * 1000;
        else {
            if (shift) {
                settle();
                made += ` ${round(shift)} `;
                shift = 0;
            }
            words += codeHex(show.font, part.code);
        }
    }
    settle();
    if (shift) made += ` ${round(shift)}`;
    return `${show.before}[${made}] TJ`;
}

export function removeGlyphs(
    doc: PDFDocument,
    page: PDFPage,
    streams: Stream[],
    gone: ReadonlySet<Glyph>,
) {
    if (!gone.size) return;
    const changed = new Set([...gone].map((glyph) => glyph.stream));
    for (const stream of changed) if (stream.parent) changed.add(stream.parent.stream);
    const root = streams[0];
    const resources = root.resources?.clone(doc.context) ?? doc.context.obj({});
    page.node.set(PDFName.of('Resources'), resources);
    const places = new Map<Stream, PDFDict>([[root, resources]]);
    for (const stream of streams) {
        if (!changed.has(stream)) continue;
        let content = '';
        let at = 0;
        for (const show of stream.shows) {
            if (!show.parts.some((part) => typeof part !== 'number' && gone.has(part))) continue;
            content += stream.content.slice(at, show.from) + shownWithout(show, gone);
            at = show.to;
        }
        content += stream.content.slice(at);
        const { parent } = stream;
        if (!parent) {
            page.node.set(
                PDFName.of('Contents'),
                doc.context.register(doc.context.flateStream(bytesFrom(content))),
            );
            continue;
        }
        const holder = places.get(parent.stream) ?? resources;
        const forms = within(holder, 'XObject')?.clone(doc.context) ?? doc.context.obj({});
        const dict = parent.dict.clone(doc.context);
        const own = stream.resources?.clone(doc.context) ?? doc.context.obj({});
        dict.set(PDFName.of('Resources'), own);
        places.set(stream, own);
        for (const name of ['Filter', 'DecodeParms', 'Length']) dict.delete(PDFName.of(name));
        const made = doc.context.flateStream(bytesFrom(content));
        for (const [name, value] of dict.entries()) made.dict.set(name, value);
        forms.set(PDFName.of(parent.name), doc.context.register(made));
        holder.set(PDFName.of('XObject'), forms);
    }
}

export function onPage(page: PDFPage, x: number, y: number) {
    const crop = page.getCropBox();
    const turn = turnsOf(page);
    const { height } = visibleSize(page);
    const [across, up] =
        turn === 90
            ? [y - crop.y, crop.x + crop.width - x]
            : turn === 180
              ? [crop.x + crop.width - x, crop.y + crop.height - y]
              : turn === 270
                ? [crop.y + crop.height - y, x - crop.x]
                : [x - crop.x, y - crop.y];
    return { x: across, y: height - up };
}

export function glyphCorners(page: PDFPage, { matrix, advance }: Glyph) {
    const [a, b, c, d, e, f] = matrix;
    return [
        [0, -0.24],
        [advance, -0.24],
        [0, 0.86],
        [advance, 0.86],
    ].map(([x, y]) => onPage(page, a * x + c * y + e, b * x + d * y + f));
}

export function areaOf(page: PDFPage, glyphs: Glyph[]): Area {
    const { width, height } = visibleSize(page);
    const corners = glyphs.flatMap((glyph) => glyphCorners(page, glyph));
    const xs = corners.map((corner) => corner.x / width);
    const ys = corners.map((corner) => corner.y / height);
    const [x, y] = [Math.min(...xs), Math.min(...ys)];
    return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

console.assert(
    stringBytes('(a\\)\\101\\n)') === 'a)A\n' && stringBytes('<41 4>') === 'A@',
    'text in page content is read',
);
