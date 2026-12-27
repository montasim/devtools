import type { PDFPageProxy } from 'pdfjs-dist';

import { BULLET, bodySize, NUMBERED } from '@/tools/pdf/line-kinds';

export type Family = 'sans' | 'serif' | 'mono';

export type Run = {
    text: string;
    x: number;
    y: number;
    w: number;
    size: number;
    bold: boolean;
    italic: boolean;
    family: Family;
    font: string;
    color: string;
    angle: number;
    spaced?: boolean;
};

export type Box = { x: number; y: number; w: number; h: number };
export type Cell = { text: string; bold: boolean; span: number };
export type Grid = Box & { widths: number[]; rows: Cell[][]; ruled: boolean };
export type Piece = Box & {
    runs: Run[];
    base: number;
    size: number;
    text: string;
    grid?: Grid;
    picture?: boolean;
};
export type Zone = { left: number; right: number; pieces: Piece[] };
export type Rule = { across: boolean; at: number; from: number; to: number };

const LEAST_RULE = 6;
const THIN = 2.5;
const NEAR = 3;

const bold = (name: string) => /bold|black|heavy|semibold|demi|[-,]bd\b/i.test(name);
const italic = (name: string) => /italic|oblique|[-,]it\b/i.test(name);

const familyOf = (generic: string, name: string): Family => {
    if (/mono|courier|consol|menlo|code/i.test(`${generic} ${name}`)) return 'mono';
    if (/sans|arial|helvet|calibri|verdana|segoe|roboto|inter/i.test(name)) return 'sans';
    if (/times|serif|georgia|garamond|cambria|roman|book|minion|palatino/i.test(name))
        return 'serif';
    return generic === 'serif' ? 'serif' : 'sans';
};

const ODD_NAME = /^(?:g_|f\d|tt\d|cid|font|unknown|[a-z]{1,2}\d*$)/i;

const KNOWN: [RegExp, string][] = [
    [/^helvetica|^arial|^liberationsans|^nimbussans/i, 'Arial'],
    [/^times|^liberationserif|^nimbusroman/i, 'Times New Roman'],
    [/^courier|^liberationmono|^nimbusmono/i, 'Courier New'],
];
const DEFAULTS: Record<Family, string> = {
    sans: 'Arial',
    serif: 'Times New Roman',
    mono: 'Courier New',
};

export function fontName(raw: string, family: Family) {
    const plain = raw
        .replace(/^[A-Z]{6}\+/, '')
        .split(/[-,]/)[0]
        .replace(/(?:PS)?MT$|PSMT$|(?:Bold|Italic|Oblique|Regular)+$/g, '');
    const known = KNOWN.find(([pattern]) => pattern.test(plain));
    if (known) return known[1];
    if (!plain || ODD_NAME.test(plain)) return DEFAULTS[family];
    return plain.replace(/([a-z])([A-Z])/g, '$1 $2');
}

type Matrix = [number, number, number, number, number, number];

const times = (a: Matrix, b: Matrix): Matrix => [
    a[0] * b[0] + a[2] * b[1],
    a[1] * b[0] + a[3] * b[1],
    a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3],
    a[0] * b[4] + a[2] * b[5] + a[4],
    a[1] * b[4] + a[3] * b[5] + a[5],
];

const point = (m: Matrix, x: number, y: number): [number, number] => [
    m[0] * x + m[2] * y + m[4],
    m[1] * x + m[3] * y + m[5],
];

type FontLook = { name?: string; bold?: boolean; italic?: boolean; black?: boolean };

export async function textRuns(page: PDFPageProxy): Promise<Run[]> {
    const { items, styles } = await page.getTextContent();
    const view = page.getViewport({ scale: 1 }).transform as Matrix;
    const runs: Run[] = [];
    let spaced = false;
    for (const item of items) {
        if (!('str' in item)) continue;
        if (!item.str.trim()) {
            spaced ||= item.str.length > 0;
            continue;
        }
        const t = times(view, item.transform as Matrix);
        const look = (
            page.commonObjs.has(item.fontName) ? page.commonObjs.get(item.fontName) : undefined
        ) as FontLook | undefined;
        const raw = look?.name ?? '';
        const family = familyOf(styles[item.fontName]?.fontFamily ?? '', raw);
        const lead = item.str.length - item.str.trimStart().length;
        const share = item.width / Math.max(1, item.str.length);
        const angle = Math.atan2(t[1], t[0]);
        runs.push({
            text: item.str.trim(),
            x: t[4] + (angle ? 0 : lead * share * 0.6),
            y: t[5],
            w: item.width,
            size: Math.hypot(t[2], t[3]) || item.height || 10,
            bold: Boolean(look?.bold ?? look?.black) || bold(raw),
            italic: Boolean(look?.italic) || italic(raw),
            family,
            font: fontName(raw, family),
            color: '#000000',
            angle: Math.abs(angle) < 0.03 ? 0 : (angle * 180) / Math.PI,
            spaced: spaced || lead > 0,
        });
        spaced = /\s$/.test(item.str);
    }
    return runs;
}

