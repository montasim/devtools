import { CodeBlock, CopyButton } from '@/components/ui/code';
import { Early, InspectorSectionSkeleton } from '@/components/ui/reference-skeleton';
import { TextSkeleton } from '@/components/ui/skeleton';
import { Text } from '@/components/ui/typography';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import type { ShownRefs } from '@/hooks/use-ref-list';
import type { RefPage } from '@/lib/dev-ref';
import type { RefEntry } from '@/tools/dev-ref/reference';
import { t } from '@/lib/language';

export function DevRefDetails({
    refs: { loading, skeleton, first },
    page,
    entry: picked,
}: {
    refs: ShownRefs;
    page: RefPage;
    entry?: RefEntry;
}) {
    if (loading && !(skeleton && first)) return skeleton ? <InspectorSectionSkeleton /> : null;
    const entry = loading ? first?.entry : picked;
    if (!entry)
        return (
            <InspectorSection title="Nothing selected">
                <Text size="inherit">
                    {t('Its details show here once the list has')} {page.noun.many}.
                </Text>
            </InspectorSection>
        );
    const details = (
        <>
            <InspectorSection title={entry.name}>
                <Text size="inherit">
                    {(t(entry.about) ?? t(entry.detail)) || <TextSkeleton width="70%" />}
                </Text>
                {Object.entries(entry.facts).map(([label, value]) => (
                    <KeyValue key={label} label={label}>
                        {value || <TextSkeleton width={96} />}
                    </KeyValue>
                ))}
            </InspectorSection>
            {entry.example ? (
                <InspectorSection
                    title={page.exampleTitle ?? 'Example'}
                    action={<CopyButton text={entry.example.join('\n')} />}
                >
                    <CodeBlock lines={entry.example} wrap numbered={false} />
                </InspectorSection>
            ) : null}
        </>
    );
    return loading ? <Early>{details}</Early> : details;
}
