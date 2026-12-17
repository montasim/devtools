import type { DataTableTool } from '@/components/page-types/data-table-tools';
import { StatusNote } from '@/components/ui/code';
import { useFilteredRows } from '@/hooks/use-filtered-rows';
import { useTableView } from '@/hooks/use-table-view';
import { rowsMatching } from '@/lib/text-find';

export function DataGridFoundStatus({ query, tool }: { query: string; tool?: DataTableTool }) {
    const view = useTableView();
    const filtered = useFilteredRows(tool?.rows ?? []);
    const all = view?.rows ?? filtered.rows;
    const columns = view?.columns ?? tool?.columns ?? [];
    const shown = rowsMatching(all, query, columns[0] === '#').length;
    return (
        <StatusNote tone={shown ? undefined : 'warning'}>
            {`${shown} of ${all.length} rows match “${query.trim()}”`}
        </StatusNote>
    );
}
