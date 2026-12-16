import type { PhotoEditorTool } from '@/components/page-types/photo-editor-tools';
import { CodeBlock } from '@/components/ui/code';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import { photoResult } from '@/lib/photo-result';

export function PhotoDetails({ tool, kind }: { tool?: PhotoEditorTool; kind: string }) {
    const values = useToolValues();
    const computed = photoResult(kind, values?.fields ?? [], values?.values ?? {});
    const text = tool?.text ?? computed.text;
    return (
        <>
            <InspectorSection title="Details">
                <KeyValue label="Original">1290 × 2796 · 3.2 MB</KeyValue>
                <KeyValue label="Result">{tool?.result ?? computed.result}</KeyValue>
            </InspectorSection>
            {text ? (
                <InspectorSection title={tool?.textTitle ?? computed.textTitle ?? 'Text found'}>
                    <CodeBlock lines={text} wrap numbered={false} boxed />
                </InspectorSection>
            ) : null}
        </>
    );
}
