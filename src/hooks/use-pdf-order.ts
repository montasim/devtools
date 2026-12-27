import { useMemo, useState } from 'react';

import { useKeptSteps } from '@/hooks/use-kept-steps';
import type { PdfDocument } from '@/lib/pdf-view';

export type PageEntry = { key: string; file: File; page: number; turn: number };

type Held = { known: File[]; list: PageEntry[]; next: number };

const START: Held = { known: [], list: [], next: 0 };

export function arrange(held: Held, files: File[], counts: number[]) {
    const fresh = files.filter((file) => !held.known.includes(file));
    const added = fresh.flatMap((file) =>
        Array.from({ length: counts[files.indexOf(file)] ?? 0 }, (_, page) => ({ file, page })),
    );
    return {
        known: files,
        list: [
            ...held.list.filter((entry) => files.includes(entry.file)),
            ...added.map((entry, index) => ({
                ...entry,
                turn: 0,
                key: `page-${held.next + index}`,
            })),
        ],
        next: held.next + added.length,
    };
}

export function movedTo<Item>(list: Item[], from: number, to: number) {
    const next = [...list];
    const [item] = next.splice(from, 1);
    if (item !== undefined) next.splice(to, 0, item);
    return next;
}

export function between<Item>(list: Item[], from: Item, to: Item) {
    const ends = [list.indexOf(from), list.indexOf(to)].sort((a, b) => a - b);
    const [first = -1, last = -1] = ends;
    return first < 0 ? [] : list.slice(first, last + 1);
}

export type PdfOrder = ReturnType<typeof usePdfOrder>;

export function usePdfOrder(tool: string, files: File[], docs: (PdfDocument | undefined)[]) {
    const [held, setHeld] = useState(START);
    const note = useKeptSteps<PageEntry[]>(tool, '$pages', held.known, (list) =>
        setHeld((last) => ({ ...last, list })),
    );
    const [chosen, setChosen] = useState<string[]>([]);
    const [last, setLast] = useState<string>();
    const ready = files.length > 0 && files.every((_, index) => docs[index]);
    const counts = docs.map((doc) => doc?.numPages ?? 0);
    const same =
        held.known.length === files.length && held.known.every((file, at) => file === files[at]);
    if (ready && !same) setHeld(arrange(held, files, counts));
    const entries = ready && same ? held.list : START.list;
    const order = useMemo(
        () => entries.map(({ file, page, turn }) => ({ file: files.indexOf(file), page, turn })),
        [entries, files],
    );
    const set = (list: PageEntry[], next = held.next) => {
        note(entries, list);
        setHeld({ ...held, list, next });
    };
    const picked = (entry: PageEntry) => chosen.includes(entry.key);
    return {
        ready: ready && same,
        entries,
        order,
        chosen: entries.filter(picked).map((entry) => entry.key),
        toggle: (key: string, through = false) => {
            setLast(key);
            const keys = entries.map((entry) => entry.key);
            const run = through && last ? between(keys, last, key) : [];
            setChosen(
                run.length
                    ? [...new Set([...chosen, ...run])]
                    : chosen.includes(key)
                      ? chosen.filter((one) => one !== key)
                      : [...chosen, key],
            );
        },
        chooseAll: (all: boolean) => setChosen(all ? entries.map((entry) => entry.key) : []),
        move: (from: number, to: number) => set(movedTo(entries, from, to)),
        shift: (by: 1 | -1) => {
            const list = [...entries];
            const indexes = list.flatMap((entry, index) => (picked(entry) ? [index] : []));
            for (const index of by > 0 ? indexes.reverse() : indexes) {
                const other = list[index + by];
                const own = list[index];
                if (!own || !other || picked(other)) continue;
                list[index + by] = own;
                list[index] = other;
            }
            set(list);
        },
        turn: (by = 90) =>
            set(
                entries.map((entry) =>
                    picked(entry) ? { ...entry, turn: (entry.turn + by) % 360 } : entry,
                ),
            ),
        duplicate: () => {
            const list = entries.flatMap((entry, index) =>
                picked(entry) ? [entry, { ...entry, key: `page-${held.next + index}` }] : [entry],
            );
            set(list, held.next + entries.length);
        },
        remove: () => set(entries.filter((entry) => !picked(entry))),
        reverse: () => set([...entries].reverse()),
        byFile: () =>
            set(
                [...entries].sort(
                    (a, b) => files.indexOf(a.file) - files.indexOf(b.file) || a.page - b.page,
                ),
            ),
    };
}

console.assert(between([1, 2, 3, 4], 3, 1).join() === '1,2,3', 'Shift picks every page between');
console.assert(movedTo([1, 2, 3], 0, 2).join() === '2,3,1', 'pages move to a new place');
