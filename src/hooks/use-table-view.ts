import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { TABLE_TOOL_IDS, tableView } from '@/lib/csv-tools';

export function useTableView() {
    const identity = useToolIdentity();
    const values = useToolValues();
    return identity && TABLE_TOOL_IDS.has(identity.id)
        ? tableView(identity.id, (key) => settingOf(values, key))
        : undefined;
}
