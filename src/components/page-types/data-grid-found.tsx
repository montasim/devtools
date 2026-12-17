import type { DataTableTool } from '@/components/page-types/data-table-tools';
import { Placeholder } from '@/components/ui/code';
import { DataChart, DataTable } from '@/components/ui/data-table';
import { useFilteredRows } from '@/hooks/use-filtered-rows';
import { useTableView } from '@/hooks/use-table-view';
import { rowsMatching } from '@/lib/text-find';

export function DataGridFound({ query, tool }: { query: string; tool?: DataTableTool }) {
    const view = useTableView();
    const filtered = useFilteredRows(tool?.rows ?? []);
    if (view?.chart) return <DataChart chart={view.chart} />;
    const columns = view?.columns ?? tool?.columns ?? [];
    const rows = rowsMatching(view?.rows ?? filtered.rows, query, columns[0] === '#');
    return rows.length ? (
        <DataTable
            columns={columns}
            rows={rows}
            selectedColumn={view?.column ?? tool?.column}
            wrap={view?.wrap}
        />
    ) : (
        <Placeholder tone="centered">
            Nothing matches “{query.trim()}”. Try part of a name, a number or a date.
        </Placeholder>
    );
}
