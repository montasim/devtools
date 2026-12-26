import { InspectorSection, KeyValue } from '@/components/ui/workspace';
import { byteLabel } from '@/lib/text-counts';
import type { ParquetPage } from '@/tools/data/parquet';
import { t } from '@/lib/language';

export function ParquetDetails({ page, row }: { page: ParquetPage; row: number }) {
    const { info } = page;
    const values = page.rows[row];
    const codecs = [...new Set(info.columns.map(({ codec }) => codec).filter(Boolean))];
    return (
        <>
            <InspectorSection title="File">
                <KeyValue label="Rows">{info.rows.toLocaleString('en')}</KeyValue>
                <KeyValue label="Size">{byteLabel(page.size)}</KeyValue>
                <KeyValue label="Row groups">{info.rowGroups.toLocaleString('en')}</KeyValue>
                <KeyValue label="Compression">{codecs.join(', ') || 'none'}</KeyValue>
                {info.writtenBy ? <KeyValue label="Written by">{info.writtenBy}</KeyValue> : null}
            </InspectorSection>
            <InspectorSection
                title={t('Columns · {{a}}', { a: info.columns.length.toLocaleString('en') })}
            >
                {info.columns.map(({ name, type, bytes }, at) => (
                    <KeyValue key={at} label={name} asGiven>
                        {bytes ? `${type} · ${byteLabel(bytes)}` : type}
                    </KeyValue>
                ))}
            </InspectorSection>
            {values ? (
                <InspectorSection title={`Row ${(page.start + row + 1).toLocaleString('en')}`}>
                    {info.columns.map(({ name }, at) => (
                        <KeyValue key={at} label={name} asGiven>
                            {values[at] || t('missing')}
                        </KeyValue>
                    ))}
                </InspectorSection>
            ) : null}
        </>
    );
}
