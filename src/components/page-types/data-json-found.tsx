import type { DataJsonTool } from '@/components/page-types/data-json-tools';
import { CodeBlock, CodeSurface } from '@/components/ui/code';
import { useJsonDoc } from '@/hooks/use-json-doc';
import { linesMatching } from '@/lib/text-find';

export function DataJsonFound({ tool, find }: { tool: DataJsonTool; find: string }) {
    const doc = useJsonDoc(tool);
    return (
        <CodeSurface>
            <CodeBlock
                lines={doc.lines}
                wrap={doc.wrap}
                tones={linesMatching(doc.lines, find).map((hit) => (hit ? 'added' : undefined))}
            />
        </CodeSurface>
    );
}
