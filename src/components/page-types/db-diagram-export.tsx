import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useSchemaExport } from '@/hooks/use-schema-export';

export function DbDiagramExport() {
    const schema = useSchemaExport();
    return (
        <InspectorSection title="Export">
            <KeyValue label="File">{schema.file}</KeyValue>
            <KeyValue label="Format">{schema.format}</KeyValue>
            <KeyValue label="SQL types">{schema.dialect}</KeyValue>
        </InspectorSection>
    );
}
