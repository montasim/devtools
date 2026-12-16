import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useTableView } from '@/hooks/use-table-view';

export function DataTableStatus() {
    const view = useTableView();
    if (!view) return null;
    return (
        <>
            <StatusNote>{view.summary}</StatusNote>
            <BarSpacer />
            <StatusNote>{view.read}</StatusNote>
        </>
    );
}
