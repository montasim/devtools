import type { DataTableTool } from '@/components/page-types/data-table-tools';
import { StatusNote } from '@/components/ui/code';
import { useFilteredRows } from '@/hooks/use-filtered-rows';

export function DataToolStatus({ tool }: { tool: DataTableTool }) {
    const { query, rows } = useFilteredRows(tool.rows);
    return (
        <StatusNote>
            {query ? `${rows.length} of ${tool.rows.length} rows match “${query}”` : tool.note}
        </StatusNote>
    );
}
