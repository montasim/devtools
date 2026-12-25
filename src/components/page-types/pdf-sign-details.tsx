import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ColorField } from '@/components/ui/design';
import { DrawingPad, type StageStroke } from '@/components/ui/image-stage';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Text } from '@/components/ui/typography';
import { InspectorSection } from '@/components/ui/workspace';
import type { PdfMarks } from '@/hooks/use-pdf-marks';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { signaturePicture } from '@/lib/signature-picture';
import type { PdfMark } from '@/tools/pdf/options';
import { t } from '@/lib/language';

const INK = '#1d3a8a';

export function PdfSignDetails({
    marks,
    more,
    onMore,
}: {
    marks: PdfMarks;
    more: Partial<PdfMark>;
    onMore: (more: Partial<PdfMark>) => void;
}) {
    const [mode, setMode] = useState('Type');
    const [strokes, setStrokes] = useState<StageStroke[]>([]);
    const ink = more.color ?? INK;
    const takePicture = (file: File, color = ink) => {
        marks.change({ pictures: [...marks.pictures, file] });
        onMore({ asset: marks.pictures.length, color });
    };
    const draw = (next: StageStroke[], color = ink) => {
        setStrokes(next);
        if (!next.length) {
            onMore({ color });
            return;
        }
        void signaturePicture(next, color).then((file) => {
            if (file) takePicture(file, color);
        });
    };
    return (
        <InspectorSection title="Your signature">
            <ToggleGroup
                type="single"
                value={mode}
                onValueChange={(next) => {
                    if (!next) return;
                    setMode(next);
                    setStrokes([]);
                    onMore({ color: ink });
                }}
                aria-label={t('Signature')}
            >
                {['Type', 'Draw', 'Image'].map((one) => (
                    <ToggleGroupItem key={one} value={one}>
                        {one}
                    </ToggleGroupItem>
                ))}
            </ToggleGroup>
            {mode === 'Type' ? (
                <Input
                    width="full"
                    aria-label={t('Your name')}
                    placeholder={t('Your name')}
                    value={more.text ?? ''}
                    onChange={(event) =>
                        onMore({ color: ink, text: event.target.value || undefined })
                    }
                />
            ) : null}
            {mode === 'Draw' ? (
                <>
                    <DrawingPad strokes={strokes} ink={ink} onStrokes={(next) => draw(next)} />
                    <Button size="sm" disabled={!strokes.length} onClick={() => draw([])}>
                        {t('Clear')}
                    </Button>
                </>
            ) : null}
            {mode === 'Image' ? (
                <Button
                    size="sm"
                    onClick={() =>
                        pickFile(
                            ([file]) => {
                                if (file) takePicture(file);
                            },
                            false,
                            'image/*',
                        )
                    }
                >
                    {more.asset === undefined
                        ? t('Choose image')
                        : (marks.pictures[more.asset]?.name ?? t('Choose image'))}
                </Button>
            ) : (
                <ColorField
                    label="Ink"
                    color={ink}
                    onChange={(color) =>
                        mode === 'Draw' ? draw(strokes, color) : onMore({ ...more, color })
                    }
                />
            )}
            <Text size="xs" tone="muted">
                {t('Click the page where the signature goes.')}
            </Text>
        </InspectorSection>
    );
}
