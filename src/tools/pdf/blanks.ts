import type { PDFPageProxy } from 'pdfjs-dist';

import { emWidth } from '@/lib/em-width';
import type { PdfMark } from '@/tools/pdf/options';
import {
    drawnOn,
    piecesOf,
    ruleSets,
    snapped,
    textRuns,
    type Box,
    type Piece,
    type Rule,
    type Run,
} from '@/tools/pdf/page-layout';
import { readPdf } from '@/tools/pdf/raster';

type Blank = Box & { label: string; size: number };

export const MOST_BLANKS = 400;
export const BLANK_INK = '#111827';

const LEAST_WIDTH = 24;
const PAD = 3;
const NEAR = 3;
const GAP = /_{3,}|\.{6,}|…{2,}/g;
const RULER = '100px Arial, Helvetica, sans-serif';

const named = (text: string) =>
    text
        .replace(GAP, ' ')
        .replace(/\s+/g, ' ')
        .replace(/[\s:：]+$/, '')
        .trim()
        .slice(0, 60);

const sized = (size: number) => Math.min(12, Math.max(8, size));

const meets = (a: Box, b: Box) =>
    a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;

const strip = (x: number, base: number, w: number, size: number): Box => ({
    x,
    y: base - size * 1.35,
    w,
    h: size * 1.4,
});

type Room = Box & { row: number; column: number; pieces: Piece[] };

function roomsOf(set: Rule[], pieces: Piece[]): Room[] {
    const upright = set.filter((rule) => !rule.across);
    const level = set.filter((rule) => rule.across);
    const xs = snapped(upright.map((rule) => rule.at));
    const ys = snapped(level.map((rule) => rule.at));
    if (xs.length < 2 || ys.length < 2) return [];
    const wall = (rules: Rule[], at: number, middle: number) =>
        rules.some(
            (rule) => Math.abs(rule.at - at) <= NEAR && rule.from <= middle && rule.to >= middle,
        );
    const across = xs.length - 1;
    const down = ys.length - 1;
    const slots = Array.from({ length: across * down }, (_, index) => index);
    const root = (index: number): number =>
        slots[index] === index ? index : (slots[index] = root(slots[index] ?? index));
    const middleX = (column: number) => ((xs[column] ?? 0) + (xs[column + 1] ?? 0)) / 2;
    const middleY = (row: number) => ((ys[row] ?? 0) + (ys[row + 1] ?? 0)) / 2;
    for (let row = 0; row < down; row++)
        for (let column = 0; column < across; column++) {
            const at = row * across + column;
            if (column + 1 < across && !wall(upright, xs[column + 1] ?? 0, middleY(row)))
                slots[root(at + 1)] = root(at);
            if (row + 1 < down && !wall(level, ys[row + 1] ?? 0, middleX(column)))
                slots[root(at + across)] = root(at);
        }
    const groups = new Map<number, number[]>();
    for (const index of slots.keys())
        groups.set(root(index), [...(groups.get(root(index)) ?? []), index]);
    return [...groups.values()].flatMap((group): Room[] => {
        const rows = group.map((index) => Math.floor(index / across));
        const columns = group.map((index) => index % across);
        const [top, bottom] = [Math.min(...rows), Math.max(...rows)];
        const [left, right] = [Math.min(...columns), Math.max(...columns)];
        if (group.length !== (bottom - top + 1) * (right - left + 1)) return [];
        const [x, y] = [xs[left] ?? 0, ys[top] ?? 0];
        const [end, base] = [xs[right + 1] ?? 0, ys[bottom + 1] ?? 0];
        const closed =
            rows.every(
                (row) => wall(upright, x, middleY(row)) && wall(upright, end, middleY(row)),
            ) &&
            columns.every(
                (column) => wall(level, y, middleX(column)) && wall(level, base, middleX(column)),
            );
        if (!closed) return [];
        const box = { x, y, w: end - x, h: base - y };
        const inside = pieces.filter(
            (piece) =>
                piece.x + piece.w / 2 > x &&
                piece.x + piece.w / 2 < end &&
                piece.base - piece.size * 0.3 > y &&
                piece.base - piece.size * 0.3 < base,
        );
        return [{ ...box, row: top, column: left, pieces: inside }];
    });
}

