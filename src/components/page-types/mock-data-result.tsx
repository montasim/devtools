import { DevBuildResult } from '@/components/page-types/dev-build-result';
import { useMockData } from '@/hooks/use-mock-data';

export function MockDataResult() {
    const data = useMockData();
    return data ? <DevBuildResult lines={data.lines} /> : null;
}
