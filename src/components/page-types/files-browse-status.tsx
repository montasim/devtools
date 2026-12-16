import type { FilesBrowseTool } from '@/components/page-types/files-browse-tools';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useFilesBrowse } from '@/hooks/use-files-browse';

export function FilesBrowseStatus({ tool }: { tool: FilesBrowseTool }) {
    const { status } = useFilesBrowse(tool);
    return (
        <>
            <StatusNote>{status[0]}</StatusNote>
            <BarSpacer />
            <StatusNote>{status[1]}</StatusNote>
        </>
    );
}
