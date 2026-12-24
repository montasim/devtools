import { PdfMadePages } from '@/components/page-types/pdf-made-pages';
import { PageThumb } from '@/components/ui/pages';
import { Canvas, ThumbGrid } from '@/components/ui/workspace';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import type { PdfMade } from '@/tools/pdf/report';

const COLUMNS: Record<WorkspaceSize, number> = { phone: 2, tablet: 3, desktop: 5 };

export function PdfResultView({
    files,
    chosen,
    size,
    onOpen,
}: {
    files: PdfMade[];
    chosen?: number;
    size: WorkspaceSize;
    onOpen: (index: number) => void;
}) {
    const one = files.length === 1 ? files[0] : files[chosen ?? -1];
    if (one) return <PdfMadePages key={one.name} file={one} />;
    return (
        <Canvas align="document">
            <ThumbGrid columns={COLUMNS[size]} gap="md">
                {files.map((file, index) => (
                    <PageThumb
                        key={file.name}
                        number={index + 1}
                        caption={file.name}
                        size="fill"
                        onSelect={() => onOpen(index)}
                        preview={<PdfMadePages file={file} small />}
                    />
                ))}
            </ThumbGrid>
        </Canvas>
    );
}
