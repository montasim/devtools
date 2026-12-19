import { StatusNote } from '@/components/ui/code';
import { Skeleton } from '@/components/ui/skeleton';
import { BarSpacer } from '@/components/ui/workspace';
import { useRefRows } from '@/hooks/use-ref-rows';

export function DevRefStatus({
    rows: all,
    total,
    noun,
}: {
    rows: [string, string, string][];
    total: number;
    noun: string;
}) {
    const { rows, filter, loading, skeleton } = useRefRows(all);
    return (
        <>
            <StatusNote>
                {loading
                    ? skeleton && <Skeleton width={96} />
                    : `${rows.length.toLocaleString('en')} of ${total.toLocaleString('en')} ${noun}${filter && filter !== 'all' ? ` · ${filter}` : ''}`}
            </StatusNote>
            <BarSpacer />
            <StatusNote>Pick an entry to see its details</StatusNote>
        </>
    );
}
