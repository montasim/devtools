import type { DevRefTool } from '@/components/page-types/dev-ref-tools';
import { CodeBlock } from '@/components/ui/code';
import { InspectorSectionSkeleton } from '@/components/ui/reference-skeleton';
import { Text } from '@/components/ui/typography';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useRefRows } from '@/hooks/use-ref-rows';

export function DevRefDetails({ tool, picked }: { tool: DevRefTool; picked: string }) {
    const { rows, detail: live, loading, skeleton } = useRefRows(tool.rows);
    if (loading) return skeleton ? <InspectorSectionSkeleton /> : null;
    const row = rows.find((entry) => entry.join('|') === picked) ?? rows[0];
    if (!row)
        return (
            <InspectorSection title="Nothing shown">
                <Text size="inherit">Change the filter to see entries here.</Text>
            </InspectorSection>
        );
    const detail =
        live ?? (row.join('|') === tool.rows[tool.selected]?.join('|') ? tool.detail : undefined);
    return (
        <>
            <InspectorSection title={row[1]}>
                <Text size="inherit">{detail ? detail.text : row[2]}</Text>
                {detail ? (
                    detail.facts.map(([label, value]) => (
                        <KeyValue key={label} label={label}>
                            {value}
                        </KeyValue>
                    ))
                ) : (
                    <KeyValue label="Key">{row[0]}</KeyValue>
                )}
            </InspectorSection>
            {detail?.example ? (
                <InspectorSection title={tool.exampleTitle ?? 'Example'}>
                    <CodeBlock lines={detail.example} wrap numbered={false} />
                </InspectorSection>
            ) : null}
        </>
    );
}
