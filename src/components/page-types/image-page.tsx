import { ImageToolPage } from '@/components/page-types/image-tool-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { QrScannerPage } from '@/components/page-types/qr-scanner-page';
import { useToolIdentity } from '@/hooks/use-tool-identity';

export function ImagePage(props: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'photo-editor';
    if (id === 'qr-code-scanner') return <QrScannerPage {...props} />;
    return <ImageToolPage key={id} id={id} title="Photo editor" {...props} />;
}
