import { useMemo } from 'react';

import { ownFields } from '@/lib/tool-settings';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';

const NO_VALUES: Record<string, ToolValue> = {};

export function useOwnValues(id: string) {
    const saved = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    return useMemo(
        () => ({
            ...Object.fromEntries(ownFields(id).map((field) => [field.key, field.i])),
            ...saved,
        }),
        [id, saved],
    );
}
