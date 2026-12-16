import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';

import type { DataJsonTool } from '@/components/page-types/data-json-tools';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useJsonDoc } from '@/hooks/use-json-doc';

export function DataJsonStatus({ tool }: { tool: DataJsonTool }) {
    const doc = useJsonDoc(tool);
    return (
        <>
            <StatusNote tone={doc.tone} icon={CheckmarkCircle02Icon}>
                {doc.valid}
            </StatusNote>
            <StatusNote>{doc.detail}</StatusNote>
            <BarSpacer />
            <StatusNote>{doc.size}</StatusNote>
        </>
    );
}
