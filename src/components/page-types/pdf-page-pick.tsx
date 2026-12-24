import { useState } from 'react';

import { PdfThumb } from '@/components/ui/document-preview';
import { PageThumb } from '@/components/ui/pages';
import { Canvas, ThumbGrid } from '@/components/ui/workspace';
import { between } from '@/hooks/use-pdf-order';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { parsePageRange, rangeLabel } from '@/lib/pdf-pages';

const COLUMNS: Record<WorkspaceSize, number> = { phone: 3, tablet: 4, desktop: 6 };

export function PdfPagePick({
    file,
    total,
    range,
    size,
    onRange,
}: {
    file: File;
    total: number;
    range: string;
    size: WorkspaceSize;
    onRange: (range: string) => void;
}) {
    const read = parsePageRange(range, total);
    const picked = read && 'pages' in read ? read.pages : [];
    const [last, setLast] = useState<number>();
    const toggle = (page: number, through: boolean) => {
        setLast(page);
        const run =
            through && last
                ? between(
                      Array.from({ length: total }, (_, index) => index + 1),
                      last,
                      page,
                  )
                : [];
        onRange(
            rangeLabel(
                (run.length
                    ? [...new Set([...picked, ...run])]
                    : picked.includes(page)
                      ? picked.filter((one) => one !== page)
                      : [...picked, page]
                ).sort((a, b) => a - b),
            ).replaceAll('–', '-'),
        );
    };
    return (
        <Canvas align="document">
            <ThumbGrid columns={COLUMNS[size]} gap="md">
                {Array.from({ length: total }, (_, index) => index + 1).map((page) => (
                    <PageThumb
                        key={page}
                        number={page}
                        size="fill"
                        selected={picked.includes(page)}
                        onSelect={(through) => toggle(page, through)}
                        preview={<PdfThumb file={file} number={page} />}
                    />
                ))}
            </ThumbGrid>
        </Canvas>
    );
}
