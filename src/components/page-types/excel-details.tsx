import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { sizeText } from '@/lib/files-browse';
import type { SheetPage } from '@/tools/data/excel';
import { t } from '@/lib/language';

export function ExcelDetails({ page, row }: { page: SheetPage; row: number }) {
    const picked = page.rows[row];
    const hidden = page.sheets.filter((sheet) => sheet.hidden).length;
    return (
        <>
            <InspectorSection title="File">
                <KeyValue label="Size">{sizeText(page.size / 1e6)}</KeyValue>
                <KeyValue label="Sheets">{page.sheets.length.toLocaleString('en')}</KeyValue>
                {hidden ? (
                    <KeyValue label="Hidden sheets">{hidden.toLocaleString('en')}</KeyValue>
                ) : null}
            </InspectorSection>
            <InspectorSection title="Sheet">
                <KeyValue label="Rows">{page.total.toLocaleString('en')}</KeyValue>
                <KeyValue label="Columns">{page.columns.length.toLocaleString('en')}</KeyValue>
            </InspectorSection>
            {picked ? (
                <InspectorSection title={t('Row {{a}}', { a: picked.line.toLocaleString('en') })}>
                    {page.columns.map((name, at) => (
                        <KeyValue key={name} label={name} asGiven>
                            {picked.cells[at] || t('empty')}
                        </KeyValue>
                    ))}
                </InspectorSection>
            ) : null}
        </>
    );
}
