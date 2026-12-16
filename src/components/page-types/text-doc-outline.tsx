import { HashtagIcon } from '@hugeicons/core-free-icons';

import { outlineOf, type TextDocTool } from '@/components/page-types/text-doc-tools';
import { HistoryItem, HistoryList, InspectorSection } from '@/components/ui/workspace';
import { useTextDoc } from '@/hooks/use-text-doc';

const EXAMPLE_OUTLINE = ['Release notes', 'Fixed'];

export function TextDocOutline({ own: given }: { own?: TextDocTool }) {
    const own = useTextDoc(given);
    const outline = own?.source || own?.page || own?.sourcePage ? outlineOf(own) : EXAMPLE_OUTLINE;
    return outline.length ? (
        <InspectorSection title="Outline">
            <HistoryList label="Outline">
                {outline.map((heading, index) => (
                    <HistoryItem key={heading} icon={HashtagIcon} current={index === 0}>
                        {heading}
                    </HistoryItem>
                ))}
            </HistoryList>
        </InspectorSection>
    ) : null;
}
