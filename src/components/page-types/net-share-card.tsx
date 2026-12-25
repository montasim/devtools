import { useMemo } from 'react';

import { ChatPictures } from '@/components/ui/chat-pictures';
import { Text } from '@/components/ui/typography';
import { InspectorSection } from '@/components/ui/workspace';
import type { SharePreview } from '@/tools/dev-net/pages';
import { t } from '@/lib/language';

function pictureBlob(dataUrl: string) {
    const [head = '', body = ''] = dataUrl.split(',');
    const bytes = Uint8Array.from(atob(body), (char) => char.charCodeAt(0));
    return new Blob([bytes], { type: head.slice(5, head.indexOf(';')) });
}

export function NetShareCard({ preview }: { preview: SharePreview }) {
    const pictures = useMemo(
        () =>
            preview.picture
                ? [
                      {
                          name: preview.imageAlt || 'Preview image',
                          blob: pictureBlob(preview.picture),
                          note: preview.width ? `${preview.width} × ${preview.height}` : 'loads',
                      },
                  ]
                : [],
        [preview],
    );
    return (
        <InspectorSection title="Share card">
            {pictures.length ? <ChatPictures pictures={pictures} /> : null}
            <Text size="inherit">{t(preview.title) || t('No title')}</Text>
            {preview.description ? (
                <Text size="sm" tone="muted">
                    {t(preview.description)}
                </Text>
            ) : null}
            <Text size="sm" tone="muted">
                {preview.site}
            </Text>
        </InspectorSection>
    );
}
