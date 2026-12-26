import { Clock01Icon, Search01Icon, StarIcon } from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import ErrorPage from '@/components/app-pages/error-page';
import { GROUP_HUES } from '@/components/app-pages/home-data';
import { AppShell } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    CategoryLinks,
    ControlBar,
    FilterBox,
    FilterChip,
    GroupGlyph,
    GroupHeader,
    LauncherBody,
    NoMatch,
    StarterCard,
    ToolCard,
    ToolList,
    ToolSection,
} from '@/components/ui/launcher';
import { ResultEmpty } from '@/components/ui/result-empty';
import { ToolArt } from '@/components/ui/tool-art';
import { useFavourites } from '@/hooks/use-favourites';
import { ArrowRight02Icon } from '@/lib/arrow-icons';
import {
    browseFilters,
    browseHighlights,
    browseHits,
    browseOrder,
    browseText,
    type BrowseSort,
} from '@/lib/browse';
import {
    type CatalogGroup,
    type ToolHit,
    AI_COLLECTION,
    AI_ID,
    browseCount,
    GROUPS,
    collectionOf,
    groupIcon,
    isAiTool,
    toolDescription,
} from '@/lib/catalog';
import { EMPTY_ART, toolArt } from '@/lib/tool-art';
import { useShellStore } from '@/stores/shell';
import { foundIn, t } from '@/lib/language';

const SORTS: [BrowseSort, string][] = [
    ['recommended', 'Recommended'],
    ['popular', 'Popular'],
    ['recent', 'Recently used'],
    ['az', 'A–Z'],
];
export const FAVOURITES_ID = 'favourites';
export const RECENT_ID = 'recent';

export function favouritesGroup(ids: string[]): CatalogGroup {
    return collectionOf(FAVOURITES_ID, 'Favorites', ids);
}

export function recentGroup(ids: string[]): CatalogGroup {
    return collectionOf(RECENT_ID, 'Recent', ids);
}

console.assert(
    favouritesGroup(['__none__']).sections.length === 0,
    'unknown favourites are left out',
);

