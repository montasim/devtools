import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { buildResult } from '@/lib/dev-build';

export function useBuildResult() {
    const identity = useToolIdentity();
    const values = useToolValues();
    return identity ? buildResult(identity.id, (key) => settingOf(values, key)) : undefined;
}
