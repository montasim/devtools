import { Text } from '@/components/ui/typography';
import { CopyValue, InspectorSection, KeyValue } from '@/components/ui/workspace';
import type { UnicodeEntry } from '@/lib/unicode-data';
import { shownChar } from '@/tools/text/unicode';
import { t } from '@/lib/language';

export function UnicodeDetails({ entry }: { entry?: UnicodeEntry }) {
    if (!entry)
        return (
            <InspectorSection title="Nothing selected">
                <Text size="inherit">{t('Pick a character to see its codes and escapes.')}</Text>
            </InspectorSection>
        );
    const code = `U+${entry.codepoint.toString(16).toUpperCase().padStart(4, '0')}`;
    return (
        <>
            <InspectorSection title={`${shownChar(entry.char)}  ${entry.name}`}>
                <KeyValue label="Category">{entry.category}</KeyValue>
                <KeyValue label="Block">
                    {entry.block === '—' ? t('Not named') : entry.block}
                </KeyValue>
                <CopyValue label="Character" value={entry.char} />
                <CopyValue label="Code point" value={code} />
                <CopyValue label="Decimal" value={String(entry.codepoint)} />
            </InspectorSection>
            <InspectorSection title="Escapes">
                <CopyValue label="HTML" value={entry.htmlDecimal} />
                <CopyValue label="HTML hex" value={entry.htmlHex} />
                <CopyValue label="CSS" value={entry.css} />
                <CopyValue label="JavaScript" value={entry.js} />
                <CopyValue label="UTF-8 bytes" value={entry.utf8Bytes} />
            </InspectorSection>
        </>
    );
}
