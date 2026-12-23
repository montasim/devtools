import { CodeBlock, CopyButton } from '@/components/ui/code';
import { ControlRow } from '@/components/ui/figures';
import { InspectorSectionSkeleton } from '@/components/ui/reference-skeleton';
import { Text } from '@/components/ui/typography';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import type { ShownRefs } from '@/hooks/use-ref-list';
import type { RefPage } from '@/lib/dev-ref';
import type { RefEntry } from '@/tools/dev-ref/reference';

export function DevRefDetails({
    refs: { loading, skeleton },
    page,
    entry,
}: {
    refs: ShownRefs;
    page: RefPage;
    entry?: RefEntry;
}) {
    if (loading) return skeleton ? <InspectorSectionSkeleton /> : null;
    if (!entry)
        return (
            <InspectorSection title="Nothing selected">
                <Text size="inherit">
                    Its details show here once the list has {page.noun.many}.
                </Text>
            </InspectorSection>
        );
    return (
        <>
            <InspectorSection title={entry.name}>
                <Text size="inherit">{entry.about ?? entry.detail}</Text>
                {Object.entries(entry.facts).map(([label, value]) => (
                    <KeyValue key={label} label={label}>
                        {value}
                    </KeyValue>
                ))}
            </InspectorSection>
            {entry.example ? (
                <InspectorSection title={page.exampleTitle ?? 'Example'}>
                    <CodeBlock lines={entry.example} wrap numbered={false} />
                    <ControlRow>
                        <CopyButton label="Copy" text={entry.example.join('\n')} />
                    </ControlRow>
                </InspectorSection>
            ) : null}
        </>
    );
}
