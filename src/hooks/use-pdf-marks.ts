import { useMemo, useState } from 'react';

import type { Area } from '@/tools/images/options';
import type { PdfMark, PdfMarkKind } from '@/tools/pdf/options';

type Changes = {
    marks: PdfMark[];
    fields: Record<string, string>;
    crops: Record<string, Area>;
    turns: Record<string, number>;
    pictures: File[];
};

type Held = { file?: File; now: Changes; before: Changes[]; after: Changes[]; chosen?: number };

const NOTHING: Changes = { marks: [], fields: {}, crops: {}, turns: {}, pictures: [] };
const EMPTY: Held = { now: NOTHING, before: [], after: [] };
const MOST_UNDO = 100;

const SIZES: Record<PdfMarkKind, [number, number]> = {
    Text: [0.35, 0.035],
    Image: [0.3, 0.2],
    Signature: [0.3, 0.07],
    Highlight: [0.3, 0.025],
    Underline: [0.3, 0.02],
    Rectangle: [0.3, 0.1],
    Comment: [0.3, 0.06],
    Pen: [0.3, 0.1],
    Watermark: [0.6, 0.3],
    Redact: [0.3, 0.025],
    'Edit text': [0.3, 0.025],
};

const COLORS: Record<PdfMarkKind, string> = {
    Text: '#111827',
    Image: '#111827',
    Signature: '#1d3a8a',
    Highlight: '#facc15',
    Underline: '#dc2626',
    Rectangle: '#dc2626',
    Comment: '#111827',
    Pen: '#dc2626',
    Watermark: '#64748b',
    Redact: '#000000',
    'Edit text': '#000000',
};

const WORDS: Partial<Record<PdfMarkKind, string>> = {
    Text: 'New text',
    Signature: 'Your name',
    Comment: 'New comment',
    Watermark: 'DRAFT',
};

const inside = (at: number, size: number) => Math.min(1 - size, Math.max(0, at));

export const areaAt = (kind: PdfMarkKind, x: number, y: number): Area => {
    const [width, height] = SIZES[kind];
    return { x: inside(x, width), y: inside(y - height / 2, height), width, height };
};

export function placed(mark: PdfMark, area: Area): PdfMark {
    const { path } = mark;
    if (!path) return { ...mark, ...area };
    return {
        ...mark,
        ...area,
        path: path.map(([x, y]): [number, number] => [
            area.x + ((x - mark.x) / (mark.width || 1)) * area.width,
            area.y + ((y - mark.y) / (mark.height || 1)) * area.height,
        ]),
    };
}

export function penArea(path: [number, number][]): Area {
    const xs = path.map(([x]) => x);
    const ys = path.map(([, y]) => y);
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return {
        x,
        y,
        width: Math.max(0.002, Math.max(...xs) - x),
        height: Math.max(0.002, Math.max(...ys) - y),
    };
}

export type PdfMarks = ReturnType<typeof usePdfMarks>;

export function usePdfMarks(file: File | undefined, start?: PdfMark[]) {
    const [kept, setKept] = useState<Held>(EMPTY);
    const held =
        kept.file === file
            ? kept
            : start
              ? { ...EMPTY, file, now: { ...NOTHING, marks: start } }
              : EMPTY;
    const { now, before, after, chosen } = held;
    const change = (next: Partial<Changes>, choose = chosen) =>
        setKept({
            file,
            now: { ...now, ...next },
            before: [...before, now].slice(-MOST_UNDO),
            after: [],
            chosen: choose,
        });
    const add = (kind: PdfMarkKind, page: number, area: Area, more: Partial<PdfMark> = {}) =>
        change(
            {
                marks: [
                    ...now.marks,
                    { kind, page, color: COLORS[kind], text: WORDS[kind], ...area, ...more },
                ],
            },
            now.marks.length,
        );
    const { marks, fields, crops, turns } = now;
    const extra = useMemo(() => ({ marks, fields, crops, turns }), [marks, fields, crops, turns]);
    return {
        ...now,
        extra,
        chosen: chosen !== undefined && marks[chosen] ? chosen : undefined,
        choose: (index: number | undefined) =>
            setKept((last) =>
                last.file === file && last.chosen !== index
                    ? { ...last, chosen: index }
                    : last.file !== file && start
                      ? { ...held, chosen: index }
                      : last,
            ),
        change,
        add,
        edit: (index: number, next: Partial<PdfMark>) =>
            change({
                marks: marks.map((mark, at) => (at === index ? { ...mark, ...next } : mark)),
            }),
        remove: (index: number) =>
            change({ marks: marks.filter((_, at) => at !== index) }, undefined),
        canUndo: before.length > 0,
        undo: () => {
            const last = before.at(-1);
            if (last)
                setKept({ file, now: last, before: before.slice(0, -1), after: [now, ...after] });
        },
        canRedo: after.length > 0,
        redo: () => {
            const [next, ...rest] = after;
            if (next) setKept({ file, now: next, before: [...before, now], after: rest });
        },
    };
}

console.assert(
    JSON.stringify(
        placed(
            {
                kind: 'Pen',
                page: 0,
                color: '',
                x: 0,
                y: 0,
                width: 0.5,
                height: 0.5,
                path: [[0.5, 0.25]],
            },
            { x: 0.5, y: 0.5, width: 0.5, height: 0.5 },
        ).path,
    ) === '[[1,0.75]]',
    'drawn lines move with their box',
);
