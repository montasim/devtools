import { PdfPages, PdfThumb } from '@/components/ui/document-preview';
import { Notice } from '@/components/ui/state';
import { Canvas } from '@/components/ui/workspace';
import { usePdfCopy } from '@/hooks/use-pdf-copy';
import type { PdfMade } from '@/tools/pdf/report';

export function PdfMadePages({ file, small }: { file: PdfMade; small?: boolean }) {
    const { pdf, failed } = usePdfCopy(file);
    if (small) return <PdfThumb file={pdf} number={1} />;
    if (failed)
        return (
            <Canvas>
                <Notice
                    tone="info"
                    title="There is no preview for this file"
                    detail="It is ready. Download it to open it in its own app."
                />
            </Canvas>
        );
    return <PdfPages file={pdf} />;
}
