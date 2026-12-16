import type { DataJsonTool } from '@/components/page-types/data-json-tools';
import { CodeBlock, CodeSurface } from '@/components/ui/code';
import { useJsonDoc } from '@/hooks/use-json-doc';

export function DataJsonCode({ tool }: { tool: DataJsonTool }) {
    const doc = useJsonDoc(tool);
    return (
        <CodeSurface>
            <CodeBlock lines={doc.lines} wrap={doc.wrap} />
        </CodeSurface>
    );
}
