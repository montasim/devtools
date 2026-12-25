import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { harMs, harSize, harStatus, type HarEntry } from '@/lib/har';
import { t } from '@/lib/language';

export function HarDetails({ entry }: { entry: HarEntry | undefined }) {
    if (!entry) return null;
    const facts: [string, string][] = [
        ['Method', entry.method],
        ['Status', harStatus(entry)],
        ['Host', entry.host],
        ['Address', entry.url],
        ['Type', entry.mime || entry.type],
        ['Protocol', entry.protocol],
        ['Transferred', harSize(entry.sent)],
        ['Unpacked', harSize(entry.size)],
        ['Starts at', harMs(entry.start)],
        ['Total time', harMs(entry.time)],
    ];
    return (
        <>
            <InspectorSection title={t('Request {{a}}', { a: entry.id })}>
                {facts
                    .filter(([, value]) => value)
                    .map(([label, value]) => (
                        <KeyValue key={label} label={label}>
                            {value}
                        </KeyValue>
                    ))}
            </InspectorSection>
            {entry.timings.length ? (
                <InspectorSection title="Timings">
                    {entry.timings.map(([label, spent]) => (
                        <KeyValue key={label} label={label}>
                            {harMs(spent)}
                        </KeyValue>
                    ))}
                </InspectorSection>
            ) : null}
            {(
                [
                    ['Request headers', entry.request],
                    ['Response headers', entry.response],
                ] as const
            ).map(([title, headers]) =>
                headers.length ? (
                    <InspectorSection key={title} title={`${title} · ${headers.length}`}>
                        {headers.map(({ name, value }, at) => (
                            <KeyValue key={`${name}:${at}`} label={name}>
                                {value || 'empty'}
                            </KeyValue>
                        ))}
                    </InspectorSection>
                ) : null,
            )}
        </>
    );
}