function rulesOf(path: ArrayLike<number>, matrix: Matrix, stroked: boolean) {
    const rules: Rule[] = [];
    let start: [number, number] = [0, 0];
    let last: [number, number] = [0, 0];
    let box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    const grow = ([x, y]: [number, number]) => {
        box = {
            left: Math.min(box.left, x),
            right: Math.max(box.right, x),
            top: Math.min(box.top, y),
            bottom: Math.max(box.bottom, y),
        };
    };
    const edge = (from: [number, number], to: [number, number]) => {
        const wide = Math.abs(to[0] - from[0]);
        const tall = Math.abs(to[1] - from[1]);
        if (tall < 1 && wide >= LEAST_RULE)
            rules.push({
                across: true,
                at: from[1],
                from: Math.min(from[0], to[0]),
                to: Math.max(from[0], to[0]),
            });
        else if (wide < 1 && tall >= LEAST_RULE)
            rules.push({
                across: false,
                at: from[0],
                from: Math.min(from[1], to[1]),
                to: Math.max(from[1], to[1]),
            });
    };
    const settle = () => {
        const wide = box.right - box.left;
        const tall = box.bottom - box.top;
        if (!stroked && tall <= THIN && wide >= LEAST_RULE)
            edge([box.left, (box.top + box.bottom) / 2], [box.right, (box.top + box.bottom) / 2]);
        else if (!stroked && wide <= THIN && tall >= LEAST_RULE)
            edge([(box.left + box.right) / 2, box.top], [(box.left + box.right) / 2, box.bottom]);
        box = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
    };
    const STEPS = [2, 2, 6, 4, 0];
    for (let at = 0; at < path.length;) {
        const op = path[at] ?? 4;
        const size = STEPS[op] ?? 0;
        at += 1;
        if (op === 4) {
            if (stroked) edge(last, start);
            last = start;
            continue;
        }
        const next = point(matrix, path[at + size - 2] ?? 0, path[at + size - 1] ?? 0);
        at += size;
        if (op === 0) {
            settle();
            start = next;
        } else if (op === 1 && stroked) edge(last, next);
        grow(next);
        last = next;
    }
    settle();
    return rules;
}

export const WORD_PICTURE = 'WordPicture';

