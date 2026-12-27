import { useEffect, useRef } from 'react';

import { isQuiet, useToolValuesStore, type ToolValue } from '@/stores/tool-values';

export function usePickedValue(
    tool: string,
    key: string,
    onPick: (value: ToolValue | undefined) => void,
) {
    const latest = useRef(onPick);
    useEffect(() => {
        latest.current = onPick;
    });
    useEffect(
        () =>
            useToolValuesStore.subscribe((state, before) => {
                const value = state.tools[tool]?.[key];
                if (!isQuiet() && value !== before.tools[tool]?.[key]) latest.current(value);
            }),
        [tool, key],
    );
}
