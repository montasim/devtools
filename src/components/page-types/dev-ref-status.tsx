import { StatusNote } from '@/components/ui/code';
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
    const { rows, filter } = useRefRows(all);
    return (
        <>
            <StatusNote>
                {`${rows.length.toLocaleString('en')} of ${total.toLocaleString('en')} ${noun}${filter && filter !== 'all' ? ` · ${filter}` : ''}`}
            </StatusNote>
            <BarSpacer />
            <StatusNote>Pick an entry to see its details</StatusNote>
        </>
    );
}
