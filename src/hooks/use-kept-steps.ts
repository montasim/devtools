import { useEffect } from 'react';

import { dropSteps, noteStep } from '@/stores/tool-steps';

export function useKeptSteps<Kept>(
    tool: string,
    key: string,
    scope: unknown,
    restore: (kept: Kept) => void,
) {
    useEffect(() => () => dropSteps(tool, key), [tool, key, scope]);
    return (from: Kept, to: Kept) =>
        noteStep(tool, key, {
            from,
            to,
            shown: from,
            shows: to,
            restore: (kept) => restore(kept as Kept),
        });
}
