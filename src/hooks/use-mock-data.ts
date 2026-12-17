import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { mockData } from '@/lib/mock-data';

export const MOCK_TOOLS = new Set([
    'mock-data-generator',
    'mock-csv-generator',
    'mock-json-generator',
]);

export function useMockData() {
    const identity = useToolIdentity();
    const values = useToolValues();
    return identity && MOCK_TOOLS.has(identity.id)
        ? mockData(identity.id, (key) => settingOf(values, key))
        : undefined;
}
