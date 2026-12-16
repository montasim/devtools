import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { refRows } from '@/lib/dev-ref';

export function useRefRows(rows: [string, string, string][]) {
    const identity = useToolIdentity();
    const values = useToolValues();
    return identity ? refRows(identity.id, rows, (key) => settingOf(values, key)) : { rows };
}
