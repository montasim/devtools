import { useMemo, type ReactNode } from 'react';

import { CodeBlock } from '@/components/ui/code';
import { diffSwap, diffTones, type DiffTone } from '@/lib/diff-look';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

function ChangeMark({ which, children }: { which: 'left' | 'right'; children: ReactNode }) {
    return (
        <mark
            className={cn(
                'rounded-[2px]',
                which === 'left'
                    ? 'bg-destructive/25 text-destructive'
                    : 'bg-primary/25 text-primary-text',
            )}
        >
            {children}
        </mark>
    );
}

function DiffText({ line }: { line: string }) {
    const swap = diffSwap(line);
    return swap ? (
        <>
            {t(swap.lead)}
            <ChangeMark which="left">{swap.from}</ChangeMark>
            {' → '}
            <ChangeMark which="right">{swap.to}</ChangeMark>
        </>
    ) : (
        line
    );
}

function DiffLines({
    lines,
    tones,
    ...look
}: {
    lines: string[];
    tones?: DiffTone[];
    wrap?: boolean;
    numbered?: boolean;
    starts?: number[];
    current?: number;
}) {
    const shown = useMemo(
        () => lines.map((line, at) => <DiffText key={at} line={line} />),
        [lines],
    );
    const read = useMemo(() => tones ?? diffTones(lines), [lines, tones]);
    return <CodeBlock lines={shown} tones={read} {...look} />;
}

export { ChangeMark, DiffLines, DiffText };