export async function drawnOn(page: PDFPageProxy) {
    const { OPS } = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const list = await page.getOperatorList();
    const view = page.getViewport({ scale: 1 });
    const strokes = new Set<number>([
        OPS.stroke,
        OPS.closeStroke,
        OPS.fillStroke,
        OPS.eoFillStroke,
        OPS.closeFillStroke,
        OPS.closeEOFillStroke,
    ]);
    const fills = new Set<number>([OPS.fill, OPS.eoFill]);
    const images = new Set<number>([
        OPS.paintImageXObject,
        OPS.paintInlineImageXObject,
        OPS.paintImageMaskXObject,
    ]);
    let matrix = view.transform as Matrix;
    const kept: Matrix[] = [];
    const rules: Rule[] = [];
    const pictures: Box[] = [];
    const words: Box[] = [];
    const marks: boolean[] = [];
    for (const [index, fn] of list.fnArray.entries()) {
        const args = list.argsArray[index] as unknown[] | null;
        if (fn === OPS.save) kept.push(matrix);
        else if (fn === OPS.restore) matrix = kept.pop() ?? matrix;
        else if (fn === OPS.transform) matrix = times(matrix, args as unknown as Matrix);
        else if (fn === OPS.beginMarkedContent || fn === OPS.beginMarkedContentProps)
            marks.push((args?.[0] as { name?: string } | undefined)?.name === WORD_PICTURE);
        else if (fn === OPS.endMarkedContent) marks.pop();
        else if (fn === OPS.paintFormXObjectBegin) {
            kept.push(matrix);
            const own = args?.[0] as ArrayLike<number> | null;
            if (own) matrix = times(matrix, Array.from(own) as Matrix);
        } else if (fn === OPS.paintFormXObjectEnd) matrix = kept.pop() ?? matrix;
        else if (fn === OPS.constructPath) {
            const op = args?.[0] as number;
            const path = (args?.[1] as unknown[] | undefined)?.[0];
            if (!path || typeof (path as ArrayLike<number>).length !== 'number') continue;
            if (strokes.has(op)) rules.push(...rulesOf(path as ArrayLike<number>, matrix, true));
            else if (fills.has(op))
                rules.push(...rulesOf(path as ArrayLike<number>, matrix, false));
        } else if (images.has(fn)) {
            const corners = [point(matrix, 0, 0), point(matrix, 1, 0), point(matrix, 0, 1)];
            corners.push(point(matrix, 1, 1));
            const xs = corners.map(([x]) => Math.min(view.width, Math.max(0, x)));
            const ys = corners.map(([, y]) => Math.min(view.height, Math.max(0, y)));
            const box = { x: Math.min(...xs), y: Math.min(...ys), w: 0, h: 0 };
            box.w = Math.max(...xs) - box.x;
            box.h = Math.max(...ys) - box.y;
            if (marks.includes(true)) words.push(box);
            else if (box.w > 2 && box.h > 2) pictures.push(box);
        }
    }
    return {
        rules,
        words,
        pictures: joined(pictures).filter(({ w, h }) => w >= 12 && h >= 12),
    };
}

const touches = (a: Box, b: Box, room = 1) =>
    a.x <= b.x + b.w + room &&
    b.x <= a.x + a.w + room &&
    a.y <= b.y + b.h + room &&
    b.y <= a.y + a.h + room;

const around = (a: Box, b: Box): Box => {
    const x = Math.min(a.x, b.x);
    const y = Math.min(a.y, b.y);
    return {
        x,
        y,
        w: Math.max(a.x + a.w, b.x + b.w) - x,
        h: Math.max(a.y + a.h, b.y + b.h) - y,
    };
};

export function joined(boxes: Box[]) {
    const made: Box[] = [];
    for (const box of boxes) {
        let grown = box;
        for (let at = made.length - 1; at >= 0; at--)
            if (touches(made[at], grown)) grown = around(grown, made.splice(at, 1)[0]);
        made.push(grown);
    }
    return made;
}

export const snapped = (values: number[]) =>
    values
        .sort((a, b) => a - b)
        .reduce<number[]>((kept, value) => {
            const last = kept.at(-1);
            if (last === undefined || value - last > NEAR) kept.push(value);
            return kept;
        }, []);

export function wordsIn(runs: Run[]) {
    return runs.reduce((text, run, index) => {
        const before = runs[index - 1];
        if (!before) return run.text;
        const gap = run.x - (before.x + before.w);
        return `${text}${run.spaced || gap > Math.max(run.size, before.size) * 0.18 ? ' ' : ''}${run.text}`;
    }, '');
}

export function rowsOf(runs: Run[]) {
    const rows: { y: number; size: number; runs: Run[] }[] = [];
    for (const run of [...runs].sort((a, b) => a.y - b.y || a.x - b.x)) {
        const row = rows.findLast(
            (one) => Math.abs(one.y - run.y) <= 0.42 * Math.max(one.size, run.size),
        );
        if (row) {
            row.runs.push(run);
            if (run.size > row.size) Object.assign(row, { size: run.size, y: run.y });
        } else rows.push({ y: run.y, size: run.size, runs: [run] });
    }
    return rows.sort((a, b) => a.y - b.y).map((row) => row.runs.sort((a, b) => a.x - b.x));
}

const cellOf = (runs: Run[], span = 1): Cell => ({
    text: rowsOf(runs)
        .map(wordsIn)
        .reduce(
            (text, line) =>
                /[a-z]-$/.test(text) && /^[a-z]/.test(line)
                    ? text.slice(0, -1) + line
                    : text
                      ? `${text} ${line}`
                      : line,
            '',
        ),
    bold: runs.length > 0 && runs.every((run) => run.bold),
    span,
});