export default function BrowsePage({ state, groupId }: { state: string; groupId?: string }) {
    const navigate = useNavigate();
    const [filter, setFilter] = useState('All');
    const [sort, setSort] = useState<BrowseSort>('recommended');
    const [query, setQuery] = useState(state === 'empty' ? 'heic to gif' : '');
    const favourites = useFavourites();
    const recentTools = useShellStore((store) => store.recentTools);
    const starred = groupId === FAVOURITES_ID;
    const recent = groupId === RECENT_ID;
    const smart = groupId === AI_ID;
    const collection = starred || recent || smart;
    const group = starred
        ? favouritesGroup(favourites.ids)
        : recent
          ? recentGroup(recentTools)
          : smart
            ? AI_COLLECTION
            : GROUPS.find((item) => item.id === (groupId ?? 'images'));
    if (!group) return <ErrorPage state="ready" path={`/browse/${groupId ?? ''}`} />;

    const sample = groupId === undefined;
    const icon = starred ? StarIcon : recent ? Clock01Icon : groupIcon(group.id);
    const hits = browseHits(group);
    const filters = browseFilters(group, hits);
    const words = query.toLowerCase().trim();
    const chosen = filters.find((item) => item.label === filter) ?? filters[0];
    const kept = (chosen?.hits ?? hits).filter(({ tool }) =>
        foundIn(words, [tool.name, toolDescription(tool.id)]),
    );
    const listed = starred || recent ? kept : browseOrder(group.id, kept, sort, recentTools);
    const landing = !words && chosen === filters[0] && !sample && !starred && !recent;
    const { featured, popular } = browseHighlights(group.id, hits);
    const count = `${hits.length} ${hits.length === 1 ? 'tool' : 'tools'}`;
    const open = (id: string) => void navigate({ to: '/tools/$toolId', params: { toolId: id } });
    const renderHighlight = (hit: ToolHit) => (
        <StarterCard
            key={hit.tool.id}
            art={<ToolArt recipe={toolArt(hit.tool, hit.group.id, hit.section.name)} />}
            title={hit.tool.name}
            detail={toolDescription(hit.tool.id)}
            action="Open"
            icon={ArrowRight02Icon}
            onClick={() => open(hit.tool.id)}
        />
    );

    return (
        <AppShell
            toolName={group.label}
            groupId={sample || collection ? undefined : group.id}
            page=""
        >
            {(size, openSearch) => {
                const phone = size === 'phone';
                const shown = sample ? listed.slice(0, phone ? 9 : 16) : listed;
                return (
                    <LauncherBody>
                        <GroupHeader
                            glyph={
                                <GroupGlyph
                                    icon={icon}
                                    hue={GROUP_HUES[group.id] ?? '#21804f'}
                                    size={36}
                                />
                            }
                            title={group.label}
                            detail={
                                starred
                                    ? t('{{a}} you starred', { a: count })
                                    : recent
                                      ? t('{{a}} you opened recently', { a: count })
                                      : `${browseText(group.id)} · ${count}`
                            }
                        >
                            <FilterBox>
                                <Input
                                    icon={Search01Icon}
                                    placeholder={t('Filter tools')}
                                    aria-label={t('Filter {{a}} tools', { a: group.label })}
                                    value={query}
                                    onChange={(event) => setQuery(event.target.value)}
                                />
                            </FilterBox>
                        </GroupHeader>
                        {hits.length ? (
                            <ControlBar>
                                {filters.slice(0, sample && phone ? 3 : undefined).map((item) => (
                                    <FilterChip
                                        key={item.label}
                                        on={item === chosen}
                                        onClick={() => setFilter(item.label)}
                                    >
                                        {`${item.label} · ${item.hits.length}`}
                                    </FilterChip>
                                ))}
                            </ControlBar>
                        ) : null}
                        {starred && !hits.length ? (
                            <ResultEmpty
                                art={EMPTY_ART.favorites}
                                title="No favorites yet"
                                hint="Use Add to Favorites in a tool’s task bar and it appears here."
                                action={
                                    <Button onClick={() => openSearch()}>{t('Find a tool')}</Button>
                                }
                            />
                        ) : recent && !hits.length ? (
                            <ResultEmpty
                                art={EMPTY_ART.recent}
                                title="No recent tools yet"
                                hint="Open a tool and it will appear here for quick access."
                                action={
                                    <Button onClick={() => openSearch()}>{t('Find a tool')}</Button>
                                }
                            />
                        ) : !shown.length ? (
                            <NoMatch
                                icon={Search01Icon}
                                title={t('No tools match “{{a}}”', { a: query })}
                                detail="Try a shorter word, or search all groups for it."
                            >
                                <Button onClick={() => openSearch(query)}>
                                    {t('Search all groups')}
                                </Button>
                            </NoMatch>
                        ) : (
                            <ToolList scroll={!sample}>
                                {landing ? (
                                    <>
                                        <ToolSection
                                            title="Featured"
                                            detail="Start with the tools people use most."
                                            columns="three"
                                        >
                                            {featured.map(renderHighlight)}
                                        </ToolSection>
                                        <ToolSection
                                            title="Popular"
                                            detail="Quick ways to get started."
                                            columns="two"
                                        >
                                            {popular.map(renderHighlight)}
                                        </ToolSection>
                                    </>
                                ) : null}
                                <ToolSection
                                    title={
                                        sample
                                            ? undefined
                                            : filter === 'All'
                                              ? 'All tools'
                                              : chosen?.label
                                    }
                                    detail={sample ? undefined : 'Choose a tool to open it.'}
                                    actions={
                                        sample || starred || recent
                                            ? undefined
                                            : SORTS.map(([value, label]) => (
                                                  <FilterChip
                                                      key={value}
                                                      on={sort === value}
                                                      onClick={() => setSort(value)}
                                                  >
                                                      {label}
                                                  </FilterChip>
                                              ))
                                    }
                                >
                                    {shown.map((hit) => (
                                        <ToolCard
                                            key={hit.tool.id}
                                            art={
                                                <ToolArt
                                                    recipe={toolArt(
                                                        hit.tool,
                                                        hit.group.id,
                                                        hit.section.name,
                                                    )}
                                                />
                                            }
                                            title={hit.tool.name}
                                            detail={toolDescription(hit.tool.id)}
                                            ai={!smart && isAiTool(hit.tool.id)}
                                            onClick={() => open(hit.tool.id)}
                                        />
                                    ))}
                                </ToolSection>
                                {landing && !smart ? (
                                    <CategoryLinks
                                        items={GROUPS.filter((item) => item.id !== group.id).map(
                                            (item) => ({
                                                label: item.label,
                                                icon: groupIcon(item.id),
                                                hue: GROUP_HUES[item.id] ?? '#21804f',
                                                count: browseCount(item),
                                                onClick: () =>
                                                    void navigate({
                                                        to: '/browse/$groupId',
                                                        params: { groupId: item.id },
                                                    }),
                                            }),
                                        )}
                                    />
                                ) : null}
                            </ToolList>
                        )}
                    </LauncherBody>
                );
            }}
        </AppShell>
    );
}
