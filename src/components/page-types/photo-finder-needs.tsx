import { useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { FormField, FormHeading } from '@/components/ui/form-fields';
import { Row } from '@/components/ui/layout';
import { Text } from '@/components/ui/typography';
import { Thumb } from '@/components/ui/workspace';
import { useBlobUrls } from '@/hooks/use-blob-urls';
import { useSourcePicture } from '@/hooks/use-source-picture';
import { t } from '@/lib/language';

export function PhotoFinderNeeds({
    chosen,
    person,
    faces,
    onFolder,
    onPhotos,
    onPerson,
}: {
    chosen?: string;
    person?: File;
    faces: number;
    onFolder: () => void;
    onPhotos: () => void;
    onPerson: () => void;
}) {
    const done = Number(Boolean(chosen)) + Number(Boolean(person));
    const picture = useSourcePicture(person, Boolean(person));
    const pictures = useMemo(() => (picture ? [picture.blob] : []), [picture]);
    const [url] = useBlobUrls(pictures);
    return (
        <>
            <FormHeading
                title="Needed"
                detail={t('{{a}} of {{b}} done', { a: done, b: 2 })}
                progress={(done / 2) * 100}
            />
            <FormField label="1. Photos to search">
                <Text size="xs" tone="muted">
                    {chosen ?? t('A folder or several photos, such as everything from an event.')}
                </Text>
                <Row>
                    <Button size="sm" onClick={onFolder}>
                        {t('Choose folder')}
                    </Button>
                    <Button size="sm" onClick={onPhotos}>
                        {t('Choose photos')}
                    </Button>
                </Row>
            </FormField>
            <FormField label="2. Person to find">
                {person ? (
                    <Thumb
                        row
                        index={0}
                        caption={person.name}
                        look={{ image: (picture && url) ?? 'data:,' }}
                        onSelect={onPerson}
                    />
                ) : (
                    <Text size="xs" tone="muted">
                        {t('One clear photo of their face, from the front.')}
                    </Text>
                )}
                {faces > 1 ? (
                    <Text size="xs" tone="muted">
                        {t('This photo has {{a}} faces. The largest one is used.', { a: faces })}
                    </Text>
                ) : null}
                <Row>
                    <Button size="sm" onClick={onPerson}>
                        {person ? t('Choose another person') : t('Choose the person’s photo')}
                    </Button>
                </Row>
            </FormField>
        </>
    );
}