export function ruleSets(rules: Rule[]) {
    const group = rules.map((_, index) => index);
    const root = (index: number): number =>
        group[index] === index ? index : (group[index] = root(group[index]));
    const upright = rules.flatMap((rule, index) => (rule.across ? [] : [index]));
    const level = rules.flatMap((rule, index) => (rule.across ? [index] : []));
    for (const v of upright)
        for (const h of level) {
            const down = rules[v];
            const flat = rules[h];
            if (
                down.at >= flat.from - NEAR &&
                down.at <= flat.to + NEAR &&
                flat.at >= down.from - NEAR &&
                flat.at <= down.to + NEAR
            )
                group[root(v)] = root(h);
        }
    const sets = new Map<number, Rule[]>();
    for (const [index, rule] of rules.entries())
        sets.set(root(index), [...(sets.get(root(index)) ?? []), rule]);
    return [...sets.values()];
}

export function ruledGrids(rules: Rule[], runs: Run[]) {
    const grids: Grid[] = [];
    let left = runs;
    for (const set of ruleSets(rules)) {
        const xs = snapped(set.filter((rule) => !rule.across).map((rule) => rule.at));
        const ys = snapped(set.filter((rule) => rule.across).map((rule) => rule.at));
        if (xs.length < 3 || ys.length < 3) continue;
        const [x, y] = [xs[0], ys[0]];
        const box = { x, y, w: (xs.at(-1) ?? x) - x, h: (ys.at(-1) ?? y) - y };
        const inside = left.filter(
            (run) =>
                run.x + run.w / 2 > box.x &&
                run.x + run.w / 2 < box.x + box.w &&
                run.y - run.size * 0.3 > box.y &&
                run.y - run.size * 0.3 < box.y + box.h,
        );
        if (!inside.length) continue;
        const wall = (at: number, middle: number) =>
            set.some(
                (rule) =>
                    !rule.across &&
                    Math.abs(rule.at - at) <= NEAR &&
                    rule.from <= middle &&
                    rule.to >= middle,
            );
        const rows = ys.slice(1).map((bottom, row) => {
            const top = ys[row];
            const mine = inside.filter((run) => {
                const middle = run.y - run.size * 0.3;
                return middle > top && middle <= bottom;
            });
            const cells: Cell[] = [];
            for (let column = 0; column < xs.length - 1;) {
                let end = column + 1;
                while (end < xs.length - 1 && !wall(xs[end], (top + bottom) / 2)) end += 1;
                cells.push(
                    cellOf(
                        mine.filter((run) => {
                            const middle = run.x + run.w / 2;
                            return middle > xs[column] && middle <= xs[end];
                        }),
                        end - column,
                    ),
                );
                column = end;
            }
            return cells;
        });
        if (Math.max(...rows.map((row) => row.length)) < 2) continue;
        left = left.filter((run) => !inside.includes(run));
        grids.push({
            ...box,
            widths: xs.slice(1).map((edge, index) => edge - xs[index]),
            rows,
            ruled: true,
        });
    }
    return { grids, left };
}

const MARK = /^(?:[•◦▪▫‣●○■□\uf0b7\uf0a7–-]|\(?(?:\d{1,3}|[a-z]|[ivx]{1,4})[.)])$/i;

function pieceOf(runs: Run[]): Piece {
    const [first] = runs;
    const size = Math.max(...runs.map((run) => run.size));
    const last = runs.reduce((most, run) => Math.max(most, run.x + run.w), 0);
    const base = (runs.find((run) => run.size === size) ?? first).y;
    return {
        runs,
        base,
        size,
        text: wordsIn(runs),
        x: first.x,
        y: base - size * 0.8,
        w: last - first.x,
        h: size,
    };
}

export function piecesOf(runs: Run[]) {
    return rowsOf(runs).flatMap((row) => {
        const parts: Run[][] = [];
        for (const run of row) {
            const part = parts.at(-1);
            const before = part?.at(-1);
            const gap = before ? run.x - (before.x + before.w) : 0;
            const marker = part?.length === 1 && MARK.test(part[0].text) && gap < run.size * 5;
            if (part && before && (marker || gap <= 0.9 * Math.max(run.size, before.size)))
                part.push(run);
            else parts.push([run]);
        }
        return parts.map(pieceOf);
    });
}

const LEAST_LINES = 5;
const LEAST_LETTERS = 18;

const letters = (pieces: Piece[]) =>
    pieces.reduce((sum, piece) => sum + piece.text.length, 0) / Math.max(1, pieces.length);

