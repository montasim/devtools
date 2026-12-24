import { useMemo, useState } from 'react';

import {
    parseHistory,
    seedHistory,
    serializeHistory,
    type HistoryEntry,
    type HistoryKind,
    type HistorySeed,
} from '@/lib/tool-history';
import { useToolHistoryStore } from '@/stores/tool-history';

type Saved = { entries: HistoryEntry[]; current: number };

export function useToolHistory(seeds: HistorySeed[] | undefined, storageKey: string) {
    const text = useToolHistoryStore((state) => state.texts[storageKey] ?? null);
    const write = useToolHistoryStore((state) => state.write);
    const [openedAt] = useState(() => Date.now());
    const fallback = useMemo(() => {
        const entries = seedHistory(seeds ?? [], openedAt);
        return { entries, current: entries.length - 1 };
    }, [seeds, openedAt]);
    const saved = useMemo(() => parseHistory(text), [text]);
    const { entries, current } = saved ?? fallback;
    const save = (next: Saved) => {
        write(storageKey, serializeHistory(next));
    };
    const move = (index: number) =>
        save({ entries, current: Math.min(entries.length - 1, Math.max(0, index)) });
    return {
        entries,
        current,
        canUndo: current > 0,
        canRedo: current < entries.length - 1,
        undo: () => move(current - 1),
        redo: () => move(current + 1),
        jump: move,
        record: (label: string, kind: HistoryKind) => {
            const next = [
                ...entries.slice(0, current + 1),
                { id: Date.now(), label, kind, at: new Date() },
            ];
            save({ entries: next, current: next.length - 1 });
        },
    };
}

export type ToolHistory = ReturnType<typeof useToolHistory>;
