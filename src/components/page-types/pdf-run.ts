import { useState } from 'react';

import type { ToolState } from '@/components/shell/tool-workspace';
import type { ToolValues } from '@/hooks/use-tool-values';
import { useStillPreview } from '@/hooks/use-still-preview';

export function usePdfRun(state: ToolState = 'ready') {
    const [shown, setShown] = useState<ToolState>();
    const [run, setRun] = useState(0);
    const still = useStillPreview();
    return {
        state: shown ?? (still || state !== 'ready' ? state : 'empty'),
        run,
        start: () => {
            if (shown === 'work') setRun(run + 1);
            setShown('work');
        },
        close: () => setShown('empty'),
        open: () => setShown('ready'),
    };
}

export function settingOf(values: ToolValues | null, key: string) {
    if (!values) return undefined;
    return key in values.values
        ? values.values[key]
        : values.fields.find((field) => field.key === key)?.i;
}