function gutterOf(pieces: Piece[], left: number, right: number) {
    let best: { at: number; crossing: number; gap: number } | undefined;
    for (let at = left + (right - left) * 0.2; at < left + (right - left) * 0.8; at += 2) {
        const before = pieces.filter((one) => one.x + one.w <= at);
        const after = pieces.filter((one) => one.x >= at);
        const crossing = pieces.length - before.length - after.length;
        if (before.length < LEAST_LINES || after.length < LEAST_LINES) continue;
        if (crossing > pieces.length * 0.35) continue;
        if (letters(before) < LEAST_LETTERS || letters(after) < LEAST_LETTERS) continue;
        const gap =
            Math.min(...after.map((one) => one.x)) -
            Math.max(...before.map((one) => one.x + one.w));
        if (gap < 7) continue;
        if (!best || crossing < best.crossing || (crossing === best.crossing && gap > best.gap))
            best = { at, crossing, gap };
    }
    return best?.at;
}

export function zonesOf(pieces: Piece[]): Zone[] {
    if (!pieces.length) return [];
    const left = Math.min(...pieces.map((one) => one.x));
    const right = Math.max(...pieces.map((one) => one.x + one.w));
    const written = pieces.filter((one) => one.runs.length);
    const at = gutterOf(written, left, right);
    const sorted = [...pieces].sort((a, b) => a.y - b.y || a.x - b.x);
    if (at === undefined) return [{ left, right, pieces: sorted }];
    const zones: Zone[] = [];
    let open: Piece[] = [];
    const settle = () => {
        const before = open.filter((one) => one.x + one.w <= at);
        const after = open.filter((one) => one.x >= at);
        zones.push(...zonesOf(before), ...zonesOf(after));
        open = [];
    };
    for (const piece of sorted) {
        if (piece.x + piece.w <= at || piece.x >= at) {
            open.push(piece);
            continue;
        }
        const last = zones.at(-1);
        if (!open.length && last && last.left === left && last.right === right)
            last.pieces.push(piece);
        else {
            settle();
            zones.push({ left, right, pieces: [piece] });
        }
    }
    settle();
    return zones;
}

const overlap = (a: { x: number; w: number }, b: { x: number; w: number }) =>
    Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);

function columnsOf(rows: Piece[][]) {
    const most = Math.max(...rows.map((row) => row.length));
    const spans = rows
        .filter((row) => row.length === most)
        .flat()
        .map(({ x, w }) => ({ x, w }))
        .sort((a, b) => a.x - b.x);
    const columns: { x: number; w: number }[] = [];
    for (const span of spans) {
        const last = columns.at(-1);
        if (last && span.x <= last.x + last.w) last.w = Math.max(last.w, span.x + span.w - last.x);
        else columns.push({ ...span });
    }
    return columns;
}

function gridFrom(rows: Piece[][]): Grid | undefined {
    const columns = columnsOf(rows);
    if (columns.length < 2 || rows.length < (columns.length > 2 ? 2 : 3)) return undefined;
    const made: { base: number; cells: Run[][] }[] = [];
    for (const row of rows) {
        const cells: Run[][] = columns.map(() => []);
        for (const piece of row) {
            const nearest = columns
                .map((column, index) => ({ index, shared: overlap(column, piece) }))
                .sort((a, b) => b.shared - a.shared)[0];
            cells[nearest.index].push(...piece.runs);
        }
        const above = made.at(-1);
        const filled = cells.filter((cell) => cell.length).length;
        const { base, size } = row[0];
        if (
            above &&
            !cells[0].length &&
            filled < columns.length &&
            base - above.base < size * 1.7
        ) {
            cells.forEach((cell, index) => above.cells[index].push(...cell));
            above.base = base;
        } else made.push({ base, cells });
    }
    const filled = made.flatMap((row) => row.cells).filter((cell) => cell.length).length;
    if (made.length < 2 || filled < made.length * columns.length * 0.5) return undefined;
    const pieces = rows.flat();
    const box = pieces.reduce<Box>((all, piece) => around(all, piece), pieces[0]);
    return {
        ...{ x: box.x, y: box.y, w: box.w, h: box.h },
        widths: columns.map(
            (column, index) => (columns[index + 1]?.x ?? box.x + box.w + 6) - column.x,
        ),
        rows: made.map((row) => row.cells.map((cell) => cellOf(cell))),
        ruled: false,
    };
}

