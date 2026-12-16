import { DiagramArrow, DiagramBranch, DiagramCanvas, DiagramNode } from '@/components/ui/design';
import { useSchemaExport } from '@/hooks/use-schema-export';
import { TABLES } from '@/lib/db-schema';

export function DbDiagramCanvas() {
    const schema = useSchemaExport();
    return (
        <DiagramCanvas theme={schema.theme}>
            {TABLES.flatMap((table, index) => [
                ...(index ? [<DiagramArrow key={`${table.name}-link`} />] : []),
                <DiagramBranch key={table.name}>
                    <DiagramNode>{table.name}</DiagramNode>
                    <DiagramNode tone="decision">
                        {table.columns.map((column) => column.name).join(' · ')}
                    </DiagramNode>
                </DiagramBranch>,
            ])}
        </DiagramCanvas>
    );
}
