import { ImageToolPage } from '@/components/page-types/image-tool-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PhotoFinderPage } from '@/components/page-types/photo-finder-page';
import { QrScannerPage } from '@/components/page-types/qr-scanner-page';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { PERSON_FINDER } from '@/tools/images/person-finder';

export function ImagePage(props: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'photo-editor';
    if (id === 'qr-code-scanner') return <QrScannerPage {...props} />;
    if (id === PERSON_FINDER) return <PhotoFinderPage {...props} />;
    return <ImageToolPage key={id} id={id} title="Photo editor" {...props} />;
}
