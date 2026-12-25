import { HashtagIcon } from '@hugeicons/core-free-icons';

import { outlineOf, type TextDocTool } from '@/components/page-types/text-doc-tools';
import { HistoryItem, HistoryList, InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useTextDoc } from '@/hooks/use-text-doc';
import { t } from '@/lib/language';

const EXAMPLE_OUTLINE = ['Release notes', 'Fixed'];

export function TextDocOutline({
    own: given,
    headings,
    current = 0,
    onPick,
    empty = 'Start a line with # to add one',
    showTitle = true,
}: {
    empty?: string;
    own?: TextDocTool;
    headings?: string[];
    current?: number;
    onPick?: (index: number) => void;
    showTitle?: boolean;
}) {
    const own = useTextDoc(given);
    const outline =
        headings ??
        (own?.source || own?.page || own?.sourcePage ? outlineOf(own) : EXAMPLE_OUTLINE);
    if (headings && !headings.length)
        return (
            <InspectorSection title={showTitle ? 'Outline' : undefined}>
                <KeyValue label="Headings">{t(empty)}</KeyValue>
            </InspectorSection>
        );
    return outline.length ? (
        <InspectorSection title={showTitle ? 'Outline' : undefined}>
            <HistoryList label="Outline">
                {outline.map((heading, index) => (
                    <HistoryItem
                        key={`${index}-${heading}`}
                        icon={HashtagIcon}
                        current={index === current}
                        onSelect={onPick ? () => onPick(index) : undefined}
                    >
                        {heading}
                    </HistoryItem>
                ))}
            </HistoryList>
        </InspectorSection>
    ) : null;
}
