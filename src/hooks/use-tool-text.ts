import { useMemo, useState } from 'react';

import { isPrivateKey } from '@/lib/private-key';
import { handedSecrets } from '@/lib/share-secrets';
import { useToolValuesStore } from '@/stores/tool-values';
import type { AnyTool } from '@/tools/index';

export function useToolText(id: string, definition?: AnyTool) {
    const saved = useToolValuesStore((store) => store.tools[id]?.text);
    const store = useToolValuesStore((state) => state.set);
    const [held, setHeld] = useState<string | undefined>(() => handedSecrets(id).text);
    const tool = useMemo(
        () =>
            definition && held !== undefined
                ? { ...definition, effects: 'secret' as const }
                : definition,
        [definition, held],
    );
    const setText = (text: string) => {
        const secret = isPrivateKey(text);
        setHeld(secret ? text : undefined);
        store(id, 'text', secret ? '' : text);
    };
    return { text: held ?? (typeof saved === 'string' ? saved : ''), setText, tool };
}
