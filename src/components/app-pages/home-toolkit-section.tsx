import { PlusSignIcon, SparklesIcon, StarIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useOpenSearch } from '@/hooks/use-open-search';

import { useNavigate } from '@tanstack/react-router';

import { GROUP_HUES } from '@/components/app-pages/home-data';
import { HomeToolGlyph } from '@/components/app-pages/home-tool-glyph';
import { Button } from '@/components/ui/button';
import {
    AskCard,
    DockHint,
    DockItem,
    DockSlot,
    GroupGlyph,
    HomeDock,
    HomeSection,
    HomeSectionTitle,
    HomeSplit,
    HomeStack,
} from '@/components/ui/launcher';
import { useFavourites } from '@/hooks/use-favourites';
import { useHydrated } from '@/hooks/use-hydrated';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { ArrowRight02Icon } from '@/lib/arrow-icons';
import { findTool } from '@/lib/catalog';
import { t } from '@/lib/language';

const SLOTS = ['a', 'b', 'c', 'd', 'e', 'f'];

export function HomeToolkitSection({
    size,
    large,
    first,
}: {
    size: WorkspaceSize;
    large: boolean;
    first: boolean;
}) {
    const openSearch = useOpenSearch();
    const navigate = useNavigate();
    const hydrated = useHydrated();
    const { ids } = useFavourites();
    const starred =
        first || !hydrated ? [] : ids.map((id) => findTool(id)).filter((hit) => hit !== undefined);
    const phone = size === 'phone';
    const desktop = size === 'desktop';
    return (
        <HomeSplit columns={desktop ? 'two' : 'one'}>
            <HomeStack>
                <HomeSection
                    title={<HomeSectionTitle>{t('Your toolkit')}</HomeSectionTitle>}
                    aside={starred.length ? 'All favorites' : ''}
                    onAside={starred.length ? () => void navigate({ to: '/favorites' }) : undefined}
                />
                <HomeDock>
                    {starred.length === 0 ? (
                        <>
                            {SLOTS.slice(0, phone ? 4 : 6).map((slot) => (
                                <DockSlot key={slot} icon={StarIcon} />
                            ))}
                            <DockHint>{t('Star a tool to pin it here')}</DockHint>
                        </>
                    ) : (
                        <>
                            {starred.slice(0, phone ? 4 : large ? 9 : 7).map((hit) => (
                                <DockItem
                                    key={hit.tool.id}
                                    label={hit.tool.name}
                                    onClick={() =>
                                        void navigate({
                                            to: '/tools/$toolId',
                                            params: { toolId: hit.tool.id },
                                        })
                                    }
                                    glyph={<HomeToolGlyph hit={hit} size={phone ? 44 : 48} />}
                                />
                            ))}
                            {phone ? null : (
                                <DockItem
                                    label="Add"
                                    onClick={() => openSearch()}
                                    glyph={<DockSlot icon={PlusSignIcon} size="large" />}
                                />
                            )}
                        </>
                    )}
                </HomeDock>
            </HomeStack>
            {desktop ? (
                <HomeStack>
                    <HomeSection title={<HomeSectionTitle>{t('Ask instead')}</HomeSectionTitle>} />
                    <AskCard
                        glyph={<GroupGlyph icon={SparklesIcon} hue={GROUP_HUES.ai} size={36} />}
                        title="Not sure which tool?"
                        detail="Say it in your words. The AI picks the tools and shows each step."
                        action={
                            <Button onClick={() => void navigate({ to: '/ai' })}>
                                {t('Ask AI')}
                                <HugeiconsIcon icon={ArrowRight02Icon} />
                            </Button>
                        }
                    />
                </HomeStack>
            ) : null}
        </HomeSplit>
    );
}
