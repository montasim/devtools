import type { DataJsonTool } from '@/components/page-types/data-json-tools';
import { StatusNote } from '@/components/ui/code';
import { useJsonDoc } from '@/hooks/use-json-doc';
import { linesMatching } from '@/lib/text-find';
import { countOf } from '@/lib/text-tools';

export function DataJsonFoundStatus({ tool, find }: { tool: DataJsonTool; find: string }) {
    const hits = linesMatching(useJsonDoc(tool).lines, find).filter(Boolean).length;
    return (
        <StatusNote tone={hits ? undefined : 'warning'}>
            {hits
                ? `“${find.trim()}” on ${countOf(hits, 'line')}`
                : `Nothing matches “${find.trim()}”`}
        </StatusNote>
    );
}
