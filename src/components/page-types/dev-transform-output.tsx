import type { ReactNode } from 'react';

import { AesResult } from '@/components/page-types/aes-result';
import { CodeBlock, CodeSurface } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { useConversion } from '@/hooks/use-conversion';
import { outputTable } from '@/lib/output-views';

export function DevTransformOutput({
    lines: given,
    tree,
    view,
    side,
}: {
    lines: string[];
    tree?: ReactNode[];
    view: string;
    side?: 'from' | 'to';
}) {
    const result = useConversion();
    if (side === 'to' && result?.secret) return <AesResult secret={result.secret} />;
    const lines = side && result ? result[side] : given;
    if (view === 'table') {
        const table = outputTable(lines);
        return <DataTable columns={table.columns} rows={table.rows} wrap />;
    }
    return (
        <CodeSurface>
            {view === 'raw' ? (
                <CodeBlock lines={lines} wrap numbered={false} />
            ) : (
                <CodeBlock lines={side ? lines : (tree ?? lines)} wrap={result?.wrap} />
            )}
        </CodeSurface>
    );
}
