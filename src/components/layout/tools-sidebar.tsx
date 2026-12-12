import { AiBadge } from '@/features/ai/ai-badge';
import {
    AiChat02Icon,
    ArrowLeft01Icon,
    ArrowRight01Icon,
    ApiIcon,
    BookOpen01Icon,
    Link01Icon,
    LinkSquare02Icon,
    Cancel01Icon,
    Clock01Icon,
    FavouriteIcon,
    GameController03Icon,
    Menu02Icon,
    PanelLeftCloseIcon,
    PanelLeftOpenIcon,
    Plug01Icon,
    Search01Icon,
    StarIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useRouter, useRouterState } from '@tanstack/react-router';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { type MouseEvent, type ReactNode, useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuFooter,
    ContextMenuItem,
    ContextMenuLabel,
    ContextMenuSeparator,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { DialogOverlay } from '@/components/ui/dialog';
import { useCopy } from '@/hooks/use-copy';
import { Kbd } from '@/components/ui/kbd';
import { useFavoriteTools } from '@/features/catalog/favorites';
import { COLLECTION_IDS, isCollectionId, type CollectionId } from '@/features/catalog/collections';
import { COLLECTION_ENTRIES } from '@/features/catalog/collection-entries';
import {
    allWorkflowsLink,
    CATALOG_NAVIGATION_GROUPS,
    NAVIGATION_GROUPS,
    navigationGroupCount,
    type NavigationGroup,
} from '@/features/catalog/navigation-groups';
import { ToolLink } from '@/features/catalog/tool-link';
import type { CatalogTool } from '@/features/catalog/tools';
import {
    isToolId,
    taskBySlug,
    taskLink,
    TASKS,
    TOOLS,
    toolOrder,
    type ToolId,
} from '@/features/json/tasks/registry';
import { usePreference } from '@/features/utilities/preferences';
import { useSetting } from '@/features/settings/app-settings';
import { toolOf } from '@/features/json/tasks/registry';
import { useLibraryStore } from '@/stores/library-store';
import { cn } from '@/lib/utils';
import { openShortcuts } from '@/stores/ui-store';

import { Logo } from './logo';
import { ShortcutsButton } from './shortcuts-dialog';
import { SettingsButton } from './settings-button';
import { PAGE_LINKS, PROJECT_LINKS } from './site-links';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from './theme';
import { useModKey } from './use-mod-key';

/** The spec's sidebar row (`.sr`): 32px, 17px muted icon, label, count on the right. */
const ROW =
    'flex min-h-8 w-full min-w-0 shrink-0 items-center gap-[9px] rounded-lg px-2.5 text-left whitespace-nowrap text-ink outline-hidden hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-inset [&>svg]:size-[17px] [&>svg]:shrink-0 [&>svg]:text-subtle';
const ON = 'bg-brand-soft font-semibold text-brand-ink hover:bg-brand-soft [&>svg]:text-brand-ink';
const COUNT = 'ml-auto text-[11.5px] font-normal text-subtle tabular-nums';

const PRIMARY_LINKS = [
    { link: { to: '/ai-workspace' }, label: 'AI workspace', icon: AiChat02Icon },
    { link: { to: '/library' }, label: 'Library', icon: BookOpen01Icon },
    { link: taskLink(TOOLS.share.defaultTask), label: TOOLS.share.name, icon: TOOLS.share.icon },
    {
        link: taskLink(TOOLS['url-shortener'].defaultTask),
        label: TOOLS['url-shortener'].name,
        icon: TOOLS['url-shortener'].icon,
    },
    { link: { to: '/mcp' }, label: 'MCP', icon: Plug01Icon },
    { link: { to: '/games' }, label: 'Games', icon: GameController03Icon },
] as const;
const COLLECTION_BY_TOOL = new Map<string, CollectionId>([
    ['image', 'images'],
    ['pdf', 'pdf'],
    ['json', 'data'],
    ['csv', 'data'],
    ['statistics', 'data'],
    ['design', 'design'],
    ['media', 'media'],
    ['business-documents', 'business'],
    ['business-calculators', 'business'],
]);
const TOOLS_BY_ID = new Map<ToolId, CatalogTool>();
for (const group of CATALOG_NAVIGATION_GROUPS)
    for (const item of group.items) if (item.route) TOOLS_BY_ID.set(item.route.params.tool, item);

const FAVORITES_ID = 'favorites';
const RECENT_ID = 'recent';

/** Where the address is: the tool, its task slug and the group it belongs to. */
function useLocation() {
    const path = useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, '') });
    const [, section, slug, taskSlug] = path.split('/');
    const tool = section === 'tools' && slug && isToolId(slug) ? slug : undefined;
    const task = tool && (taskSlug ? taskBySlug(tool, taskSlug) : TOOLS[tool].defaultTask);
    const collection =
        section === 'browse' && isCollectionId(slug ?? '')
            ? slug
            : tool
              ? (COLLECTION_BY_TOOL.get(tool) ??
                COLLECTION_IDS.find((id) =>
                    COLLECTION_ENTRIES[id].some(([entry]) => entry === task),
                ) ??
                COLLECTION_IDS.find((id) =>
                    COLLECTION_ENTRIES[id].some(([entry]) => TASKS[entry].tool === tool),
                ))
              : undefined;
    return { path, section, tool, taskSlug, collection };
}

