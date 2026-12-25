import { Delete02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { ColorField } from '@/components/ui/design';
import { ImageRows } from '@/components/ui/image-stage';
import { Textarea } from '@/components/ui/textarea';
import { InspectorSection } from '@/components/ui/workspace';
import { Text } from '@/components/ui/typography';
import type { PdfMarks } from '@/hooks/use-pdf-marks';
import type { PdfMarkKind } from '@/tools/pdf/options';
import { t } from '@/lib/language';

export function PdfMarkDetails({
    marks,
    kind,
    page,
    onPage,
    onAdd,
}: {
    kind?: PdfMarkKind;
    marks: PdfMarks;
    page: number;
    onPage: (page: number) => void;
    onAdd?: () => void;
}) {
    const { chosen } = marks;
    const mark = chosen === undefined ? undefined : marks.marks[chosen];
    const typing = kind === 'Edit text';
    const written = mark && mark.text !== undefined && mark.asset === undefined && !mark.path;
    const colored = mark && mark.kind !== 'Redact' && mark.asset === undefined;
    return (
        <>
            {mark && chosen !== undefined && (written || colored) ? (
                <InspectorSection title={mark.was ? 'Chosen line' : 'Chosen mark'}>
                    {written ? (
                        <Textarea
                            aria-label={t('Words')}
                            placeholder={t('The words on the page')}
                            value={mark.text}
                            onChange={(event) => marks.edit(chosen, { text: event.target.value })}
                        />
                    ) : null}
                    {colored ? (
                        <ColorField
                            label="Color"
                            color={mark.color}
                            onChange={(color) => marks.edit(chosen, { color })}
                        />
                    ) : null}
                </InspectorSection>
            ) : null}
            {typing && !mark ? (
                <InspectorSection title="Edit a line">
                    <Text size="xs" tone="muted">
                        {t('Click an outlined line on the page, then type the new words here.')}
                    </Text>
                </InspectorSection>
            ) : null}
            <InspectorSection title={`${typing ? 'Changes' : 'Marks'} · ${marks.marks.length}`}>
                <ImageRows
                    rows={marks.marks.slice(0, 200).map((one, index) => ({
                        key: String(index),
                        name: one.asset === undefined && one.text ? one.text : one.kind,
                        detail: t('Page {{a}}', { a: one.page + 1 }),
                    }))}
                    onOpen={(index) => {
                        marks.choose(index);
                        const at = marks.marks[index]?.page;
                        if (at !== undefined && at + 1 !== page) onPage(at + 1);
                    }}
                    onRemove={marks.remove}
                    onAdd={onAdd}
                />
                {marks.marks.length > 1 ? (
                    <Button
                        size="sm"
                        variant="outline-danger"
                        onClick={() => marks.change({ marks: [] })}
                    >
                        <HugeiconsIcon icon={Delete02Icon} />
                        {typing ? t('Remove all changes') : t('Remove all marks')}
                    </Button>
                ) : null}
            </InspectorSection>
        </>
    );
}
