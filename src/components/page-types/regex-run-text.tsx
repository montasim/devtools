import { CodeBlock, CodeSurface, Match } from '@/components/ui/code';
import { useRegexRun } from '@/hooks/use-regex-run';

export function RegexRunText() {
    const run = useRegexRun();
    return (
        <CodeSurface pad="md">
            <CodeBlock
                wrap
                numbered={false}
                lines={run.lines.map((line) => (
                    <>
                        {line.map((part, i) =>
                            part.match ? <Match key={i}>{part.text}</Match> : part.text,
                        )}
                    </>
                ))}
            />
        </CodeSurface>
    );
}
