import type { DataTableTool } from '@/components/page-types/data-table-tools';
import { Placeholder } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { useFilteredRows } from '@/hooks/use-filtered-rows';

export function DataToolTable({ tool }: { tool: DataTableTool }) {
    const { query, rows } = useFilteredRows(tool.rows);
    return rows.length ? (
        <DataTable
            columns={tool.columns}
            rows={rows}
            selectedColumn={tool.column}
            selectedRow={query ? undefined : tool.row}
        />
    ) : (
        <Placeholder tone="centered">
            Nothing matches “{query}”. Try part of a path, a method or a status code.
        </Placeholder>
    );
}
