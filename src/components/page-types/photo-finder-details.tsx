import { Text } from '@/components/ui/typography';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { t } from '@/lib/language';
import type { PersonFound, PersonMatch } from '@/tools/images/person-finder';

const MOST_NAMES = 20;

export function PhotoFinderDetails({
    photos,
    found,
    open,
}: {
    photos: number;
    found?: PersonFound;
    open?: PersonMatch;
}) {
    return (
        <>
            {open ? (
                <InspectorSection title="This photo">
                    <KeyValue label="Likeness">{String(Math.round(open.likeness))}</KeyValue>
                    <KeyValue label="Size">{`${open.width} × ${open.height}`}</KeyValue>
                </InspectorSection>
            ) : null}
            <InspectorSection title={t('Photos · {{a}}', { a: photos })}>
                {found ? (
                    <>
                        <KeyValue label="Found">{String(found.matches.length)}</KeyValue>
                        <KeyValue label="No face in them">{String(found.faceless)}</KeyValue>
                        <Text size="xs" tone="muted">
                            {t(
                                'Faces can be missed or mixed up, so look through the photos before you use them.',
                            )}
                        </Text>
                    </>
                ) : null}
            </InspectorSection>
            {found?.unreadable.length ? (
                <InspectorSection
                    title={t('Can’t be opened · {{a}}', { a: found.unreadable.length })}
                >
                    {found.unreadable.slice(0, MOST_NAMES).map((path) => (
                        <Text key={path} size="xs" tone="muted">
                            {path}
                        </Text>
                    ))}
                </InspectorSection>
            ) : null}
        </>
    );
}
