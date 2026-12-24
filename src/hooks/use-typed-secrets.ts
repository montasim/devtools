import { useEffect, useState } from 'react';

import { handedSecrets, handSecrets } from '@/lib/share-secrets';
import type { ToolValue } from '@/stores/tool-values';

export function useTypedSecrets(toolId: string) {
    const state = useState<Record<string, ToolValue>>(() => ({ ...handedSecrets(toolId) }));
    useEffect(() => {
        const timer = setTimeout(() => handSecrets('', {}), 1000);
        return () => clearTimeout(timer);
    }, []);
    return state;
}
