import { NetShareCard } from '@/components/page-types/net-share-card';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import type { SharePreview } from '@/tools/dev-net/pages';
import type { NetReport } from '@/tools/dev-net/report';

export function DevNetSummary({ id, report }: { id: string; report: NetReport }) {
    return (
        <>
            {id === 'link-preview' ? <NetShareCard preview={report.data as SharePreview} /> : null}
            <InspectorSection title={report.factsTitle}>
                {report.facts.map(([label, value], index) => (
                    <KeyValue key={`${label}${index}`} label={label}>
                        {value}
                    </KeyValue>
                ))}
            </InspectorSection>
        </>
    );
}
