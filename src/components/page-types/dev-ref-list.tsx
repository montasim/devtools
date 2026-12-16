import { Placeholder, ReferenceList, ReferenceRow } from '@/components/ui/code';
import { useRefRows } from '@/hooks/use-ref-rows';

export function DevRefList({
    rows: all,
    picked,
    onPick,
    noun,
}: {
    rows: [string, string, string][];
    picked: string;
    onPick: (key: string) => void;
    noun: string;
}) {
    const { rows, filter } = useRefRows(all);
    if (!rows.length)
        return (
            <Placeholder tone="muted">
                No {noun} match {filter ? `“${filter}”` : 'this filter'} · choose All to see every
                one
            </Placeholder>
        );
    return (
        <ReferenceList>
            {rows.map(([code, name, meaning]) => (
                <ReferenceRow
                    key={`${code}${name}${meaning}`}
                    code={code}
                    title={name}
                    detail={meaning}
                    selected={[code, name, meaning].join('|') === picked}
                    onClick={() => onPick([code, name, meaning].join('|'))}
                />
            ))}
        </ReferenceList>
    );
}
