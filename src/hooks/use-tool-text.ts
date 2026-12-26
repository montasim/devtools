import { useMemo, useState } from 'react';

import { useKeptSteps } from '@/hooks/use-kept-steps';
import { isPrivateKey } from '@/lib/private-key';
import { handedSecrets } from '@/lib/share-secrets';
import { useToolValuesStore } from '@/stores/tool-values';
import type { AnyTool } from '@/tools/index';

export function useToolText(id: string, definition?: AnyTool) {
    const saved = useToolValuesStore((store) => store.tools[id]?.text);
    const store = useToolValuesStore((state) => state.set);
    const [held, setHeld] = useState<string | undefined>(() => handedSecrets(id).text);
    const note = useKeptSteps<string | undefined>(id, '$text', id, setHeld);
    const tool = useMemo(
        () =>
            definition && held !== undefined
                ? { ...definition, effects: 'secret' as const }
                : definition,
        [definition, held],
    );
    const setText = (text: string) => {
        const next = isPrivateKey(text) ? text : undefined;
        if (next !== held) note(held, next);
        setHeld(next);
        store(id, 'text', next === undefined ? text : '');
    };
    return { text: held ?? (typeof saved === 'string' ? saved : ''), setText, tool };
}
