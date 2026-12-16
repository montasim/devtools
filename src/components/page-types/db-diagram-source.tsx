import { CodeBlock, CodeSurface } from '@/components/ui/code';
import { useSchemaExport } from '@/hooks/use-schema-export';

export function DbDiagramSource() {
    const schema = useSchemaExport();
    return (
        <CodeSurface>
            <CodeBlock lines={schema.source} />
        </CodeSurface>
    );
}
