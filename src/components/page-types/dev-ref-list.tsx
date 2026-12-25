import { Search01Icon } from '@hugeicons/core-free-icons';

import { ReferenceGrid, ReferenceList, ReferenceRow, ReferenceTile } from '@/components/ui/code';
import { NoMatch } from '@/components/ui/launcher';
import { ReferenceGridSkeleton } from '@/components/ui/reference-skeleton';
import { ResultEmpty } from '@/components/ui/result-empty';
import type { ShownRefs } from '@/hooks/use-ref-list';
import { refKey, type RefPage } from '@/lib/dev-ref';
import { t } from '@/lib/language';

export function DevRefList({
    refs: { entries, filter, loading, skeleton, first },
    page: { noun, glyphs },
    keyboard,
    picked,
    onPick,
}: {
    refs: ShownRefs;
    page: RefPage;
    keyboard: boolean;
    picked?: string;
    onPick: (key: string) => void;
}) {
    if (loading)
        return (
            <ReferenceGridSkeleton
                label={t('Loading {{a}}', { a: noun.many })}
                shown={skeleton}
                tiles={first?.tiles}
                glyph={glyphs}
            />
        );
    if (!entries.length)
        return keyboard ? (
            <ResultEmpty
                title="Press any key"
                hint="Each press and release is listed here. Nothing is saved or sent."
            />
        ) : (
            <NoMatch
                icon={Search01Icon}
                title={t('No {{a}} match {{b}}', {
                    a: noun.many,
                    b: filter ? `“${filter}”` : 'this filter',
                })}
                detail="Try a shorter word, or choose All."
            />
        );
    const Group = keyboard ? ReferenceList : ReferenceGrid;
    return (
        <Group>
            {entries.map((entry, index) => {
                const key = refKey(entry);
                const shared = {
                    code: entry.value,
                    title: entry.name,
                    detail: entry.detail,
                    selected: key === picked,
                    onClick: () => onPick(key),
                };
                return keyboard ? (
                    <ReferenceRow key={key} {...shared} />
                ) : (
                    <ReferenceTile key={key} {...shared} index={index} glyph={glyphs} />
                );
            })}
        </Group>
    );
}
