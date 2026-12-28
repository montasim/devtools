import { Download04Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo } from 'react';

import { Button } from '@/components/ui/button';
import { ChatLayout, ChatShimmer, ChatText } from '@/components/ui/chat';
import { ChatPictures } from '@/components/ui/chat-pictures';
import { usePersonRun } from '@/hooks/use-person-run';
import { t } from '@/lib/language';
import { saveFoundPhotos } from '@/lib/person-photo';
import { foundLine } from '@/tools/images/person-finder';

export function ChatFoundPhotos() {
    const { run, found } = usePersonRun();
    const pictures = useMemo(
        () =>
            (found?.matches ?? []).map(({ path, file, thumb, likeness }) => ({
                name: path,
                blob: thumb ?? file,
                note: `${t('Likeness')} ${Math.round(likeness)}`,
            })),
        [found],
    );
    if (run.status === 'work' && !found) return <ChatShimmer>{t('Looking for faces')}</ChatShimmer>;
    if (run.status === 'error')
        return <ChatText kind="muted-sm">{t(run.error?.title ?? '')}</ChatText>;
    if (!found) return null;
    return (
        <>
            <ChatText kind="strong">
                {pictures.length ? t(foundLine(found)) : t('No photos of this person')}
            </ChatText>
            {pictures.length ? (
                <>
                    <ChatPictures pictures={pictures} />
                    <ChatLayout kind="actions">
                        <Button size="sm" onClick={() => void saveFoundPhotos(found.matches)}>
                            <HugeiconsIcon icon={Download04Icon} />
                            {t('Found photos (.zip)')}
                        </Button>
                    </ChatLayout>
                </>
            ) : null}
        </>
    );
}