/**
 * The spec's sidebar content (option C): search, the main pages, then every group with its count.
 * A group opens into its own level (All tools ← group → its tools); on a tool page the sidebar
 * starts at that tool's group.
 */
function ToolsNavigation({
    collapsed = false,
    onExpand,
    onNavigate,
    onSearch,
}: {
    collapsed?: boolean;
    onExpand?: () => void;
    onNavigate?: () => void;
    onSearch: () => void;
}) {
    const { path, section, tool, taskSlug, collection } = useLocation();
    const here = collection ? 'browse-' + collection : undefined;
    // The level follows the address until the user picks another; a new address resets it
    const [picked, setPicked] = useState<{ path: string; group: string | null }>();
    const level = collapsed ? null : picked?.path === path ? picked.group : (here ?? null);
    const [favorites, setFavorites] = useFavoriteTools();
    const favoriteItems = favorites.flatMap((id) => TOOLS_BY_ID.get(id) ?? []);
    const favoritesGroup: NavigationGroup = {
        id: FAVORITES_ID,
        group: 'Favourites',
        icon: StarIcon,
        items: favoriteItems,
    };
    // Settings → Recent tools in the sidebar: the last tools used, newest first
    const [recentCount] = useSetting('recent-tools');
    const recentTasks = useLibraryStore((s) => s.recent);
    const recentItems = [...new Set(recentTasks.map((r) => toolOf(r.task).id))]
        .flatMap((id) => TOOLS_BY_ID.get(id) ?? [])
        .slice(0, Number(recentCount));
    const recentGroup: NavigationGroup = {
        id: RECENT_ID,
        group: 'Recent',
        icon: Clock01Icon,
        items: recentItems,
    };
    const group =
        level === FAVORITES_ID
            ? favoritesGroup
            : level === RECENT_ID
              ? recentGroup
              : NAVIGATION_GROUPS.find((g) => g.id === level);
    const mod = useModKey();
    const navigate = (event: MouseEvent<HTMLAnchorElement>) => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onNavigate?.();
    };
    const open = (id: string | null) => {
        onExpand?.();
        setPicked({ path, group: id });
    };
    const label = (text: ReactNode) => (
        <span className={cn('truncate', collapsed && 'sr-only')}>{text}</span>
    );

    return (
        <nav
            aria-label="Tool navigation"
            className="no-scrollbar flex min-h-0 flex-1 flex-col gap-px overflow-y-auto overscroll-contain px-2 pt-0.5 pb-2"
        >
            <button
                type="button"
                onClick={onSearch}
                title={collapsed ? 'Search everything' : undefined}
                data-action="open-search"
                data-guide="app-search"
                className={cn(
                    collapsed
                        ? cn(ROW, 'justify-center px-0')
                        : 'mb-1.5 flex h-[34px] shrink-0 items-center gap-2 rounded-lg border border-line bg-surface-2 px-2.5 text-subtle hover:border-line-strong focus-visible:outline-2 focus-visible:outline-brand [&>svg]:size-[17px]',
                )}
            >
                <HugeiconsIcon icon={Search01Icon} />
                {label('Search everything')}
                {!collapsed && (
                    <Kbd className="ml-auto border-line-strong px-[5px] py-px">
                        {mod.length > 1 ? `${mod} K` : `${mod}K`}
                    </Kbd>
                )}
            </button>
            {group ? (
                <>
                    <button
                        type="button"
                        onClick={() => open(null)}
                        className={cn(ROW, 'text-subtle')}
                    >
                        <HugeiconsIcon icon={ArrowLeft01Icon} />
                        All tools
                    </button>
                    <div className="flex shrink-0 items-center gap-[9px] px-2.5 pt-1.5 pb-0.5 text-[15px] [&>svg]:size-[19px] [&>svg]:text-brand">
                        <HugeiconsIcon icon={group.icon} />
                        <b className="truncate font-semibold">{group.group}</b>
                        <span className={COUNT}>{navigationGroupCount(group)} tools</span>
                    </div>
                    <GroupTools
                        group={group}
                        tool={tool}
                        taskSlug={taskSlug}
                        browsing={section === 'browse' && group.collection === collection}
                        favorites={favorites}
                        setFavorites={setFavorites}
                        navigate={navigate}
                    />
                </>
            ) : (
                <>
                    {PRIMARY_LINKS.map(({ link, label: text, icon }) => {
                        const on =
                            'params' in link
                                ? link.params.tool === tool
                                : path === link.to || path.startsWith(`${link.to}/`);
                        return (
                            <Link
                                key={text}
                                {...link}
                                onClick={navigate}
                                title={collapsed ? text : undefined}
                                data-guide={text === 'Library' ? 'app-library' : undefined}
                                aria-current={on ? 'page' : undefined}
                                className={cn(ROW, collapsed && 'justify-center px-0', on && ON)}
                            >
                                <HugeiconsIcon
                                    icon={icon}
                                    className={text === 'AI workspace' ? 'ai-sparkle' : undefined}
                                />
                                {label(text)}
                            </Link>
                        );
                    })}
                    {collapsed ? (
                        <span aria-hidden className="mx-2 my-1.5 h-px shrink-0 bg-line" />
                    ) : (
                        <span className="shrink-0 px-2.5 pt-2.5 pb-1 text-[11px] font-semibold tracking-[.05em] text-subtle uppercase">
                            Tools
                        </span>
                    )}
                    <GroupRow
                        group={favoritesGroup}
                        count={favoriteItems.length}
                        collapsed={collapsed}
                        onOpen={() => open(FAVORITES_ID)}
                    />
                    {recentItems.length > 0 && (
                        <GroupRow
                            group={recentGroup}
                            count={recentItems.length}
                            collapsed={collapsed}
                            onOpen={() => open(RECENT_ID)}
                        />
                    )}
                    {NAVIGATION_GROUPS.map((g) => (
                        <GroupRow
                            key={g.id}
                            group={g}
                            count={navigationGroupCount(g)}
                            collapsed={collapsed}
                            current={g.id === here}
                            onOpen={() => open(g.id)}
                        />
                    ))}
                </>
            )}
        </nav>
    );
}

