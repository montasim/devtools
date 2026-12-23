import { ImageToolPage } from '@/components/page-types/image-tool-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PdfToolPage } from '@/components/page-types/pdf-tool-page';
import { PdfViewerPage } from '@/components/page-types/pdf-viewer-page';
import { useToolIdentity } from '@/hooks/use-tool-identity';

const VIEWERS = new Set(['pdf-viewer', 'pdf-presentation-mode']);
const PICTURES = new Set(['pdf-to-images', 'images-to-pdf']);

export function PdfPagesPage(props: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'merge-pdf';
    if (PICTURES.has(id)) return <ImageToolPage key={id} id={id} {...props} />;
    if (VIEWERS.has(id)) return <PdfViewerPage key={id} id={id} {...props} />;
    return <PdfToolPage key={id} id={id} {...props} />;
}
