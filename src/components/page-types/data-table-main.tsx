import { DataChart, DataTable } from '@/components/ui/data-table';
import { useTableView } from '@/hooks/use-table-view';

export function DataTableMain() {
    const view = useTableView();
    if (!view) return null;
    return view.chart ? (
        <DataChart chart={view.chart} />
    ) : (
        <DataTable
            columns={view.columns}
            rows={view.rows}
            selectedColumn={view.column}
            selectedRow={view.row}
            wrap={view.wrap}
        />
    );
}
