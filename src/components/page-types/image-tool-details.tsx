import { Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { ImageToolFound } from '@/components/page-types/image-tool-found';
import type { ImageToolSetup } from '@/components/page-types/image-tool-setups';
import { Button } from '@/components/ui/button';
import { ImageRows } from '@/components/ui/image-stage';
import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import type { ImageMarks } from '@/hooks/use-image-marks';
import { byteLabel } from '@/lib/text-counts';
import type { ImageResult } from '@/tools/images/report';
import { t } from '@/lib/language';

export function ImageToolDetails({
    setup,
    files,
    result,
    marks,
    action,
    onFiles,
    onAdd,
}: {
    setup: ImageToolSetup;
    files: File[];
    result?: ImageResult;
    marks?: ImageMarks;
    action?: string;
    onFiles: (files: File[]) => void;
    onAdd: () => void;
}) {
    const seen = result?.files.length === 1 ? result.files[0]?.found : undefined;
    const marked = marks ? marks.areas.length + marks.strokes.length : 0;
    const move = (from: number, to: number) => {
        const next = [...files];
        const [moved] = next.splice(from, 1);
        if (moved) next.splice(to, 0, moved);
        onFiles(next);
    };
    return (
        <>
            {marks && marks.kind !== 'pick' ? (
                <InspectorSection title={marks.kind === 'strokes' ? 'Painted' : 'Marked areas'}>
                    {marks.kind === 'strokes' ? (
                        <KeyValue label="Strokes">{String(marks.strokes.length)}</KeyValue>
                    ) : (
                        <ImageRows
                            rows={marks.areas.map((area, index) => ({
                                key: String(index),
                                name: `Area ${index + 1}`,
                                detail: `${Math.round(area.width * 100)}% × ${Math.round(area.height * 100)}%`,
                            }))}
                            onRemove={(index) =>
                                marks.setAreas(marks.areas.filter((_, other) => other !== index))
                            }
                            onAdd={
                                marks.kind === 'area' && marks.areas.length
                                    ? undefined
                                    : () =>
                                          marks.setAreas([
                                              ...marks.areas,
                                              { x: 0.3, y: 0.3, width: 0.4, height: 0.4 },
                                          ])
                            }
                        />
                    )}
                    {marked && marks.kind === 'strokes' ? (
                        <>
                            <Button
                                size="sm"
                                onClick={() => marks.setStrokes(marks.strokes.slice(0, -1))}
                            >
                                {t('Undo the last stroke')}
                            </Button>
                            <Button
                                size="sm"
                                variant="outline-danger"
                                onClick={() => marks.setStrokes([])}
                            >
                                <HugeiconsIcon icon={Delete02Icon} />
                                {t('Clear')}
                            </Button>
                        </>
                    ) : null}
                </InspectorSection>
            ) : null}
            {result?.found ? (
                <ImageToolFound found={result.found} action={action} marks={marks} />
            ) : seen ? (
                <ImageToolFound found={seen} />
            ) : null}
            {marks?.picked ? (
                <InspectorSection title="Picked color">
                    <KeyValue label="Color">{marks.picked}</KeyValue>
                </InspectorSection>
            ) : null}
            {result?.shown === 'colors' ? (
                <InspectorSection title="Share of the picture">
                    {(result.colors ?? []).map((color) => (
                        <KeyValue key={color.hex} label={color.text}>
                            {t(color.note)}
                        </KeyValue>
                    ))}
                </InspectorSection>
            ) : null}
            {result?.sections.map((section) => (
                <InspectorSection key={section.title} title={section.title}>
                    {section.facts.map(([label, value]) => (
                        <KeyValue key={label} label={label}>
                            {value}
                        </KeyValue>
                    ))}
                </InspectorSection>
            ))}
            {setup.most > 1 ? (
                <InspectorSection title={t('Images · {{a}}', { a: files.length })}>
                    <ImageRows
                        rows={files.map((file, index) => ({
                            key: `${index}:${file.name}`,
                            name: file.name,
                            detail: byteLabel(file.size),
                        }))}
                        ordered={setup.ordered || setup.most === 2}
                        onMove={move}
                        onRemove={(index) => onFiles(files.filter((_, other) => other !== index))}
                        onAdd={files.length < setup.most ? onAdd : undefined}
                    />
                </InspectorSection>
            ) : null}
        </>
    );
}
