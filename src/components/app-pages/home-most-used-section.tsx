import { useEffect, useState } from 'react';

import { HomeToolGlyph } from '@/components/app-pages/home-tool-glyph';
import { RankList, RankRow } from '@/components/ui/home-sections';
import { HomeSection, HomeSectionTitle } from '@/components/ui/launcher';
import { findTool } from '@/lib/catalog';
import { mostUsed } from '@/server/visits.functions';
import { t } from '@/lib/language';

const FEWEST = 10;

export function HomeMostUsedSection({
    phone,
    onTool,
}: {
    phone: boolean;
    onTool: (toolId: string) => void;
}) {
    const [ids, setIds] = useState<string[]>([]);
    useEffect(() => {
        mostUsed().then(setIds, () => undefined);
    }, []);
    const hits = ids.map((id) => findTool(id)).filter((hit) => hit !== undefined);
    if (hits.length < FEWEST) return null;
    return (
        <>
            <HomeSection
                title={<HomeSectionTitle>{t('Most used')}</HomeSectionTitle>}
                aside="Last 30 days, from anonymous counts"
            />
            <RankList columns={phone ? 'one' : 'two'}>
                {hits.slice(0, phone ? FEWEST : hits.length - (hits.length % 2)).map((hit, at) => (
                    <RankRow
                        key={hit.tool.id}
                        rank={at + 1}
                        glyph={<HomeToolGlyph hit={hit} size={32} />}
                        title={hit.tool.name}
                        detail={hit.group.label}
                        onClick={() => onTool(hit.tool.id)}
                    />
                ))}
            </RankList>
        </>
    );
}
