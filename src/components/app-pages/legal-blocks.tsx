import { LegalTextRun } from '@/components/app-pages/legal-text-run';
import {
    LegalList,
    LegalListItem,
    LegalParagraph,
    LegalSubheading,
} from '@/components/ui/misc-pages';
import type { LegalBlock } from '@/lib/legal-content';

export function LegalBlocks({ blocks }: { blocks: LegalBlock[] }) {
    return (
        <>
            {blocks.map((block, index) =>
                block.kind === 'h' ? (
                    <LegalSubheading key={index}>{block.text}</LegalSubheading>
                ) : block.kind === 'p' ? (
                    <LegalParagraph key={index}>
                        <LegalTextRun text={block.text} />
                    </LegalParagraph>
                ) : (
                    <LegalList key={index}>
                        {block.items.map((item, at) => (
                            <LegalListItem key={at}>
                                <LegalTextRun text={item} />
                            </LegalListItem>
                        ))}
                    </LegalList>
                ),
            )}
        </>
    );
}
