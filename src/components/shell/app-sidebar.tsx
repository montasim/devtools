import {
    BookOpen01Icon,
    Bookmark02Icon,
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
import { ArrowLeft01Icon } from '@/lib/arrow-icons';
import { ART_HUES } from '@/lib/tool-art';
import { useLocation, useNavigate, useParams } from '@tanstack/react-router';
import { useState } from 'react';

import { SearchField } from '@/components/shell/search-field';
import { Button } from '@/components/ui/button';
import {
    Logo,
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
import { LanguageMenu } from '@/components/shell/language-menu';
import { SupportMenu } from '@/components/shell/support-menu';
import { Expand } from '@/components/ui/expand';
import { BarSpacer } from '@/components/ui/workspace';
import type { Theme } from '@/hooks/use-theme';
import { useFavourites } from '@/hooks/use-favourites';
import {
    AI_COLLECTION,
    AI_ID,
    byName,
    browseCount,
    browseSections,
    GROUPS,
    TOOL_TOTAL,
    findTool,
    groupIcon,
    isAiTool,
} from '@/lib/catalog';
import { toolLook } from '@/lib/tool-look';
import { useSetting } from '@/stores/settings';
import { useShellStore } from '@/stores/shell';
import { t } from '@/lib/language';

const PAGES = [
    { label: 'AI workspace', icon: SparklesIcon, hue: GROUP_HUES.ai },
    { label: 'Library', icon: BookOpen01Icon, hue: ART_HUES.amber },
    { label: 'Share', icon: Share08Icon, hue: ART_HUES.sky },
    { label: 'URL shortener', icon: Link01Icon, hue: ART_HUES.cyan },
    { label: 'MCP', icon: Plug01Icon, hue: ART_HUES.indigo },
    { label: 'Games', icon: GameController01Icon, hue: ART_HUES.olive },
    { label: 'Reference', icon: Bookmark02Icon, hue: ART_HUES.pink },
];

const THEME_ICONS = { light: Sun03Icon, dark: Moon02Icon, system: LaptopIcon };

const TOOLS_SHOWN = 6;

type AppSidebarProps = {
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
    animate?: boolean;
    onTheme: () => void;
    onPage: (label: string) => void;
    favouritesOpen: boolean;
    onFavourites: (open: boolean) => void;
    onKeepRail?: () => void;
};

export function AppSidebar({
    mode,
    animate,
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
    const sections = group ? browseSections(group) : [];
    const showGroup = !rail && level === 'group' && group;
    return (
        <Sidebar label="Main" mode={mode} animate={animate}>
            <SidebarHeader mode={mode}>
                <Logo showName={!rail} onClick={onClose} />
                {rail ? null : <BarSpacer />}
                {mode === 'drawer' ? (
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t('Close the menu')}
                        onClick={onClose}
                    >
                        <HugeiconsIcon icon={Cancel01Icon} />
                    </Button>
                ) : (
                    <Button
                        variant="ghost"
                        size="icon"
                        aria-label={rail ? t('Expand the sidebar') : t('Collapse the sidebar')}
                        tooltipSide={rail ? 'right' : 'bottom'}
                        onClick={onToggle}
                    >
                        <HugeiconsIcon icon={LayoutLeftIcon} />
                    </Button>
                )}
            </SidebarHeader>
            {rail ? null : (
                <SidebarSearchRow>
                    <SearchField
                        placement="sidebar"
                        label="Search everything"
                        placeholder={t('Search')}
                        onTool={onTool}
                        onPage={onPage}
                    />
                </SidebarSearchRow>
            )}
            <SidebarBody
                key={showGroup ? group.id : 'home'}
                memory={`${mode}:level`}
                level={showGroup ? group.id : 'home'}
                scroll={!showGroup}
                slide={showGroup ? 'next' : 'prev'}
            >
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
                            count={browseCount(group)}
                        />
                        <SidebarScroll label={t('{{a}} tools', { a: group.label })}>
                            {sections.map((section) => {
                                const key = `${group.id}:${section.pageType}`;
                                const open = expanded.includes(key);
                                const current = section.tools.find((tool) => tool.id === toolId);
                                const first = section.tools.slice(0, TOOLS_SHOWN);
                                const rest = section.tools.slice(TOOLS_SHOWN);
                                const shown =
                                    !open && current && rest.includes(current)
                                        ? [...first.slice(0, TOOLS_SHOWN - 1), current]
                                        : first;
                                const more = rest.length;
                                const row = (tool: (typeof first)[number]) => {
                                    const hit = findTool(tool.id);
                                    const toolGroupId = hit?.group.id ?? group.id;
                                    const toolSection = hit?.section.name ?? section.name;
                                    return (
                                        <SidebarItem
                                            key={tool.id}
                                            toolId={tool.id}
                                            {...toolLook(tool, toolGroupId, toolSection)}
                                            ai={isAiTool(tool.id)}
                                            label={tool.name}
                                            indent
                                            state={tool.id === toolId ? 'current' : 'default'}
                                            onClick={() => onTool(tool.id, toolGroupId)}
                                        />
                                    );
                                };
                                return (
                                    <SidebarSection key={section.pageType}>
                                        <SidebarLabel>
                                            {t(section.name)} · {section.tools.length}
                                        </SidebarLabel>
                                        {shown.map(row)}
                                        {more > 0 ? (
                                            <Expand list open={open}>
                                                {rest.map(row)}
                                            </Expand>
                                        ) : null}
                                        {more > 0 ? (
                                            <SidebarItem
                                                indent
                                                tone="muted"
                                                label={
                                                    open
                                                        ? 'Show fewer'
                                                        : t('{{a}} more', { a: more })
                                                }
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
                            })}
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
                            <SidebarLabel count={TOOL_TOTAL}>{t('Tools')}</SidebarLabel>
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
                        <Expand list memory={`${mode}:recent`} open={showRecent && !rail}>
                            {recent.map((hit) => (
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
                            ))}
                        </Expand>
                        {favourites.length ? (
                            <>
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
                                <Expand
                                    list
                                    memory={`${mode}:favorites`}
                                    open={showFavourites && !rail}
                                >
                                    {favourites.map((hit) => (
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
                                    ))}
                                </Expand>
                            </>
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
                        <Expand list memory={`${mode}:ai`} open={showAi && !rail}>
                            {aiTools.map((hit) => (
                                <SidebarItem
                                    key={hit.tool.id}
                                    toolId={hit.tool.id}
                                    {...toolLook(hit.tool, hit.group.id, hit.section.name)}
                                    label={hit.tool.name}
                                    indent
                                    state={hit.tool.id === toolId ? 'current' : 'default'}
                                    onClick={() => onTool(hit.tool.id, hit.group.id)}
                                />
                            ))}
                        </Expand>
                        {GROUPS.map((item) => (
                            <SidebarItem
                                key={item.id}
                                icon={groupIcon(item.id)}
                                hue={GROUP_HUES[item.id]}
                                label={item.label}
                                count={browseCount(item)}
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
                <LanguageMenu rail={rail} />
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('Theme: {{a}}. Switch to the next one', { a: theme })}
                    onClick={onTheme}
                >
                    <HugeiconsIcon icon={THEME_ICONS[theme]} />
                </Button>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('Settings')}
                    onClick={() => onPage('Settings')}
                >
                    <HugeiconsIcon icon={Settings02Icon} />
                </Button>
            </SidebarFooter>
        </Sidebar>
    );
}
