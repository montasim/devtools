import { createContext, useContext } from 'react';

import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { batchKind, batchPlan, type BatchSource } from '@/lib/batch-look';

export const BatchSourceContext = createContext<BatchSource | undefined>(undefined);

export function useBatchPlan() {
    const identity = useToolIdentity();
    const values = useToolValues();
    const source = useContext(BatchSourceContext);
    return batchPlan(
        batchKind(identity?.id ?? 'image-workflow-batch-resize'),
        values?.fields ?? [],
        values?.values ?? {},
        source,
    );
}
