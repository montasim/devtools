import { useMemo, useState } from 'react';

import type { ImageToolSetup } from '@/components/page-types/image-tool-setups';
import { useKeptSteps } from '@/hooks/use-kept-steps';
import { pixelAt } from '@/lib/pixel-at';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import type { ObjectPicks } from '@/tools/images/object-edits';
import type { Area, Stroke } from '@/tools/images/options';

export type ImageMarks = {
    kind: NonNullable<ImageToolSetup['marks']>;
    areas: Area[];
    strokes: Stroke[];
    brush: number;
    picked?: string;
    picks?: ObjectPicks;
    setPicks: (picks: ObjectPicks) => void;
    setAreas: (areas: Area[]) => void;
    setStrokes: (strokes: Stroke[]) => void;
    pick: (x: number, y: number) => void;
};

type Held = {
    file?: File;
    areas: Area[];
    strokes: Stroke[];
    picked?: string;
    picks?: ObjectPicks;
};

const NOTHING: Held = { areas: [], strokes: [] };

export function useImageMarks(
    id: string,
    kind: ImageToolSetup['marks'],
    file: File | undefined,
    picture: Blob | undefined,
    values: Record<string, ToolValue>,
): { marks?: ImageMarks; extra: Record<string, unknown> } {
    const [kept, setKept] = useState<Held>(NOTHING);
    const held = kept.file === file ? kept : NOTHING;
    const note = useKeptSteps<Held>(id, '$marks', file, setKept);
    const { areas, strokes, picked, picks } = held;
    const extra = useMemo(
        () => ({
            ...(areas.length ? { regions: areas } : {}),
            ...(strokes.length ? { strokes } : {}),
            ...(picks ? { picks } : {}),
        }),
        [areas, strokes, picks],
    );
    if (!kind) return { extra };
    const change = (next: Partial<Held>) => {
        const changed = { ...held, file, ...next };
        note(held, changed);
        setKept(changed);
    };
    return {
        extra,
        marks: {
            kind,
            areas,
            strokes,
            picked,
            picks,
            setPicks: (next) => change({ picks: next }),
            brush: Number(values.brush ?? 6) / 100,
            setAreas: (next) => change({ areas: next }),
            setStrokes: (next) => change({ strokes: next }),
            pick: (x, y) => {
                if (!picture) return;
                void pixelAt(picture, x, y).then((color) => {
                    if (!color) return;
                    change({ picked: color });
                    if (id !== 'remove-solid-background') return;
                    const store = useToolValuesStore.getState();
                    store.set(id, 'auto', false);
                    store.set(id, 'key', color);
                });
            },
        },
    };
}
