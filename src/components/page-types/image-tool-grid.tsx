import { useMemo } from 'react';

import { Canvas, Thumb, ThumbGrid } from '@/components/ui/workspace';
import { useBlobUrls } from '@/hooks/use-blob-urls';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import type { MadeFile } from '@/tools/images/report';

const COLUMNS: Record<WorkspaceSize, number> = { phone: 2, tablet: 3, desktop: 4 };

export function ImageToolGrid({
    files,
    size,
    onOpen,
}: {
    files: MadeFile[];
    size: WorkspaceSize;
    onOpen: (index: number) => void;
}) {
    const blobs = useMemo(() => files.map((file) => file.blob), [files]);
    const urls = useBlobUrls(blobs);
    return (
        <Canvas align="top">
            <ThumbGrid columns={COLUMNS[size]} gap="md">
                {files.map((file, index) => (
                    <Thumb
                        key={`${index}:${file.name}`}
                        index={index}
                        caption={`${file.name} · ${file.width} × ${file.height}`}
                        look={{ image: urls[index] ?? 'data:,' }}
                        onSelect={() => onOpen(index)}
                    />
                ))}
            </ThumbGrid>
        </Canvas>
    );
}
