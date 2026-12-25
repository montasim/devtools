import { Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Fragment } from 'react';

import { Button } from '@/components/ui/button';
import { ChipRow } from '@/components/ui/design';
import { FormField, FormHeading } from '@/components/ui/form-fields';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Text } from '@/components/ui/typography';
import type { PdfMarks } from '@/hooks/use-pdf-marks';
import type { PdfMark } from '@/tools/pdf/options';
import { t } from '@/lib/language';

export const blankId = (index: number) => `own-blank-${index}`;

const isTall = (mark: PdfMark) => mark.height > (mark.size ?? 1) * 2.6;

export function BizBlankFields({ marks, inline }: { marks: PdfMarks; inline: boolean }) {
    const list = marks.marks;
    const done = list.filter((mark) => mark.text?.trim()).length;
    if (!list.length)
        return (
            <Text size="xs" tone="muted">
                {t(
                    'No blanks were found on this PDF. Draw a box on the page where something goes, then type it here.',
                )}
            </Text>
        );
    return (
        <>
            <FormHeading
                title="Blanks"
                detail={t('{{a}} of {{b}} filled', { a: done, b: list.length })}
                progress={(done / list.length) * 100}
            />
            <Text size="xs" tone="muted">
                {t('Click a blank on the page to go to it. Draw a box to add one.')}
            </Text>
            {list.map((mark, index) => {
                const label = mark.label ?? '';
                const tall = isTall(mark);
                const box = {
                    id: blankId(index),
                    'aria-label': label,
                    placeholder: 'What to write here',
                    value: mark.text ?? '',
                    onFocus: () => marks.choose(index),
                    onChange: (event: { target: { value: string } }) =>
                        marks.edit(index, { text: event.target.value }),
                };
                return (
                    <Fragment key={index}>
                        <FormField label={label} inline={inline && !tall}>
                            {tall ? <Textarea {...box} rows={2} /> : <Input {...box} />}
                        </FormField>
                        {index === marks.chosen ? (
                            <ChipRow align="buttons">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => marks.remove(index)}
                                >
                                    <HugeiconsIcon icon={Cancel01Icon} />
                                    {t('Remove')} {label}
                                </Button>
                            </ChipRow>
                        ) : null}
                    </Fragment>
                );
            })}
        </>
    );
}