export const gridPiece = (grid: Grid): Piece => ({
    x: grid.x,
    y: grid.y,
    w: grid.w,
    h: grid.h,
    runs: [],
    base: grid.y,
    size: 0,
    text: '',
    grid,
});

export function withTables(pieces: Piece[]): Piece[] {
    const rows: Piece[][] = [];
    for (const piece of pieces) {
        const row = rows.at(-1);
        if (
            row &&
            piece.runs.length &&
            row[0].runs.length &&
            Math.abs(row[0].base - piece.base) < 1.5
        )
            row.push(piece);
        else rows.push([piece]);
    }
    for (const row of rows) row.sort((a, b) => a.x - b.x);
    const made: Piece[] = [];
    let open: Piece[][] = [];
    const settle = () => {
        const grid = open.length ? gridFrom(open) : undefined;
        made.push(...(grid ? [gridPiece(grid)] : open.flat()));
        open = [];
    };
    for (const row of rows) {
        const last = open.at(-1)?.[0];
        const near = last && row[0].base - last.base < Math.max(row[0].size, last.size) * 3.2;
        const several = row.length > 1;
        const wrapped =
            last !== undefined &&
            row[0].runs.length > 0 &&
            row[0].base - last.base < row[0].size * 1.7 &&
            open.some(
                (one) => one.length > 1 && one.slice(1).some((p) => overlap(p, row[0]) > 0),
            ) &&
            row[0].x > open[0][0].x + 4;
        if ((several && (near || !open.length)) || wrapped) open.push(row);
        else {
            settle();
            if (several) open.push(row);
            else made.push(row[0]);
        }
    }
    settle();
    return made;
}

export type Align = 'left' | 'center' | 'right';
export type Block = {
    kind: 'h1' | 'h2' | 'h3' | 'bullet' | 'number' | 'p' | 'table' | 'picture';
    text: string;
    lines: Piece[][];
    align: Align;
    size: number;
    gap: number;
    box: Box;
    grid?: Grid;
};

const alignOf = (line: Box, zone: Zone): Align => {
    const wide = zone.right - zone.left;
    const before = line.x - zone.left;
    const after = zone.right - line.x - line.w;
    if (before > wide * 0.05 && Math.abs(before - after) < wide * 0.03) return 'center';
    if (before > wide * 0.35 && after < wide * 0.02) return 'right';
    return 'left';
};

const lineText = (line: Piece[]) => line.map((piece) => piece.text).join('\t');

const boxOf = (line: Piece[]) => line.reduce<Box>((all, piece) => around(all, piece), line[0]);

export function blocksIn(zone: Zone, body: number): Block[] {
    const lines: Piece[][] = [];
    for (const piece of zone.pieces) {
        const line = lines.at(-1);
        if (
            line &&
            piece.runs.length &&
            line[0].runs.length &&
            Math.abs(line[0].base - piece.base) < 1.5
        )
            line.push(piece);
        else lines.push([piece]);
    }
    const blocks: Block[] = [];
    let open: Block | undefined;
    let last: Piece[] | undefined;
    for (const line of lines) {
        const [piece] = line;
        const box = boxOf(line);
        const gap = last ? piece.y - (last[0].y + last[0].h) : 0;
        if (!piece.runs.length) {
            blocks.push({
                kind: piece.grid ? 'table' : 'picture',
                text: '',
                lines: [],
                align: alignOf(box, zone),
                size: 0,
                gap,
                box,
                grid: piece.grid,
            });
            open = undefined;
            last = line;
            continue;
        }
        const text = lineText(line);
        const size = Math.max(...line.map((one) => one.size));
        const ratio = text.length <= 120 ? size / body : 1;
        const heading =
            ratio >= 1.12 ? (ratio >= 1.6 ? 'h1' : ratio >= 1.3 ? 'h2' : 'h3') : undefined;
        const kind =
            heading ?? (BULLET.test(text) ? 'bullet' : NUMBERED.test(text) ? 'number' : 'p');
        const align = alignOf(box, zone);
        const before = open?.lines.at(-1);
        const beforeBox = before ? boxOf(before) : undefined;
        const first = (text.split(/\s/)[0]?.length ?? 1) / text.length;
        const fits =
            beforeBox !== undefined &&
            open?.align === 'left' &&
            first * box.w + size * 0.3 < zone.right - beforeBox.x - beforeBox.w;
        const same =
            open !== undefined &&
            before !== undefined &&
            beforeBox !== undefined &&
            (kind === 'p' || (heading !== undefined && kind === open.kind)) &&
            Math.abs(open.size - size) < open.size * 0.1 &&
            piece.base - before[0].base < Math.max(size, open.size) * 1.75 &&
            before.every((one) => one.runs.every((run) => run.bold)) ===
                line.every((one) => one.runs.every((run) => run.bold)) &&
            line.length === 1 &&
            before.length === 1 &&
            (open.align === align || open.align === 'left') &&
            !fits &&
            !(
                open.kind === 'p' &&
                open.lines.length > 0 &&
                box.x > beforeBox.x + size * 0.9 &&
                align === 'left'
            );
        if (same && open && before) {
            open.text =
                /[a-z]-$/.test(open.text) && /^[a-z]/.test(text)
                    ? open.text.slice(0, -1) + text
                    : `${open.text} ${text}`;
            open.lines.push(line);
            open.box = around(open.box, box);
        } else {
            open = { kind, text, lines: [line], align, size, gap, box };
            blocks.push(open);
        }
        last = line;
    }
    return blocks;
}

