import { ImageRows } from '@/components/ui/image-stage';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { byteLabel } from '@/lib/text-counts';
import type { MediaMade } from '@/tools/media/report';
import { t } from '@/lib/language';

export function MediaToolDetails({
    files,
    made,
    facts,
    onFiles,
    onAdd,
}: {
    files: File[];
    made?: MediaMade;
    facts: [string, string][];
    onFiles: (files: File[]) => void;
    onAdd?: () => void;
}) {
    const move = (from: number, to: number) => {
        const next = [...files];
        const [moved] = next.splice(from, 1);
        if (moved) next.splice(to, 0, moved);
        onFiles(next);
    };
    return (
        <>
            {onAdd ? (
                <InspectorSection title={t('Recordings · {{a}}', { a: files.length })}>
                    <ImageRows
                        rows={files.map((file, index) => ({
                            key: `${index}:${file.name}`,
                            name: file.name,
                            detail: byteLabel(file.size),
                        }))}
                        ordered
                        onMove={move}
                        onRemove={(index) => onFiles(files.filter((_, other) => other !== index))}
                        onAdd={onAdd}
                    />
                </InspectorSection>
            ) : null}
            {made?.facts.length ? (
                <InspectorSection title={made.kind === 'facts' ? 'File' : 'Result'}>
                    {made.facts.map(([label, value], index) => (
                        <KeyValue key={`${index}:${label}`} label={label}>
                            {value}
                        </KeyValue>
                    ))}
                </InspectorSection>
            ) : null}
            {made?.kind === 'facts' ? null : (
                <InspectorSection title="Original">
                    {facts.map(([label, value]) => (
                        <KeyValue key={label} label={label}>
                            {value}
                        </KeyValue>
                    ))}
                </InspectorSection>
            )}
        </>
    );
}
