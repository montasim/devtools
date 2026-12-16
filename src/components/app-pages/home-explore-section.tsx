import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';

import {
    EXPLORE_GROUPS,
    GROUP_HUES,
    catalogGroup,
    wideGroups,
} from '@/components/app-pages/home-data';
import {
    ArtRow,
    Bento,
    GroupCard,
    GroupGlyph,
    HomeSection,
    HomeSectionTitle,
} from '@/components/ui/launcher';
import { ToolArt } from '@/components/ui/tool-art';
import { GROUPS, TOOL_TOTAL, groupIcon } from '@/lib/catalog';
import { groupArt, toolArt } from '@/lib/tool-art';

export function HomeExploreSection({ phone, large }: { phone: boolean; large: boolean }) {
    const navigate = useNavigate();
    const browse = (groupId: string) =>
        void navigate({ to: '/browse/$groupId', params: { groupId } });
    return (
        <>
            <HomeSection
                title={<HomeSectionTitle>Explore</HomeSectionTitle>}
                aside={
                    phone
                        ? `All ${GROUPS.length} groups`
                        : `${TOOL_TOTAL} tools in ${GROUPS.length} groups`
                }
                icon={ArrowRight01Icon}
                onAside={() => browse('images')}
            />
            <Bento columns={phone ? 'two' : large ? 'five' : 'four'}>
                {EXPLORE_GROUPS.map((id) => {
                    const group = catalogGroup(id);
                    const hue = GROUP_HUES[id];
                    const wide = wideGroups(large).includes(id);
                    return (
                        <GroupCard
                            key={id}
                            wide={wide}
                            art={
                                wide && !phone ? (
                                    <ArtRow>
                                        {group.lead.slice(0, 2).map((hit) => (
                                            <ToolArt
                                                key={hit.tool.id}
                                                span="fill"
                                                recipe={toolArt(hit.tool, id, hit.section.name)}
                                            />
                                        ))}
                                    </ArtRow>
                                ) : (
                                    <ToolArt
                                        size={phone && !wide ? 'compact' : 'default'}
                                        recipe={groupArt(id, hue)}
                                    />
                                )
                            }
                            glyph={
                                phone && !wide ? null : (
                                    <GroupGlyph icon={groupIcon(id)} hue={hue} size={24} />
                                )
                            }
                            title={group.label}
                            count={String(group.count)}
                            examples={group.lead
                                .slice(0, wide ? 3 : 2)
                                .map((hit) => hit.tool.name)
                                .join(' · ')}
                            onClick={() => browse(id)}
                        />
                    );
                })}
            </Bento>
        </>
    );
}
