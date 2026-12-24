import { StatusNote } from '@/components/ui/code';
import { Skeleton } from '@/components/ui/skeleton';
import { BarSpacer } from '@/components/ui/workspace';
import type { ShownRefs } from '@/hooks/use-ref-list';
import type { RefPage } from '@/lib/dev-ref';
import { countOf } from '@/lib/text-tools';

export function DevRefStatus({
    refs: { entries, count, total, filter, loading, skeleton, first },
    page: { noun },
    note,
}: {
    refs: ShownRefs;
    page: RefPage;
    note: string;
}) {
    const amount =
        count === total
            ? countOf(count, noun.one, noun.many)
            : `${count.toLocaleString('en')} of ${total.toLocaleString('en')} ${noun.many}`;
    return (
        <>
            <StatusNote>
                {loading
                    ? skeleton && (first?.amount ?? <Skeleton width={96} />)
                    : [
                          amount,
                          ...(entries.length < count ? [`first ${entries.length} shown`] : []),
                          ...(filter ? [filter] : []),
                      ].join(' · ')}
            </StatusNote>
            <BarSpacer />
            <StatusNote>{note}</StatusNote>
        </>
    );
}
