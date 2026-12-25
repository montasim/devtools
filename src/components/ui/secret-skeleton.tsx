import { CodeBlock, CopyButton } from '@/components/ui/code';
import { SecretValue } from '@/components/ui/figures';
import { Skeleton, TextSkeleton, ValueSkeleton } from '@/components/ui/skeleton';

const wide = (line: string) => `${line.length}ch`;

function SecretSkeleton({
    look,
    lines,
    numbered,
}: {
    look: 'value' | 'list' | 'colors';
    lines: string[];
    numbered?: boolean;
}) {
    if (look === 'colors')
        return (
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {lines.map((_, index) => (
                    <div
                        key={index}
                        className="flex min-w-0 items-center gap-2 rounded-lg border border-border bg-muted px-2.5 py-2"
                    >
                        <span className="size-8 flex-none">
                            <Skeleton shape="block" />
                        </span>
                        <span className="min-w-0 flex-1 font-mono text-xs">
                            <Skeleton width="7ch" />
                        </span>
                        <CopyButton label="Copy" text="" iconOnly disabled={false} />
                    </div>
                ))}
            </div>
        );
    if (look === 'list')
        return (
            <CodeBlock
                lines={lines.map((line, index) => (
                    <span key={index} className="inline-block max-w-full align-top">
                        <TextSkeleton width={wide(line)} />
                    </span>
                ))}
                numbered={numbered}
                boxed
                wrap
            />
        );
    return (
        <SecretValue size="md">
            <ValueSkeleton like={(lines[0] ?? '').replace(/[^-]/g, 'x')} />
        </SecretValue>
    );
}

export { SecretSkeleton };
