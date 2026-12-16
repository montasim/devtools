import { Prose, ProseHeading, ProseList, ProseParagraph, ProseTitle } from '@/components/ui/prose';

export function TextDocProse({ lines }: { lines: string[] }) {
    const blocks = lines.reduce<(string | string[])[]>((all, line) => {
        const last = all.at(-1);
        if (line.startsWith('- ') && Array.isArray(last)) last.push(line.slice(2));
        else all.push(line.startsWith('- ') ? [line.slice(2)] : line);
        return all;
    }, []);
    return (
        <Prose>
            {blocks.map((block, index) =>
                Array.isArray(block) ? (
                    <ProseList key={index} items={block} />
                ) : block.startsWith('# ') ? (
                    <ProseTitle key={index}>{block.slice(2)}</ProseTitle>
                ) : block.startsWith('## ') ? (
                    <ProseHeading key={index}>{block.slice(3)}</ProseHeading>
                ) : (
                    <ProseParagraph key={index}>{block}</ProseParagraph>
                ),
            )}
        </Prose>
    );
}