/** A group in the "all tools" level: opens the group's own level. */
function GroupRow({
    group,
    count,
    collapsed,
    current = false,
    onOpen,
}: {
    group: NavigationGroup;
    count: number;
    collapsed: boolean;
    current?: boolean;
    onOpen: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onOpen}
            title={collapsed ? group.group : undefined}
            aria-label={`${group.group}, ${count} tools`}
            className={cn(
                ROW,
                collapsed && 'justify-center px-0',
                current &&
                    (collapsed
                        ? 'bg-brand-soft [&>svg:first-child]:text-brand-ink'
                        : 'font-semibold [&>svg:first-child]:text-brand'),
            )}
        >
            <HugeiconsIcon icon={group.icon} />
            <span className={cn('truncate', collapsed && 'sr-only')}>{group.group}</span>
            {!collapsed && (
                <>
                    <span aria-hidden className={COUNT}>
                        {count}
                    </span>
                    <HugeiconsIcon icon={ArrowRight01Icon} className="size-[13px]!" />
                </>
            )}
        </button>
    );
}

/** A group's own level: its tools (star to keep one in Favourites) and the link to all of them. */
function GroupTools({
    group,
    tool,
    taskSlug,
    browsing,
    favorites,
    setFavorites,
    navigate,
}: {
    group: NavigationGroup;
    tool?: ToolId;
    taskSlug?: string;
    browsing: boolean;
    favorites: ToolId[];
    setFavorites: (ids: ToolId[]) => void;
    navigate: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
    const category = group.collection;
    const all = category ? allWorkflowsLink(category) : undefined;
    if (!group.items.length)
        return (
            <p className="px-2.5 py-2 text-[12.5px] text-subtle">
                Star a tool in its group to keep it here.
            </p>
        );
    return (
        <ul aria-label={`${group.group} tools`} className="mt-1 grid gap-px">
            {group.items.map((item) => {
                const params = item.route?.params;
                const itemId = params?.tool;
                const itemTask = params && 'task' in params ? params.task : undefined;
                const current =
                    itemId !== undefined && itemId === tool && (!category || itemTask === taskSlug);
                const favorite = itemId !== undefined && favorites.includes(itemId);
                return (
                    <ToolMenu
                        key={item.name}
                        item={item}
                        favorite={favorite}
                        onFavorite={
                            itemId
                                ? () =>
                                      setFavorites(
                                          favorite
                                              ? favorites.filter((id) => id !== itemId)
                                              : [...favorites, itemId],
                                      )
                                : undefined
                        }
                    >
                        <li
                            className={cn(
                                'group/tool flex min-w-0 items-center rounded-lg hover:bg-surface-2',
                                current && ON,
                            )}
                        >
                            <ToolLink
                                tool={item}
                                onClick={item.route ? navigate : undefined}
                                aria-current={current ? 'page' : undefined}
                                className={cn(
                                    ROW,
                                    'flex-1 hover:bg-transparent',
                                    current && 'text-inherit',
                                )}
                            >
                                <span className="truncate">{item.name}</span>
                                {item.ai && category !== 'ai' && <AiBadge />}
                            </ToolLink>
                            {itemId && !category && (
                                <Button
                                    variant="ghost"
                                    size="icon-sm"
                                    aria-label={`Favourite ${item.name}`}
                                    aria-pressed={favorite}
                                    title={
                                        favorite ? 'Remove from Favourites' : 'Add to Favourites'
                                    }
                                    className={cn(
                                        favorite
                                            ? 'text-brand'
                                            : 'opacity-0 group-focus-within/tool:opacity-100 group-hover/tool:opacity-100',
                                    )}
                                    onClick={() =>
                                        setFavorites(
                                            favorite
                                                ? favorites.filter((id) => id !== itemId)
                                                : [...favorites, itemId],
                                        )
                                    }
                                >
                                    <HugeiconsIcon
                                        icon={StarIcon}
                                        fill={favorite ? 'currentColor' : 'none'}
                                    />
                                </Button>
                            )}
                        </li>
                    </ToolMenu>
                );
            })}
            {all && (
                <li>
                    <Link
                        {...all.route}
                        onClick={navigate}
                        aria-current={browsing ? 'page' : undefined}
                        className={cn(ROW, 'text-subtle', browsing && ON)}
                    >
                        {all.label}
                    </Link>
                </li>
            )}
        </ul>
    );
}

/**
 * Right-click on a tool in the sidebar (the spec's sidebar menu): open it in a new tab, keep it in
 * Favourites, copy its link, open its API.
 */
function ToolMenu({
    item,
    favorite,
    onFavorite,
    children,
}: {
    item: CatalogTool;
    favorite: boolean;
    onFavorite?: () => void;
    children: ReactNode;
}) {
    const router = useRouter();
    const { copy } = useCopy();
    const mod = useModKey();
    if (!item.route) return children;
    const href = router.buildLocation(item.route).href;
    const tool = item.route.params.tool;
    const api = toolOrder(tool).find((id) => TASKS[id].slug === 'api');
    return (
        <ContextMenu modal={false}>
            <ContextMenuTrigger
                asChild
                onContextMenuCapture={(event) => {
                    if (event.shiftKey) event.stopPropagation();
                }}
            >
                {children}
            </ContextMenuTrigger>
            <ContextMenuContent aria-label={`${item.name} menu`}>
                <ContextMenuLabel>{item.name}</ContextMenuLabel>
                <ContextMenuItem
                    icon={<HugeiconsIcon icon={LinkSquare02Icon} />}
                    shortcut={`${mod} ↵`}
                    onSelect={() => window.open(href, '_blank', 'noopener')}
                >
                    Open in a new tab
                </ContextMenuItem>
                {onFavorite && (
                    <ContextMenuItem icon={<HugeiconsIcon icon={StarIcon} />} onSelect={onFavorite}>
                        {favorite ? 'Remove from Favourites' : 'Add to Favourites'}
                    </ContextMenuItem>
                )}
                <ContextMenuSeparator />
                <ContextMenuItem
                    icon={<HugeiconsIcon icon={Link01Icon} />}
                    onSelect={() => void copy(new URL(href, location.origin).href, 'Link copied')}
                >
                    Copy link
                </ContextMenuItem>
                {api && (
                    <ContextMenuItem
                        icon={<HugeiconsIcon icon={ApiIcon} />}
                        onSelect={() => void router.navigate(taskLink(api))}
                    >
                        Open its API
                    </ContextMenuItem>
                )}
                <ContextMenuFooter>Shift + right-click for the browser’s menu</ContextMenuFooter>
            </ContextMenuContent>
        </ContextMenu>
    );
}

/** The spec's sidebar footer (`.sfoot`): Support, then shortcuts, theme and settings. */
function SidebarFooter({
    collapsed = false,
    onClose,
}: {
    collapsed?: boolean;
    onClose?: () => void;
}) {
    return (
        <div
            className={cn(
                'flex shrink-0 gap-1 border-t border-line p-2',
                collapsed && 'flex-col items-center',
            )}
        >
            {/* Support, the source, feedback and the legal pages: what the page footers held */}
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size={collapsed ? 'icon' : 'default'} title="Support">
                        <HugeiconsIcon icon={FavouriteIcon} />
                        <span className={collapsed ? 'sr-only' : undefined}>Support</span>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent side="top" align="start" className="min-w-52">
                    {PROJECT_LINKS.map((item) => (
                        <DropdownMenuItem key={item.label} asChild>
                            <a href={item.href} target="_blank" rel="noreferrer" title={item.title}>
                                <HugeiconsIcon icon={item.icon} />
                                {item.label === 'Support' ? 'Support DevTools' : item.label}
                            </a>
                        </DropdownMenuItem>
                    ))}
                    <DropdownMenuSeparator />
                    {PAGE_LINKS.map((item) => (
                        <DropdownMenuItem key={item.to} asChild>
                            <Link to={item.to} onClick={onClose}>
                                {item.label}
                            </Link>
                        </DropdownMenuItem>
                    ))}
                </DropdownMenuContent>
            </DropdownMenu>
            {!collapsed && <span className="flex-1" />}
            <ShortcutsButton
                onClick={() => {
                    onClose?.();
                    openShortcuts();
                }}
            />
            <ThemeToggle />
            <SettingsButton onClick={onClose} />
        </div>
    );
}

/** The 48px top of the sidebar and drawer (`.shd2`): logo, name, then one button. */
function SidebarHead({
    collapsed = false,
    children,
}: {
    collapsed?: boolean;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                'flex shrink-0 items-center gap-2',
                collapsed ? 'flex-col gap-1.5 px-0 pt-2.5 pb-1.5' : 'h-12 pr-2 pl-3',
            )}
        >
            <Logo markOnly={collapsed} alwaysShowName className="flex-1" />
            {children}
        </div>
    );
}

