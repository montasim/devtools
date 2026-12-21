import { ArrowRight02Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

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
import { ToolArt } from '@/components/ui/tool-art';
import {
    browseSections,
    findTool,
    GROUPS,
    groupIcon,
    isAiTool,
    toolCount,
    toolDescription,
    type CatalogGroup,
    type CatalogTool,
    type ToolHit,
} from '@/lib/catalog';
import { toolArt } from '@/lib/tool-art';

const FEATURED_IDS = ['social-image-maker', 'social-character-counter', 'caption-formatter'];
const POPULAR_IDS = ['qr-code-generator', 'url-cleaner'];
const OTHER_GROUP_IDS = [
    'images',
    'pdf',
    'data',
    'developer',
    'text',
    'design',
    'files',
    'utilities',
    'business',
    'security',
    'media',
] as const;
const RECOMMENDED_IDS = [
    'social-image-maker',
    'social-image-resizer',
    'instagram-post',
    'instagram-story',
    'x-post',
    'x-header',
    'linkedin-post',
    'linkedin-banner',
    'youtube-thumbnail',
    'youtube-banner',
    'open-graph-image',
    'profile-picture-maker',
    'social-character-counter',
    'caption-formatter',
    'line-break-formatter',
    'hashtag-formatter',
    'thread-splitter',
    'meme-generator',
    'add-caption-to-image',
    'url-cleaner',
    'utm-link-builder',
    'code-to-image',
    'extract-hashtags',
    'extract-mentions',
    'fancy-text-generator',
    'bold-text-generator',
    'italic-text-generator',
    'cursive-text-generator',
    'strikethrough-text',
    'upside-down-text',
    'small-caps-text',
    'bubble-text',
    'qr-code-generator',
] as const;
type Category = 'all' | 'image' | 'text';

const isHit = (hit: ToolHit | undefined): hit is ToolHit => hit !== undefined;

function hitsFor(ids: readonly string[]) {
    return ids.map((id) => findTool(id)).filter(isHit);
}

function uniqueHits(hits: ToolHit[]) {
    return [...new Map(hits.map((hit) => [hit.tool.id, hit])).values()];
}

function sortRecommended(hits: ToolHit[]) {
    const recommended = new Map<string, number>(RECOMMENDED_IDS.map((id, index) => [id, index]));
    return [...hits].sort(
        (a, b) =>
            (recommended.get(a.tool.id) ?? RECOMMENDED_IDS.length) -
            (recommended.get(b.tool.id) ?? RECOMMENDED_IDS.length),
    );
}

function SocialBrowse() {
    const navigate = useNavigate();
    const [query, setQuery] = useState('');
    const [category, setCategory] = useState<Category>('all');
    const group = GROUPS.find((item) => item.id === 'social') as CatalogGroup;
    const sections = browseSections(group, 'social');
    const allHits = uniqueHits(
        sections.flatMap((section) => section.tools.map((tool) => findTool(tool.id)).filter(isHit)),
    );
    const designerIds = new Set<string>(
        group.sections.find((section) => section.name === 'Designer')?.tools.map((tool) => tool.id),
    );
    const transformIds = new Set<string>(
        group.sections
            .find((section) => section.name === 'Transform')
            ?.tools.map((tool) => tool.id),
    );
    const words = query.toLowerCase().trim();
    const categoryMatch = (tool: CatalogTool) =>
        category === 'all' ||
        (category === 'image' && designerIds.has(tool.id)) ||
        (category === 'text' && transformIds.has(tool.id));
    const matches = (hit: ToolHit) =>
        categoryMatch(hit.tool) &&
        (words.length === 0 ||
            hit.tool.name.toLowerCase().includes(words) ||
            toolDescription(hit.tool.id).toLowerCase().includes(words));
    const filtered = sortRecommended(allHits.filter(matches));
    const featured = hitsFor(FEATURED_IDS);
    const popular = hitsFor(POPULAR_IDS);
    const landing = words.length === 0 && category === 'all';
    const open = (id: string) => void navigate({ to: '/tools/$toolId', params: { toolId: id } });
    const otherCategories = OTHER_GROUP_IDS.map((id) => GROUPS.find((item) => item.id === id))
        .filter(isCatalogGroup)
        .map((item) => ({
            label: item.label,
            icon: groupIcon(item.id),
            hue: GROUP_HUES[item.id] ?? '#21804f',
            count: toolCount(item),
            onClick: () => void navigate({ to: '/browse/$groupId', params: { groupId: item.id } }),
        }));
    const card = (hit: ToolHit, index: number) => (
        <ToolCard
            key={`${hit.tool.id}-${index}`}
            art={<ToolArt recipe={toolArt(hit.tool, hit.group.id, hit.section.name)} />}
            title={hit.tool.name}
            detail={toolDescription(hit.tool.id)}
            ai={isAiTool(hit.tool.id)}
            onClick={() => open(hit.tool.id)}
        />
    );
    const highlight = (hit: ToolHit, index: number) => (
        <StarterCard
            key={`${hit.tool.id}-${index}`}
            art={<ToolArt recipe={toolArt(hit.tool, hit.group.id, hit.section.name)} />}
            title={hit.tool.name}
            detail={toolDescription(hit.tool.id)}
            action="Open"
            icon={ArrowRight02Icon}
            onClick={() => open(hit.tool.id)}
        />
    );

    return (
        <AppShell toolName="Social" groupId="social" page="">
            <LauncherBody>
                <GroupHeader
                    glyph={
                        <GroupGlyph icon={groupIcon('social')} hue={GROUP_HUES.social} size={36} />
                    }
                    title="Social media tools"
                    detail="Post images, captions, hashtags and character limits for every platform · 33 tools"
                >
                    <FilterBox>
                        <Input
                            icon={Search01Icon}
                            placeholder="Filter social tools"
                            aria-label="Filter social tools"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                        />
                    </FilterBox>
                </GroupHeader>
                <ControlBar>
                    <FilterChip on={category === 'all'} onClick={() => setCategory('all')}>
                        All · 33
                    </FilterChip>
                    <FilterChip on={category === 'image'} onClick={() => setCategory('image')}>
                        Works with Image · 14
                    </FilterChip>
                    <FilterChip on={category === 'text'} onClick={() => setCategory('text')}>
                        Works with Text · 7
                    </FilterChip>
                </ControlBar>
                {filtered.length === 0 ? (
                    <NoMatch
                        icon={Search01Icon}
                        title={`No Social tools match “${query}”`}
                        detail="Try a shorter word, or switch the filter to All."
                        children={<Button onClick={() => setQuery('')}>Clear filter</Button>}
                    />
                ) : (
                    <ToolList scroll>
                        {landing ? (
                            <>
                                <ToolSection
                                    title="Featured"
                                    detail="Start with the tools people use most for social posts."
                                    columns="three"
                                >
                                    {featured.map(highlight)}
                                </ToolSection>
                                <ToolSection
                                    title="Popular"
                                    detail="Quick extras for links and sharing."
                                    columns="two"
                                >
                                    {popular.map(highlight)}
                                </ToolSection>
                            </>
                        ) : null}
                        <ToolSection
                            title="All Social tools"
                            detail={`${filtered.length} tools · choose a tool to open its workspace`}
                        >
                            {filtered.map(card)}
                        </ToolSection>
                        {landing ? <CategoryLinks items={otherCategories} /> : null}
                    </ToolList>
                )}
            </LauncherBody>
        </AppShell>
    );
}

function isCatalogGroup(group: CatalogGroup | undefined): group is CatalogGroup {
    return group !== undefined;
}

export { SocialBrowse };
