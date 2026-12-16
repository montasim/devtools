import { Search01Icon, StarIcon } from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import ErrorPage from '@/components/app-pages/error-page';
import { GROUP_HUES } from '@/components/app-pages/home-data';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    ChipBar,
    FilterBox,
    FilterChip,
    GroupGlyph,
    GroupHeader,
    LauncherBody,
    NoMatch,
    ToolCard,
    ToolList,
    ToolSection,
} from '@/components/ui/launcher';
import { ToolArt } from '@/components/ui/tool-art';
import { useFavourites } from '@/hooks/use-favourites';
import {
    type CatalogGroup,
    type CatalogTool,
    GROUPS,
    findTool,
    groupIcon,
    toolCount,
    toolDescription,
} from '@/lib/catalog';
import { toolArt } from '@/lib/tool-art';

const LOCAL_GROUPS = new Set(['images', 'pdf', 'media', 'files']);

export const FAVOURITES_ID = 'favourites';

export function favouritesGroup(ids: string[]): CatalogGroup {
    const hits = ids.map((id) => findTool(id)).filter((hit) => hit !== undefined);
    return {
        id: FAVOURITES_ID,
        label: 'Favourites',
        icon: '',
        sections: GROUPS.map((group) => ({
            pageType: '',
            name: group.label,
            tools: hits.filter((hit) => hit.group.id === group.id).map((hit) => hit.tool),
        })).filter((section) => section.tools.length > 0),
    };
}

console.assert(
    favouritesGroup(['__none__']).sections.length === 0,
    'unknown favourites are left out',
);

export default function BrowsePage({ state, groupId }: { state: string; groupId?: string }) {
    const navigate = useNavigate();
    const [section, setSection] = useState('');
    const [query, setQuery] = useState(state === 'empty' ? 'heic to gif' : '');
    const favourites = useFavourites();
    const starred = groupId === FAVOURITES_ID;
    const group = starred
        ? favouritesGroup(favourites.ids)
        : GROUPS.find((item) => item.id === (groupId ?? 'images'));
    if (!group) return <ErrorPage state="ready" path={`/browse/${groupId ?? ''}`} />;

    const sample = groupId === undefined;
    const hue = GROUP_HUES[group.id] ?? '#21804f';
    const icon = starred ? StarIcon : groupIcon(group.id);
    const sections = [
        ...group.sections
            .reduce(
                (map, item) => map.set(item.name, [...(map.get(item.name) ?? []), ...item.tools]),
                new Map<string, CatalogTool[]>(),
            )
            .entries(),
    ];
    const words = query.toLowerCase().trim();
    const matches = (tool: CatalogTool) =>
        tool.name.toLowerCase().includes(words) ||
        toolDescription(tool.id).toLowerCase().includes(words);
    const label = group.label.toLowerCase();

    return (
        <AppShell toolName={group.label} groupId={sample || starred ? undefined : group.id} page="">
            {(size, openSearch) => {
                const phone = size === 'phone';
                let room = sample ? (phone ? 9 : 16) : Infinity;
                const shown = sections
                    .filter(([name]) => section === '' || name === section)
                    .map(([name, tools]) => {
                        const kept = tools.filter(matches).slice(0, room);
                        room -= kept.length;
                        return [name, kept] as const;
                    })
                    .filter(([, tools]) => tools.length > 0);
                const headed = section === '' && sections.length > 1;
                return (
                    <LauncherBody>
                        <GroupHeader
                            glyph={<GroupGlyph icon={icon} hue={hue} size={36} />}
                            title={group.label}
                            detail={
                                starred
                                    ? `${toolCount(group)} tools you starred`
                                    : LOCAL_GROUPS.has(group.id)
                                      ? `${toolCount(group)} tools that work on your device; nothing is uploaded`
                                      : `${toolCount(group)} tools`
                            }
                        >
                            {phone ? null : (
                                <FilterBox>
                                    <Input
                                        icon={Search01Icon}
                                        placeholder={`Filter ${label} tools`}
                                        aria-label={`Filter ${label} tools`}
                                        value={query}
                                        onChange={(event) => setQuery(event.target.value)}
                                    />
                                </FilterBox>
                            )}
                        </GroupHeader>
                        <ChipBar>
                            {[
                                ['', toolCount(group)] as const,
                                ...sections.map(([name, tools]) => [name, tools.length] as const),
                            ]
                                .slice(0, sample && phone ? 3 : undefined)
                                .map(([name, count]) => (
                                    <FilterChip
                                        key={name}
                                        on={section === name}
                                        onClick={() => setSection(name)}
                                    >
                                        {`${name || 'All'} · ${count}`}
                                    </FilterChip>
                                ))}
                        </ChipBar>
                        {starred && favourites.ids.length === 0 ? (
                            <NoMatch
                                icon={StarIcon}
                                title="No favourites yet"
                                detail="Use Add to Favourites in a tool’s task bar, or right-click a tool, and it appears here."
                            >
                                <Button onClick={() => openSearch()}>Find a tool</Button>
                            </NoMatch>
                        ) : shown.length === 0 ? (
                            <NoMatch
                                icon={Search01Icon}
                                title={`No tools match “${query}”`}
                                detail="Try a shorter word, or search all groups for it."
                            >
                                <Button onClick={() => openSearch(query)}>Search all groups</Button>
                            </NoMatch>
                        ) : (
                            <ToolList scroll={!sample}>
                                {shown.map(([name, tools]) => (
                                    <ToolSection key={name} title={headed ? name : undefined}>
                                        {tools.map((tool, index) => (
                                            <ToolCard
                                                key={`${tool.id}-${index}`}
                                                art={
                                                    <ToolArt
                                                        recipe={
                                                            starred
                                                                ? toolArt(
                                                                      tool,
                                                                      findTool(tool.id)?.group.id ??
                                                                          group.id,
                                                                      findTool(tool.id)?.section
                                                                          .name ?? name,
                                                                  )
                                                                : toolArt(tool, group.id, name)
                                                        }
                                                    />
                                                }
                                                title={tool.name}
                                                detail={toolDescription(tool.id)}
                                                onClick={() =>
                                                    void navigate({
                                                        to: '/tools/$toolId',
                                                        params: { toolId: tool.id },
                                                    })
                                                }
                                            />
                                        ))}
                                    </ToolSection>
                                ))}
                            </ToolList>
                        )}
                    </LauncherBody>
                );
            }}
        </AppShell>
    );
}