const PAGE_NAMES: [string, string][] = [
    ['/library', 'Library'],
    ['/ai-workspace', 'AI workspace'],
    ['/mcp', 'MCP'],
    ['/games', 'Games'],
    ['/api-keys', 'API keys'],
    ['/settings', 'Settings'],
];

/**
 * The app bar's trail on tablets: group › tool on a tool, the group on a group page, else the
 * page's name.
 */
export function usePlace(): { group?: string; tool?: string } {
    const { path, tool, collection } = useLocation();
    const group = NAVIGATION_GROUPS.find((g) => g.collection === collection)?.group;
    if (tool) return { group, tool: TOOLS[tool].name };
    if (group) return { tool: group };
    if (path === '') return { tool: 'Home' };
    return { tool: PAGE_NAMES.find(([p]) => path === p || path.startsWith(p + '/'))?.[1] };
}

/** Desktop sidebar: 248px, or the 64px rail when collapsed (kept between visits). */
export function ToolsSidebar({ onSearch }: { onSearch: () => void }) {
    const [collapsed, setCollapsed] = usePreference('navigation.tools-sidebar-collapsed', false);
    const label = collapsed ? 'Expand the sidebar' : 'Collapse the sidebar';
    return (
        <aside
            aria-label="Tools sidebar"
            data-sidebar={collapsed ? 'rail' : 'open'}
            className={cn(
                'hidden min-h-0 shrink-0 flex-col border-r border-line-strong bg-app text-[13px] lg:flex',
                collapsed ? 'w-16' : 'w-62',
            )}
        >
            <SidebarHead collapsed={collapsed}>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={label}
                    title={label}
                    data-action="toggle-sidebar"
                    onClick={() => setCollapsed(!collapsed)}
                >
                    <HugeiconsIcon icon={collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon} />
                </Button>
            </SidebarHead>
            <ToolsNavigation
                collapsed={collapsed}
                onExpand={() => setCollapsed(false)}
                onSearch={onSearch}
            />
            <SidebarFooter collapsed={collapsed} />
        </aside>
    );
}

