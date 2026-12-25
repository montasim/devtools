import {
    DocumentLine,
    DocumentLines,
    DocumentPage,
    DocumentTitle,
    MissingMark,
} from '@/components/ui/pages';
import { Text } from '@/components/ui/typography';
import { Canvas } from '@/components/ui/workspace';
import { lookOf, type BizPaper } from '@/lib/biz-paper';
import { t } from '@/lib/language';

const WORDED: Record<string, (cell: string) => string> = {
    Quantity: (cell) => `× ${cell}`,
    Hours: (cell) => `× ${cell}`,
    Discount: (cell) => (cell === '0%' ? '' : t('{{a}} off', { a: cell })),
    Tax: (cell) => t('{{a}} tax', { a: cell }),
};

const DAY = /^\d{1,2} [A-Z][a-z]{2,3} \d{4}$/;
const shownValue = (value: string) => (DAY.test(value) ? t(value) : value);

export function BizPreview({
    paper,
    template,
    small,
}: {
    paper: BizPaper;
    template: string;
    small: boolean;
}) {
    const look = lookOf(template);
    const describe = (row: string[]) =>
        row
            .slice(0, -1)
            .map((cell, index) => WORDED[paper.columns[index] ?? '']?.(cell) ?? cell)
            .filter(Boolean)
            .join(' · ');
    return (
        <Canvas align="sheet">
            <DocumentPage size={small ? 'sheet-sm' : 'sheet'} serif={look.serif}>
                <DocumentLine
                    label={<DocumentTitle size="lg">{t(paper.title)}</DocumentTitle>}
                    value={paper.number || <MissingMark>{t('Number needed')}</MissingMark>}
                />
                {[...paper.parties, ...paper.details].map((pair) => (
                    <DocumentLine
                        key={pair.label}
                        label={pair.label}
                        value={shownValue(pair.value) || <MissingMark>{t('needed')}</MissingMark>}
                        multiline
                    />
                ))}
                <DocumentLines>
                    {paper.rows.length ? (
                        paper.rows.map((row, index) => (
                            <DocumentLine key={index} label={describe(row)} value={row.at(-1)} />
                        ))
                    ) : (
                        <MissingMark>{t('Add at least one item')}</MissingMark>
                    )}
                </DocumentLines>
                <DocumentLines>
                    {paper.amounts.map((pair, index) => (
                        <DocumentLine
                            key={pair.label}
                            label={pair.label}
                            value={pair.value}
                            total={index === paper.amounts.length - 1}
                            ink={
                                index === paper.amounts.length - 1
                                    ? { size: look.total + 5, color: look.accent }
                                    : undefined
                            }
                        />
                    ))}
                </DocumentLines>
                {paper.notes ? (
                    <Text size="inherit" tone="inherit">
                        {paper.notes}
                    </Text>
                ) : null}
            </DocumentPage>
        </Canvas>
    );
}
