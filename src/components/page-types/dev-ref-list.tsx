import {
    Placeholder,
    ReferenceGrid,
    ReferenceList,
    ReferenceRow,
    ReferenceTile,
} from '@/components/ui/code';
import { ReferenceGridSkeleton } from '@/components/ui/reference-skeleton';
import { useRefRows } from '@/hooks/use-ref-rows';
import { useToolIdentity } from '@/hooks/use-tool-identity';

const LISTED = new Set(['keyboard-inspector']);
const GLYPHS = new Set(['emoji', 'unicode-lookup']);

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
    const { rows, filter, loading, skeleton } = useRefRows(all);
    const id = useToolIdentity()?.id ?? '';
    if (loading) return <ReferenceGridSkeleton label={`Loading ${noun}`} shown={skeleton} />;
    if (!rows.length)
        return (
            <Placeholder tone="muted">
                No {noun} match {filter ? `“${filter}”` : 'this filter'} · choose All to see every
                one
            </Placeholder>
        );
    if (!LISTED.has(id))
        return (
            <ReferenceGrid>
                {rows.map(([code, name, meaning], index) => (
                    <ReferenceTile
                        key={`${code}${name}${meaning}`}
                        code={code}
                        title={name}
                        detail={meaning}
                        index={index}
                        glyph={GLYPHS.has(id)}
                        selected={[code, name, meaning].join('|') === picked}
                        onClick={() => onPick([code, name, meaning].join('|'))}
                    />
                ))}
            </ReferenceGrid>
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
