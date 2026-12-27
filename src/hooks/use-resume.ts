import { useMemo } from 'react';

import { useHydrated } from '@/hooks/use-hydrated';
import { readLook, type Saved } from '@/lib/resume/look';
import { readResume, RESUME_TOOL, type Resume } from '@/lib/resume/model';
import { useToolValuesStore } from '@/stores/tool-values';

const NO_VALUES: Saved = {};

const numberOf = (value: unknown, start: number) =>
    Number.isFinite(Number(value ?? undefined)) ? Number(value) : start;

export function useResume() {
    const hydrated = useHydrated();
    const saved = useToolValuesStore((store) => store.tools[RESUME_TOOL]);
    const put = useToolValuesStore((store) => store.put);
    const values: Saved = (hydrated ? saved : undefined) ?? NO_VALUES;
    const resume = useMemo(() => readResume(values.resume), [values.resume]);
    const look = useMemo(() => readLook(values), [values]);
    const { photo, zoom, x, y } = values;
    return {
        values,
        resume,
        look,
        photo: typeof photo === 'string' ? photo : '',
        crop: {
            zoom: numberOf(zoom, 100),
            x: numberOf(x, 50),
            y: numberOf(y, 30),
        },
        change: (next: Partial<Resume>) => {
            const { resume: now, photo: kept = '' } =
                useToolValuesStore.getState().tools[RESUME_TOOL] ?? {};
            put(RESUME_TOOL, {
                photo: kept,
                resume: JSON.stringify({ ...readResume(now), ...next }),
            });
        },
        put: (next: Parameters<typeof put>[1]) => put(RESUME_TOOL, next),
    };
}

export type ResumeDraft = ReturnType<typeof useResume>;
