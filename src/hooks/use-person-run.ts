import { useMemo } from 'react';

import { useSettled } from '@/hooks/use-settled';
import { useToolRun } from '@/hooks/use-tool-run';
import { PERSON } from '@/lib/person-photo';
import { useChosenFiles } from '@/stores/chosen-files';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { isPhoto, PERSON_FINDER, type PersonFound } from '@/tools/images/person-finder';
import { toolDefinition } from '@/tools/index';

const NO_FILES: File[] = [];
const NO_VALUES: Record<string, ToolValue> = {};
const SETTLE_MS = 160;

export function usePersonRun(active = true) {
    const saved = useToolValuesStore((store) => store.tools[PERSON_FINDER] ?? NO_VALUES);
    const opened = useChosenFiles((store) => store.files[PERSON_FINDER] ?? NO_FILES);
    const person = useChosenFiles((store) => store.files[PERSON]?.[0]);
    const photos = useMemo(() => opened.filter(isPhoto), [opened]);
    const input = useMemo(
        () => (active && photos.length && person ? { photos, person } : undefined),
        [active, photos, person],
    );
    const run = useToolRun(toolDefinition(PERSON_FINDER), input, useSettled(saved, SETTLE_MS));
    const last = (run.status === 'ready' ? run.result : run.previous) as PersonFound | undefined;
    const found = last?.input === input ? last : undefined;
    return { opened, photos, person, run, found };
}