function roomBlank(box: Box, label: string, size: number): Blank[] {
    const inner = { x: box.x + PAD, y: box.y + 1, w: box.w - PAD * 2, h: box.h - 2 };
    if (inner.w < LEAST_WIDTH || inner.h < 9) return [];
    const letter = Math.min(sized(size), inner.h / 1.2);
    const tall = letter * 1.4;
    return inner.h < letter * 2.6
        ? [{ ...inner, y: inner.y + (inner.h - tall) / 2, h: tall, label, size: letter }]
        : [{ ...inner, y: inner.y + 2, h: inner.h - 4, label, size: letter }];
}

function roomBlanks(rooms: Room[], usual: number): Blank[] {
    const wordsOf = (room: Room) => named(room.pieces.map((piece) => piece.text).join(' '));
    const made: Blank[] = [];
    const seen = new Map<string, number>();
    for (const room of rooms) {
        const [first] = room.pieces;
        if (first) {
            const words = room.pieces.map((piece) => piece.text).join(' ');
            const lone = room.pieces.length === 1 && words.length <= 40;
            const below = room.y + room.h - first.base - first.size * 0.4;
            const beside = room.x + room.w - first.x - first.w;
            if (!lone) continue;
            if (below >= first.size * 1.5)
                made.push(
                    ...roomBlank(
                        { ...room, y: first.base + first.size * 0.4, h: below },
                        named(words),
                        usual,
                    ),
                );
            else if (/[:：#]$/.test(words) && beside >= 40)
                made.push(
                    ...roomBlank(
                        { ...room, x: first.x + first.w, w: beside },
                        named(words),
                        first.size,
                    ),
                );
            continue;
        }
        const left = rooms
            .filter((one) => one.row === room.row && one.x < room.x && one.pieces.length)
            .at(-1);
        const above = rooms.find(
            (one) =>
                one.y < room.y &&
                one.pieces.length &&
                Math.abs(one.x - room.x) <= NEAR &&
                Math.abs(one.w - room.w) <= NEAR,
        );
        const beside = left && /\p{L}/u.test(wordsOf(left)) ? wordsOf(left) : '';
        const heading = above ? wordsOf(above) : '';
        const count = (seen.get(heading) ?? 0) + 1;
        if (!beside) seen.set(heading, count);
        made.push(...roomBlank(room, beside || (heading ? `${heading} ${count}` : ''), usual));
    }
    return made;
}

function lineBlanks(rules: Rule[], pieces: Piece[], wide: number): Blank[] {
    const made: Blank[] = [];
    const lines = rules.toSorted((a, b) => a.at - b.at || a.from - b.from);
    for (const { at, from, to } of lines) {
        const w = to - from;
        if (w < LEAST_WIDTH) continue;
        const over = (piece: Piece) => piece.x < to - 2 && piece.x + piece.w > from + 2;
        if (pieces.some((one) => over(one) && one.base <= at + 2 && one.base > at - 11)) continue;
        const before = pieces
            .filter(
                (one) =>
                    Math.abs(one.base - at) < 8 &&
                    one.x + one.w <= from + 4 &&
                    one.x + one.w > from - 40,
            )
            .toSorted((a, b) => b.x - a.x)[0];
        const short = w < wide * 0.6;
        const under = short
            ? pieces.find(
                  (one) =>
                      one.y >= at - 1 &&
                      one.y < at + 12 &&
                      one.x >= from - 4 &&
                      one.x + one.w <= to + 4,
              )
            : undefined;
        const above = short
            ? pieces.find(
                  (one) => at - one.base >= 11 && at - one.base < 34 && Math.abs(one.x - from) < 6,
              )
            : undefined;
        const last = made.findLast(
            (one) =>
                Math.abs(one.x - from) < 3 && at - one.y - one.h > 6 && at - one.y - one.h < 30,
        );
        const near = before ?? under ?? above;
        if (!near && !last) continue;
        const size = near ? sized(near.size) : (last?.size ?? 10);
        const label = near ? named(near.text) : `${last?.label.replace(/ line \d+$/, '')} line 2`;
        made.push({ ...strip(from, at, w, size), label, size });
    }
    return made;
}

const wide = (text: string) => emWidth(text, RULER);

function gapBlanks(runs: Run[], pieces: Piece[]): Blank[] {
    return runs.flatMap((run) => {
        const share = run.w / Math.max(0.01, wide(run.text));
        const piece = pieces.find((one) => one.runs.includes(run));
        return [...run.text.matchAll(GAP)].flatMap((found): Blank[] => {
            const x = run.x + wide(run.text.slice(0, found.index)) * share;
            const w = wide(found[0]) * share;
            if (w < LEAST_WIDTH) return [];
            const before = run.text.slice(0, found.index).split(GAP).at(-1) ?? '';
            const earlier = piece?.runs
                .filter((one) => one.x < run.x)
                .map((one) => one.text)
                .join(' ');
            const row = pieces
                .filter((one) => Math.abs(one.base - run.y) < 4 && one.x + one.w <= run.x + 1)
                .at(-1);
            const label = named(before) || named(earlier ?? '') || named(row?.text ?? '');
            const size = sized(run.size);
            return [{ ...strip(x, run.y + 1, w, size), label, size }];
        });
    });
}

function labelBlanks(pieces: Piece[], right: number): Blank[] {
    return pieces.flatMap((piece): Blank[] => {
        if (!/[\p{L}#.)][ ]?[:：]$/u.test(piece.text) || piece.text.length > 40) return [];
        const x = piece.x + piece.w + 4;
        const next = pieces
            .filter((one) => Math.abs(one.base - piece.base) < piece.size && one.x > x)
            .toSorted((a, b) => a.x - b.x)[0];
        const w = Math.min(next ? next.x - 8 : right, x + 220) - x;
        const filled = pieces.some(
            (one) =>
                one.base > piece.base + 2 &&
                one.base < piece.base + piece.size * 2.2 &&
                Math.abs(one.x - piece.x) < 6 &&
                !/[:：]$/.test(one.text),
        );
        if (w < 40 || filled) return [];
        const size = sized(piece.size);
        return [{ ...strip(x, piece.base + size * 0.35, w, size), label: named(piece.text), size }];
    });
}

export function blanksIn(rules: Rule[], runs: Run[], width: number): Blank[] {
    const level = runs.filter((run) => !run.angle);
    const pieces = piecesOf(level);
    const words = pieces.filter((piece) => named(piece.text));
    const sizes = words.map((piece) => piece.size).sort((a, b) => a - b);
    const usual = sizes[Math.floor(sizes.length / 2)] ?? 10;
    const right = Math.max(width * 0.9, ...pieces.map((piece) => piece.x + piece.w));
    const sets = ruleSets(rules);
    const boxed = sets.filter((set) => set.some((rule) => !rule.across));
    const rooms = boxed.map((set) => roomsOf(set, words));
    const flat = sets.flatMap((set, index) =>
        rooms[boxed.indexOf(set)]?.length || index < 0 ? [] : set.filter((rule) => rule.across),
    );
    const found = [
        ...gapBlanks(level, pieces),
        ...rooms.flatMap((one) => roomBlanks(one, usual)),
        ...lineBlanks(flat, words, width),
        ...labelBlanks(words, Math.min(right, width - 12)),
    ];
    const kept: Blank[] = [];
    for (const blank of found) if (!kept.some((one) => meets(one, blank))) kept.push(blank);
    return kept.sort((a, b) => (Math.abs(a.y - b.y) < 6 ? a.x - b.x : a.y - b.y));
}

async function pageBlanks(page: PDFPageProxy, index: number): Promise<PdfMark[]> {
    const { width, height } = page.getViewport({ scale: 1 });
    const { rules } = await drawnOn(page);
    return blanksIn(rules, await textRuns(page), width).map(({ x, y, w, h, label, size }) => ({
        kind: 'Text',
        page: index,
        color: BLANK_INK,
        text: '',
        x: x / width,
        y: y / height,
        width: w / width,
        height: h / height,
        label,
        size: size / height,
    }));
}

export const uniqueLabels = (labels: string[]) => {
    const seen = new Map<string, number>();
    return labels.map((given) => {
        const label = given || 'Blank';
        const count = (seen.get(label) ?? 0) + 1;
        seen.set(label, count);
        return count > 1 ? `${label} (${count})` : label;
    });
};

export async function findBlanks(file: File): Promise<PdfMark[]> {
    const { doc } = await readPdf([file]);
    const found: PdfMark[] = [];
    for (let number = 1; number <= doc.numPages && found.length < MOST_BLANKS; number++) {
        const page = await doc.getPage(number);
        found.push(...(await pageBlanks(page, number - 1)));
    }
    const labels = uniqueLabels(found.map((mark) => mark.label ?? ''));
    return found.slice(0, MOST_BLANKS).map((mark, index) => ({ ...mark, label: labels[index] }));
}
