import { ArrowRight02Icon, PlusSignIcon, SparklesIcon, StarIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useOpenSearch } from '@/hooks/use-open-search';

import { useNavigate } from '@tanstack/react-router';

import { GROUP_HUES, TOOLKIT } from '@/components/app-pages/home-data';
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
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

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
    const phone = size === 'phone';
    const desktop = size === 'desktop';
    return (
        <HomeSplit columns={desktop ? 'two' : 'one'}>
            <HomeStack>
                <HomeSection
                    title={<HomeSectionTitle>Your toolkit</HomeSectionTitle>}
                    aside={first ? '' : 'Edit'}
                />
                <HomeDock>
                    {first ? (
                        <>
                            {SLOTS.slice(0, phone ? 4 : 6).map((slot) => (
                                <DockSlot key={slot} icon={StarIcon} />
                            ))}
                            <DockHint>Star a tool to pin it here</DockHint>
                        </>
                    ) : (
                        <>
                            {TOOLKIT.slice(0, phone ? 4 : large ? 9 : 7).map((item) => (
                                <DockItem
                                    key={item.label}
                                    label={item.label}
                                    onClick={() =>
                                        void navigate({
                                            to: '/tools/$toolId',
                                            params: { toolId: item.tool },
                                        })
                                    }
                                    glyph={
                                        <GroupGlyph
                                            icon={item.icon}
                                            hue={item.hue}
                                            size={phone ? 44 : 48}
                                        />
                                    }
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
                    <HomeSection title={<HomeSectionTitle>Ask instead</HomeSectionTitle>} />
                    <AskCard
                        glyph={<GroupGlyph icon={SparklesIcon} hue={GROUP_HUES.ai} size={36} />}
                        title="Not sure which tool?"
                        detail="Say it in your words. The AI picks the tools and shows each step."
                        action={
                            <Button onClick={() => void navigate({ to: '/ai' })}>
                                Ask AI
                                <HugeiconsIcon icon={ArrowRight02Icon} />
                            </Button>
                        }
                    />
                </HomeStack>
            ) : null}
        </HomeSplit>
    );
}
