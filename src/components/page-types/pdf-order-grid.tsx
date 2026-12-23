import type { KeyboardEvent } from 'react';

import { PdfThumb } from '@/components/ui/document-preview';
import { PageThumb } from '@/components/ui/pages';
import { Canvas, ThumbGrid } from '@/components/ui/workspace';
import type { PdfOrder } from '@/hooks/use-pdf-order';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

const COLUMNS: Record<WorkspaceSize, number> = { phone: 3, tablet: 4, desktop: 6 };

export const FILE_COLORS = ['#378add', '#1d9e75', '#d85a30', '#7f77dd', '#c2589a', '#a8811f'];

const TURNS = [0, 90, 180, 270] as const;

function pageKeys(event: KeyboardEvent, order: PdfOrder) {
    const key = event.key.toLowerCase();
    const command = event.ctrlKey || event.metaKey;
    const run =
        event.altKey && key === 'arrowleft'
            ? () => order.shift(-1)
            : event.altKey && key === 'arrowright'
              ? () => order.shift(1)
              : command && key === 'd'
                ? order.duplicate
                : key === 'delete' || key === 'backspace'
                  ? order.remove
                  : key === 'r' && !command && !event.altKey
                    ? () => order.turn(event.shiftKey ? 270 : 90)
                    : undefined;
    if (!run || !order.chosen.length) return;
    event.preventDefault();
    run();
}

export function PdfOrderGrid({
    files,
    order,
    size,
}: {
    files: File[];
    order: PdfOrder;
    size: WorkspaceSize;
}) {
    return (
        <Canvas align="document">
            <ThumbGrid columns={COLUMNS[size]} gap="md">
                {order.entries.map((entry, index) => (
                    <PageThumb
                        key={entry.key}
                        number={index + 1}
                        size="fill"
                        rotation={TURNS[entry.turn / 90]}
                        accent={
                            files.length > 1
                                ? FILE_COLORS[files.indexOf(entry.file) % FILE_COLORS.length]
                                : undefined
                        }
                        selected={order.chosen.includes(entry.key)}
                        onSelect={(through) => order.toggle(entry.key, through)}
                        onKeys={(event) => pageKeys(event, order)}
                        onMove={{ index, to: order.move }}
                        preview={<PdfThumb file={entry.file} number={entry.page + 1} />}
                    />
                ))}
            </ThumbGrid>
        </Canvas>
    );
}
