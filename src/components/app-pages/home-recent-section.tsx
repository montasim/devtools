import { useNavigate } from '@tanstack/react-router';

import { GROUP_HUES, STARTERS, artFor } from '@/components/app-pages/home-data';
import { dayOf, hueFor } from '@/components/app-pages/library-data';
import { LibraryPreview } from '@/components/app-pages/library-preview';
import {
    HomeSection,
    HomeSectionTitle,
    RecentCard,
    RecentRow,
    StarterCard,
} from '@/components/ui/launcher';
import { ToolArt } from '@/components/ui/tool-art';
import { useHydrated } from '@/hooks/use-hydrated';
import { useOpenLibraryItem } from '@/hooks/use-open-library-item';
import { ArrowRight01Icon, ArrowRight02Icon } from '@/lib/arrow-icons';
import { groupArt } from '@/lib/tool-art';
import { useLibraryStore } from '@/stores/library';
import { t } from '@/lib/language';

export function HomeRecentSection({
    phone,
    large,
    first,
}: {
    phone: boolean;
    large: boolean;
    first: boolean;
}) {
    const navigate = useNavigate();
    const openItem = useOpenLibraryItem();
    const hydrated = useHydrated();
    const saved = useLibraryStore((state) => state.saved);
    const kept = useLibraryStore((state) => state.recent);
    const recent =
        first || !hydrated
            ? []
            : [...kept, ...saved].sort((a, b) => (b.at ?? 0) - (a.at ?? 0)).slice(0, large ? 5 : 4);
    const open = (toolId: string) => void navigate({ to: '/tools/$toolId', params: { toolId } });
    if (recent.length === 0) {
        return (
            <>
                <HomeSection
                    title={<HomeSectionTitle>{t('Start with one of these')}</HomeSectionTitle>}
                    aside="Each opens the tool, ready for your file"
                />
                <RecentRow layout={phone ? 'two' : 'three'}>
                    {STARTERS.slice(0, phone ? 2 : 3).map((item) => (
                        <StarterCard
                            key={item.title}
                            art={
                                <ToolArt
                                    recipe={
                                        artFor(item.tool) ??
                                        groupArt(item.group, GROUP_HUES[item.group])
                                    }
                                />
                            }
                            title={item.title}
                            detail={item.detail}
                            action="Open"
                            icon={ArrowRight02Icon}
                            onClick={() => open(item.tool)}
                        />
                    ))}
                </RecentRow>
            </>
        );
    }
    return (
        <>
            <HomeSection
                title={<HomeSectionTitle>{t('Pick up where you left off')}</HomeSectionTitle>}
                aside="Library"
                icon={ArrowRight01Icon}
                onAside={() => void navigate({ to: '/library' })}
            />
            <RecentRow layout={phone ? 'scroll' : large ? 'five' : 'grid'}>
                {recent.map((item) => (
                    <RecentCard
                        key={`${item.title}-${item.at ?? item.time}`}
                        preview={<LibraryPreview item={item} />}
                        title={item.title}
                        detail={`${item.tool} · ${dayOf(item)}`}
                        hue={hueFor(item.tool)}
                        onClick={() => openItem(item.tool, item.reopen)}
                    />
                ))}
            </RecentRow>
        </>
    );
}
