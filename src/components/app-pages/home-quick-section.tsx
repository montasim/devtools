import { QUICK_TOOLS } from '@/components/app-pages/home-data';
import { HomeToolGlyph } from '@/components/app-pages/home-tool-glyph';
import { QuickGrid, QuickTile } from '@/components/ui/home-sections';
import { HomeSection, HomeSectionTitle } from '@/components/ui/launcher';
import { t } from '@/lib/language';

export function HomeQuickSection({
    phone,
    large,
    onTool,
}: {
    phone: boolean;
    large: boolean;
    onTool: (toolId: string) => void;
}) {
    return (
        <>
            <HomeSection title={<HomeSectionTitle>{t('Quick actions')}</HomeSectionTitle>} />
            <QuickGrid columns={phone ? 'two' : large ? 'six' : 'four'}>
                {QUICK_TOOLS.map((hit) => (
                    <QuickTile
                        key={hit.tool.id}
                        glyph={<HomeToolGlyph hit={hit} size={32} />}
                        onClick={() => onTool(hit.tool.id)}
                    >
                        {t(hit.tool.name)}
                    </QuickTile>
                ))}
            </QuickGrid>
        </>
    );
}
