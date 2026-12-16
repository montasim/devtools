import type { FilesBrowseTool } from '@/components/page-types/files-browse-tools';
import { Placeholder } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { useFilesBrowse } from '@/hooks/use-files-browse';

export function FilesBrowseTable({ tool, phone }: { tool: FilesBrowseTool; phone: boolean }) {
    const view = useFilesBrowse(tool);
    if (!view.rows.length)
        return (
            <Placeholder tone="centered">
                Nothing matches “{view.query}”. Try part of a name, a size or a type.
            </Placeholder>
        );
    return (
        <DataTable
            columns={phone ? view.columns.slice(0, 2) : view.columns}
            rows={phone ? view.rows.map((row) => row.slice(0, 2)) : view.rows}
            selectedRow={view.query ? undefined : 0}
        />
    );
}
