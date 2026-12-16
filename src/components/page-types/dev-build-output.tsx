import { DevBuildResult } from '@/components/page-types/dev-build-result';
import { useBuildResult } from '@/hooks/use-build-result';

export function DevBuildOutput() {
    const result = useBuildResult();
    return result ? <DevBuildResult lines={result.lines} /> : null;
}