export type PageDrawing = { runs: Run[]; rules: Rule[]; pictures: Box[] };

export function laidOut({ runs, rules, pictures }: PageDrawing): Zone[] {
    const level = runs.filter((run) => !run.angle);
    const { grids, left } = ruledGrids(rules, level);
    const pieces = [
        ...piecesOf(left),
        ...grids.map(gridPiece),
        ...pictures.map((box): Piece => ({
            ...gridPiece({ ...box, widths: [], rows: [], ruled: false }),
            grid: undefined,
            picture: true,
        })),
    ];
    const zones = zonesOf(pieces).map((zone) => ({ ...zone, pieces: withTables(zone.pieces) }));
    const turned = runs.filter((run) => run.angle).map((run) => pieceOf([run]));
    if (turned.length) zones.push({ left: 0, right: 0, pieces: turned });
    return zones;
}

export const pageBlocks = (zones: Zone[], body: number) =>
    zones.flatMap((zone) => blocksIn(zone, body));

export const bodyOf = (pages: Zone[][]) =>
    bodySize(
        pages
            .flat()
            .flatMap((zone) => zone.pieces)
            .map(({ size, text }) => ({ size, text })),
    );

const probe = (text: string, x: number, y: number, w = text.length * 5, size = 10): Run => ({
    text,
    x,
    y,
    w,
    size,
    bold: false,
    italic: false,
    family: 'sans',
    font: 'Arial',
    color: '#000000',
    angle: 0,
});
const page = laidOut({
    runs: [
        probe('Totals', 50, 40, 60, 20),
        ...['Tea|2', 'Coffee|14', 'Milk|3'].flatMap((row, index) => {
            const [name = '', amount = ''] = row.split('|');
            return [probe(name, 50, 80 + index * 14), probe(amount, 200, 80 + index * 14)];
        }),
        probe('A long line of plain words that runs on to', 50, 160, 200),
        probe('the next line.', 50, 172, 60),
    ],
    rules: [],
    pictures: [],
});
const blocks = pageBlocks(page, 10);
console.assert(
    blocks.map((block) => block.kind).join() === 'h1,table,p' &&
        blocks[1]?.grid?.rows[1]?.map((cell) => cell.text).join() === 'Coffee,14' &&
        blocks[2]?.text.endsWith('runs on to the next line.'),
    'headings, tables and wrapped paragraphs are told apart',
);
const line = (across: boolean, at: number, from: number, to: number) => ({ across, at, from, to });
const box = ruledGrids(
    [
        ...[0, 20, 40].map((y) => line(true, y, 0, 100)),
        line(false, 0, 0, 40),
        line(false, 50, 20, 40),
        line(false, 100, 0, 40),
    ],
    [probe('Both', 40, 14, 20), probe('a', 10, 34, 5), probe('b', 60, 34, 5)],
).grids[0];
console.assert(
    JSON.stringify(box?.rows.map((row) => row.map((cell) => [cell.text, cell.span]))) ===
        '[[["Both",2]],[["a",1],["b",1]]]',
    'ruled tables keep joined cells',
);
console.assert(
    fontName('ABCDEF+Arial-BoldMT', 'sans') === 'Arial' &&
        fontName('XYZABC+OpenSans-Regular', 'sans') === 'Open Sans' &&
        fontName('g_d0_f1', 'serif') === 'Times New Roman',
    'font names are cleaned for Office',
);