/** Tablet and phone: the same sidebar in a drawer, from the left on tablets and the right on phones. */
export function ToolsDrawer({ onSearch, className }: { onSearch: () => void; className?: string }) {
    const [open, setOpen] = useState(false);
    useEffect(() => {
        const desktop = window.matchMedia('(min-width: 64rem)');
        const closeOnDesktop = () => {
            if (desktop.matches) setOpen(false);
        };
        desktop.addEventListener('change', closeOnDesktop);
        return () => desktop.removeEventListener('change', closeOnDesktop);
    }, []);
    return (
        <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
            <DialogPrimitive.Trigger asChild>
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Open the tools menu"
                    data-guide="app-library"
                    className={cn('lg:hidden', className)}
                >
                    <HugeiconsIcon icon={Menu02Icon} />
                </Button>
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
                <DialogOverlay />
                <DialogPrimitive.Content
                    data-slot="nav-drawer"
                    aria-describedby={undefined}
                    onKeyDown={(event) => {
                        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')
                            setOpen(false);
                    }}
                    className="fixed inset-y-0 right-0 z-50 flex w-[min(300px,84%)] flex-col bg-surface text-[13px] shadow-[-12px_0_32px_-12px_rgb(0_0_0/.35)] outline-hidden sm:right-auto sm:left-0 sm:shadow-[12px_0_32px_-12px_rgb(0_0_0/.35)]"
                >
                    <DialogPrimitive.Title className="sr-only">Tools menu</DialogPrimitive.Title>
                    <SidebarHead>
                        <DialogPrimitive.Close asChild>
                            <Button variant="ghost" size="icon" aria-label="Close the menu">
                                <HugeiconsIcon icon={Cancel01Icon} />
                            </Button>
                        </DialogPrimitive.Close>
                    </SidebarHead>
                    <ToolsNavigation
                        onNavigate={() => setOpen(false)}
                        onSearch={() => {
                            setOpen(false);
                            onSearch();
                        }}
                    />
                    <SidebarFooter onClose={() => setOpen(false)} />
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
