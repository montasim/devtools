import { CodeSurface, Pane, PaneStack, ReferenceGrid, ReferenceTile } from '@/components/ui/code';
import { ResultEmpty } from '@/components/ui/result-empty';
import { TextSource } from '@/components/ui/text-source';
import { countOf } from '@/lib/text-tools';
import type { UnicodeReport } from '@/tools/text/unicode';

const glyphOf = (char: string) =>
    /\p{Z}/u.test(char) ? '␣' : /\p{Cc}|\p{Cf}/u.test(char) ? '⬚' : char;

const codeOf = (codepoint: number) => `U+${codepoint.toString(16).toUpperCase().padStart(4, '0')}`;

export function UnicodeMain({
    report,
    value,
    onChange,
    pasted,
    onPaste,
    picked,
    onPick,
}: {
    report?: UnicodeReport;
    value: string;
    onChange: (value: string) => void;
    pasted: boolean;
    onPaste: () => void;
    picked: number;
    onPick: (index: number) => void;
}) {
    const characters = value && report ? report.characters : [];
    return (
        <PaneStack split="short">
            <TextSource
                compact
                value={value}
                onChange={onChange}
                pasted={pasted}
                onPaste={onPaste}
            />
            <Pane
                title={characters.length ? countOf(characters.length, 'character') : 'Characters'}
            >
                {characters.length ? (
                    <ReferenceGrid>
                        {characters.map((entry, index) => (
                            <ReferenceTile
                                key={index}
                                code={glyphOf(entry.char)}
                                title={entry.name}
                                detail={`${codeOf(entry.codepoint)} · ${entry.category}`}
                                index={index}
                                glyph
                                selected={index === picked}
                                onClick={() => onPick(index)}
                            />
                        ))}
                    </ReferenceGrid>
                ) : (
                    <CodeSurface>
                        <ResultEmpty
                            title="Each character will appear here"
                            hint="Paste or type the characters to inspect"
                        />
                    </CodeSurface>
                )}
            </Pane>
        </PaneStack>
    );
}
