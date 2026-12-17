import { QUERY_INPUT } from '@/components/page-types/data-query-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { explainJq, explainPath, jq, jsonPath, type Json } from '@/lib/json-query';

const DOC = JSON.parse(QUERY_INPUT.join('\n')) as Json;

export function useQueryRun() {
    const identity = useToolIdentity();
    const values = useToolValues();
    const get = (key: string) => settingOf(values, key);
    if (identity?.id === 'jq-playground') {
        const filter = String(get('filter') ?? '');
        return { ...jq(DOC, filter, get), explain: explainJq(filter) };
    }
    const path = String(get('path') ?? '');
    return { ...jsonPath(DOC, path), explain: explainPath(path), note: undefined };
}
