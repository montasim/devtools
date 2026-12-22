import {
    ArrowLeft01Icon,
    BookOpen01Icon,
    Cancel01Icon,
    Clock01Icon,
    GameController01Icon,
    Link01Icon,
    LaptopIcon,
    Moon02Icon,
    Plug01Icon,
    Search01Icon,
    Settings02Icon,
    Share08Icon,
    LayoutLeftIcon,
    SparklesIcon,
    StarIcon,
    Sun03Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { GROUP_HUES } from '@/components/app-pages/home-data';
import { ART_HUES } from '@/lib/tool-art';
import { useLocation, useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import {
    Logo,
    SearchTrigger,
    Sidebar,
    SidebarBody,
    SidebarDivider,
    SidebarFooter,
    SidebarSearchRow,
    SidebarGroupHeading,
    SidebarHeader,
    SidebarItem,
    SidebarLabel,
    SidebarScroll,
    SidebarSection,
} from '@/components/ui/sidebar';
import { SupportMenu } from '@/components/shell/support-menu';
import { BarSpacer } from '@/components/ui/workspace';
import type { Theme } from '@/hooks/use-theme';
import { useFavourites } from '@/hooks/use-favourites';
import {
    AI_COLLECTION,
    AI_ID,
    byName,
    browseSections,
    GROUPS,
    type CatalogGroup,
    TOOL_TOTAL,
    findTool,
    groupIcon,
    isAiTool,
    relatedTools,
    toolCount,
} from '@/lib/catalog';
import { toolLook } from '@/lib/tool-look';
import { useSetting } from '@/stores/settings';
import { useShellStore } from '@/stores/shell';

const PAGES = [
    { label: 'AI workspace', icon: SparklesIcon, hue: GROUP_HUES.ai },
    { label: 'Library', icon: BookOpen01Icon, hue: ART_HUES.amber },
    { label: 'Share', icon: Share08Icon, hue: ART_HUES.sky },
    { label: 'URL shortener', icon: Link01Icon, hue: ART_HUES.cyan },
    { label: 'MCP', icon: Plug01Icon, hue: ART_HUES.indigo },
    { label: 'Games', icon: GameController01Icon, hue: ART_HUES.olive },
];

const THEME_ICONS = { light: Sun03Icon, dark: Moon02Icon, system: LaptopIcon };

const TOOLS_SHOWN = 6;
const MEDIA_SIDEBAR_IDS = ['audio-inspector', 'audio-trimmer', 'video-frame-extractor'] as const;

type AppSidebarProps = {
    searchKeys: string;
    mode: 'open' | 'rail' | 'drawer';
    groupId?: string;
    toolId?: string;
    page?: string;
    level: 'home' | 'group';
    theme: Theme;
    onLevel: (level: 'home' | 'group', groupId?: string) => void;
    onTool: (toolId: string, groupId: string) => void;
    onSearch: () => void;
    onToggle?: () => void;
    onClose?: () => void;
    onTheme: () => void;
    onPage: (label: string) => void;
    favouritesOpen: boolean;
    onFavourites: (open: boolean) => void;
    onKeepRail?: () => void;
};

export function AppSidebar({
    searchKeys,
    mode,
    groupId,
    toolId,
    page,
    level,
    theme,
    onLevel,
    onTool,
    onSearch,
    onToggle,
    onClose,
    onTheme,
    onPage,
    favouritesOpen: showFavourites,
    onFavourites,
    onKeepRail,
}: AppSidebarProps) {
    const rail = mode === 'rail';
    const navigate = useNavigate();
    const { pathname } = useLocation();
    const browseId = useParams({ strict: false }).groupId;
    const onFavouritesPage =
        browseId === 'favourites' ||
        pathname === '/favorites' ||
        pathname === '/favourite' ||
        pathname === '/favourites';
    const [expanded, setExpanded] = useState<string[]>([]);
    const favourites = useFavourites()
        .ids.flatMap((id) => findTool(id) ?? [])
        .sort((a, b) => byName(a.tool.name, b.tool.name));
    const recentShown = parseInt(
        useSetting<string>('General: Recent tools in the sidebar', '5 tools'),
        10,
    );
    const recent = useShellStore((state) => state.recentTools)
        .slice(0, recentShown)
        .flatMap((id) => findTool(id) ?? []);
    const showRecent = useShellStore((state) => state.recentOpen);
    const setRecentOpen = useShellStore((state) => state.setRecentOpen);
    const showAi = useShellStore((state) => state.aiOpen);
    const setAiOpen = useShellStore((state) => state.setAiOpen);
    const onAiPage = browseId === AI_ID || pathname === '/on-device-ai';
    const aiTools = AI_COLLECTION.sections.flatMap((section) =>
        section.tools.flatMap((tool) => findTool(tool.id) ?? []),
    );
    const activePage = page;
    const group = GROUPS.find((item) => item.id === groupId);
    const sections = group ? browseSections(group, browseId) : [];
    const count = (item: CatalogGroup) =>
        item.id === 'social' && browseId === item.id
            ? toolCount({ ...item, sections: browseSections(item, browseId) })
            : item.id === 'business' || item.id === 'design' || item.id === 'media'
              ? toolCount(item) + relatedTools(item.id).length
              : toolCount(item);
    const showGroup = !rail && level === 'group' && group;
    return (
        <Sidebar label="Main" mode={mode}>
            <SidebarHeader mode={mode}>
                <Logo showName={!rail} onClick={onClose} />
                {rail ? null : <BarSpacer />}
                {mode === 'drawer' ? (
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Close the menu"
                        onClick={onClose}
                    >
                        <HugeiconsIcon icon={Cancel01Icon} />
                    </Button>
                ) : (
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={rail ? 'Expand the sidebar' : 'Collapse the sidebar'}
                        tooltipSide={rail ? 'right' : 'bottom'}
                        onClick={onToggle}
                    >
                        <HugeiconsIcon icon={LayoutLeftIcon} />
                    </Button>
                )}
            </SidebarHeader>
            {rail ? null : (
                <SidebarSearchRow>
                    <SearchTrigger
                        placement="sidebar"
                        label="Search everything"
                        shortcut={searchKeys}
                        onClick={onSearch}
                    />
                </SidebarSearchRow>
            )}
            <SidebarBody scroll={!showGroup}>
                {rail ? (
                    <SidebarItem icon={Search01Icon} label="Search" compact onClick={onSearch} />
                ) : null}
                {showGroup ? (
                    <>
                        <SidebarItem
                            icon={ArrowLeft01Icon}
                            label="All tools"
                            tone="muted"
                            onClick={() => onLevel('home')}
                        />
                        <SidebarGroupHeading
                            icon={groupIcon(group.id)}
                            hue={GROUP_HUES[group.id]}
                            label={group.label}
                            count={count(group)}
                        />
                        <SidebarScroll label={`${group.label} tools`}>
                            {group.id === 'media' ? (
                                <>
                                    {MEDIA_SIDEBAR_IDS.map((id) => {
                                        const hit = findTool(id);
                                        if (!hit) return null;
                                        return (
                                            <SidebarItem
                                                key={id}
                                                toolId={hit.tool.id}
                                                {...toolLook(
                                                    hit.tool,
                                                    hit.group.id,
                                                    hit.section.name,
                                                )}
                                                ai={isAiTool(hit.tool.id)}
                                                label={hit.tool.name}
                                                indent
                                                state={
                                                    hit.tool.id === toolId ? 'current' : 'default'
                                                }
                                                onClick={() => onTool(hit.tool.id, hit.group.id)}
                                            />
                                        );
                                    })}
                                    <SidebarItem
                                        indent
                                        tone="muted"
                                        label={`All ${count(group)}`}
                                        onClick={() => {
                                            onLevel('group', group.id);
                                            void navigate({
                                                to: '/browse/$groupId',
                                                params: { groupId: group.id },
                                            });
                                        }}
                                    />
                                </>
                            ) : (
                                sections.map((section) => {
                                    const key = `${group.id}:${section.pageType}`;
                                    const open = expanded.includes(key);
                                    const current = section.tools.find(
                                        (tool) => tool.id === toolId,
                                    );
                                    const first = section.tools.slice(0, TOOLS_SHOWN);
                                    const shown = open
                                        ? section.tools
                                        : current && !first.includes(current)
                                          ? [...first.slice(0, TOOLS_SHOWN - 1), current]
                                          : first;
                                    const more = section.tools.length - shown.length;
                                    return (
                                        <SidebarSection key={section.pageType}>
                                            <SidebarLabel>
                                                {section.name} · {section.tools.length}
                                            </SidebarLabel>
                                            {shown.map((tool) => {
                                                const hit = findTool(tool.id);
                                                const toolGroupId = hit?.group.id ?? group.id;
                                                const toolSection =
                                                    hit?.section.name ?? section.name;
                                                return (
                                                    <SidebarItem
                                                        key={tool.id}
                                                        toolId={tool.id}
                                                        {...toolLook(
                                                            tool,
                                                            toolGroupId,
                                                            toolSection,
                                                        )}
                                                        ai={isAiTool(tool.id)}
                                                        label={tool.name}
                                                        indent
                                                        state={
                                                            tool.id === toolId
                                                                ? 'current'
                                                                : 'default'
                                                        }
                                                        onClick={() => onTool(tool.id, toolGroupId)}
                                                    />
                                                );
                                            })}
                                            {more > 0 || open ? (
                                                <SidebarItem
                                                    indent
                                                    tone="muted"
                                                    label={open ? 'Show fewer' : `${more} more`}
                                                    onClick={() =>
                                                        setExpanded(
                                                            open
                                                                ? expanded.filter(
                                                                      (item) => item !== key,
                                                                  )
                                                                : [...expanded, key],
                                                        )
                                                    }
                                                />
                                            ) : null}
                                        </SidebarSection>
                                    );
                                })
                            )}
                        </SidebarScroll>
                    </>
                ) : (
                    <>
                        {PAGES.map((page) => (
                            <SidebarItem
                                key={page.label}
                                icon={page.icon}
                                hue={page.hue}
                                label={page.label}
                                compact={rail}
                                state={page.label === activePage ? 'current' : 'default'}
                                onClick={() => onPage(page.label)}
                            />
                        ))}
                        {rail ? (
                            <SidebarDivider />
                        ) : (
                            <SidebarLabel count={TOOL_TOTAL}>Tools</SidebarLabel>
                        )}
                        {!rail ? (
                            <SidebarItem
                                icon={Clock01Icon}
                                hue={ART_HUES.slate}
                                label="Recent"
                                count={recent.length}
                                chevron
                                open={showRecent}
                                state={showRecent ? 'inside' : 'default'}
                                onClick={() => {
                                    setRecentOpen(!showRecent);
                                    void navigate({ to: '/recent' });
                                }}
                            />
                        ) : null}
                        {showRecent && !rail
                            ? recent.map((hit) => (
                                  <SidebarItem
                                      key={hit.tool.id}
                                      toolId={hit.tool.id}
                                      {...toolLook(hit.tool, hit.group.id, hit.section.name)}
                                      ai={isAiTool(hit.tool.id)}
                                      label={hit.tool.name}
                                      indent
                                      state={hit.tool.id === toolId ? 'current' : 'default'}
                                      onClick={() => onTool(hit.tool.id, hit.group.id)}
                                  />
                              ))
                            : null}
                        <SidebarItem
                            icon={StarIcon}
                            hue={ART_HUES.orange}
                            label="Favorites"
                            count={favourites.length}
                            chevron
                            open={showFavourites}
                            compact={rail}
                            state={
                                (showFavourites && !rail) || (rail && onFavouritesPage)
                                    ? 'inside'
                                    : 'default'
                            }
                            onClick={() => {
                                if (rail) {
                                    onKeepRail?.();
                                    void navigate({ to: '/favorites' });
                                } else {
                                    onFavourites(!showFavourites);
                                    void navigate({ to: '/favorites' });
                                }
                            }}
                        />
                        {showFavourites && !rail ? (
                            favourites.length === 0 ? (
                                <SidebarItem
                                    indent
                                    tone="muted"
                                    label="Star a tool to add it here"
                                />
                            ) : (
                                favourites.map((hit) => (
                                    <SidebarItem
                                        key={hit.tool.id}
                                        toolId={hit.tool.id}
                                        {...toolLook(hit.tool, hit.group.id, hit.section.name)}
                                        ai={isAiTool(hit.tool.id)}
                                        label={hit.tool.name}
                                        indent
                                        state={hit.tool.id === toolId ? 'current' : 'default'}
                                        onClick={() => onTool(hit.tool.id, hit.group.id)}
                                    />
                                ))
                            )
                        ) : null}
                        <SidebarItem
                            icon={groupIcon(AI_ID)}
                            hue={GROUP_HUES[AI_ID]}
                            label={AI_COLLECTION.label}
                            count={aiTools.length}
                            chevron
                            open={showAi}
                            compact={rail}
                            state={(showAi && !rail) || (rail && onAiPage) ? 'inside' : 'default'}
                            onClick={() => {
                                if (rail) {
                                    onKeepRail?.();
                                    void navigate({ to: '/on-device-ai' });
                                } else {
                                    setAiOpen(!showAi);
                                    void navigate({ to: '/on-device-ai' });
                                }
                            }}
                        />
                        {showAi && !rail
                            ? aiTools.map((hit) => (
                                  <SidebarItem
                                      key={hit.tool.id}
                                      toolId={hit.tool.id}
                                      {...toolLook(hit.tool, hit.group.id, hit.section.name)}
                                      label={hit.tool.name}
                                      indent
                                      state={hit.tool.id === toolId ? 'current' : 'default'}
                                      onClick={() => onTool(hit.tool.id, hit.group.id)}
                                  />
                              ))
                            : null}
                        {GROUPS.map((item) => (
                            <SidebarItem
                                key={item.id}
                                icon={groupIcon(item.id)}
                                hue={GROUP_HUES[item.id]}
                                label={item.label}
                                count={count(item)}
                                chevron
                                compact={rail}
                                state={
                                    activePage === undefined && item.id === groupId
                                        ? 'inside'
                                        : 'default'
                                }
                                onClick={() => {
                                    if (rail) {
                                        onKeepRail?.();
                                        void navigate({
                                            to: '/browse/$groupId',
                                            params: { groupId: item.id },
                                        });
                                    } else {
                                        onLevel('group', item.id);
                                        void navigate({
                                            to: '/browse/$groupId',
                                            params: { groupId: item.id },
                                        });
                                    }
                                }}
                            />
                        ))}
                    </>
                )}
            </SidebarBody>
            <SidebarFooter mode={mode}>
                <SupportMenu rail={rail} />
                {rail ? null : <BarSpacer />}
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Theme: ${theme}. Switch to the next one`}
                    onClick={onTheme}
                >
                    <HugeiconsIcon icon={THEME_ICONS[theme]} />
                </Button>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Settings"
                    onClick={() => onPage('Settings')}
                >
                    <HugeiconsIcon icon={Settings02Icon} />
                </Button>
            </SidebarFooter>
        </Sidebar>
    );
}
