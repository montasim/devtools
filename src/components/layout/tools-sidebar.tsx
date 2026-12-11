import { AiBadge } from '@/features/ai/ai-badge';
import {
    McpServerIcon,
    AiChat02Icon,
    ArrowRight01Icon,
    BookOpen01Icon,
    GameController03Icon,
    Cancel01Icon,
    Menu01Icon,
    PanelLeftCloseIcon,
    PanelLeftOpenIcon,
    Search01Icon,
    StarIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useRouterState } from '@tanstack/react-router';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { useEffect, useId, useState, type MouseEvent } from 'react';

import { Button } from '@/components/ui/button';
import { DialogOverlay } from '@/components/ui/dialog';
import { categoryArt } from '@/features/catalog/category-art';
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
    type ToolId,
} from '@/features/json/tasks/registry';
import { usePreference } from '@/features/utilities/preferences';
import { cn } from '@/lib/utils';
import { openShortcuts } from '@/stores/ui-store';

import { Logo } from './logo';
import { ShortcutsButton } from './shortcuts-dialog';
import { SettingsButton } from './settings-button';
import { ThemeToggle } from './theme';
import { useModKey } from './use-mod-key';

const ROW =
    'flex min-h-9 min-w-0 items-center gap-2 rounded-lg px-2.5 text-sm text-slate-700 outline-hidden hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:text-slate-200 dark:hover:bg-white/5';
const ACTIVE =
    'bg-brand-50 font-medium text-brand-700 hover:bg-brand-100 dark:bg-brand-500/15 dark:text-brand-300 dark:hover:bg-brand-500/20';
const GROUP_ROW = 'relative w-full text-left lg:min-h-8 motion-safe:transition-colors';
const GROUP_ACTIVE = cn(
    ACTIVE,
    'bg-brand-100/75 ring-1 ring-inset ring-brand-200/70 dark:ring-brand-500/25',
);
const PRIMARY_LINKS = [
    { link: { to: '/ai-workspace' }, label: 'AI Workspace', icon: AiChat02Icon },
    { link: { to: '/library' }, label: 'Library', icon: BookOpen01Icon },
    { link: taskLink(TOOLS.share.defaultTask), label: TOOLS.share.name, icon: TOOLS.share.icon },
    {
        link: taskLink(TOOLS['url-shortener'].defaultTask),
        label: TOOLS['url-shortener'].name,
        icon: TOOLS['url-shortener'].icon,
    },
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
for (const group of CATALOG_NAVIGATION_GROUPS) {
    for (const item of group.items) {
        if (item.route) TOOLS_BY_ID.set(item.route.params.tool, item);
    }
}
const FAVORITES_ID = 'favorites';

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
    const path = useRouterState({ select: (s) => s.location.pathname.replace(/\/$/, '') });
    const hash = useRouterState({ select: (s) => s.location.hash });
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
    const active = collection ? 'browse-' + collection : undefined;
    const route = tool ?? `${path}#${hash}`;
    const [selection, setSelection] = useState<{ route: string; group?: string }>();
    const expanded = collapsed ? undefined : selection?.route === route ? selection.group : active;
    const [favorites, setFavorites] = useFavoriteTools();
    const [favoritesExpanded, setFavoritesExpanded] = useState(true);
    const favoriteItems = favorites.flatMap((id) => TOOLS_BY_ID.get(id) ?? []);
    const groups: NavigationGroup[] = [
        ...(favoriteItems.length
            ? [{ id: FAVORITES_ID, group: 'Favorites', icon: StarIcon, items: favoriteItems }]
            : []),
        ...NAVIGATION_GROUPS,
    ];
    const id = useId();
    const mod = useModKey();
    const navigate = (event: MouseEvent<HTMLAnchorElement>) => {
        if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) onNavigate?.();
    };

    return (
        <nav aria-label="Tool navigation" className="flex min-h-0 flex-1 flex-col">
            <div className="shrink-0 px-2 pt-2">
                <button
                    type="button"
                    onClick={onSearch}
                    title={collapsed ? 'Search everything' : undefined}
                    data-action="open-search"
                    data-guide="app-search"
                    className={cn(
                        ROW,
                        'mb-2 w-full border border-slate-200 bg-white dark:border-white/10 dark:bg-white/5',
                        collapsed && 'justify-center px-0',
                    )}
                >
                    <HugeiconsIcon icon={Search01Icon} size={16} className="shrink-0" />
                    <span className={cn('flex-1 text-left text-[13px]', collapsed && 'sr-only')}>
                        Search everything
                    </span>
                    {!collapsed && (
                        <kbd
                            aria-hidden
                            className="rounded-sm border border-slate-200 px-1 text-[10px] text-slate-500 dark:border-white/10 dark:text-slate-400"
                        >
                            {mod} K
                        </kbd>
                    )}
                </button>
                <ul className="space-y-0.5">
                    {PRIMARY_LINKS.map(({ link, label, icon }) => {
                        const on =
                            'params' in link
                                ? link.params.tool === tool
                                : path === link.to || path.startsWith(`${link.to}/`);
                        return (
                            <li key={label}>
                                <Link
                                    {...link}
                                    onClick={navigate}
                                    title={collapsed ? label : undefined}
                                    data-guide={label === 'Library' ? 'app-library' : undefined}
                                    aria-current={on ? 'page' : undefined}
                                    className={cn(
                                        ROW,
                                        collapsed && 'justify-center px-0',
                                        on && ACTIVE,
                                    )}
                                >
                                    <HugeiconsIcon
                                        icon={icon}
                                        size={17}
                                        className={cn(
                                            'shrink-0',
                                            label === 'AI Workspace' && 'ai-sparkle',
                                        )}
                                    />
                                    <span className={cn(collapsed && 'sr-only')}>{label}</span>
                                </Link>
                            </li>
                        );
                    })}
                </ul>
                <div className="my-2 border-t border-slate-200 dark:border-white/10" />
            </div>
            <ul
                aria-label="Favorites and tool categories"
                className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain px-2 pb-2"
            >
                {groups.map((group) => {
                    const isFavorites = group.id === FAVORITES_ID;
                    const category = group.collection;
                    const all = category ? allWorkflowsLink(category) : undefined;
                    const count = navigationGroupCount(group);
                    const open = isFavorites
                        ? !collapsed && favoritesExpanded
                        : group.id === expanded;
                    const listId = `${id}-${group.id}`;
                    return (
                        <li
                            key={group.id}
                            className={cn(
                                isFavorites &&
                                    'pb-2 after:mt-2 after:block after:border-t after:border-slate-200 dark:after:border-white/10',
                            )}
                        >
                            {group.id === NAVIGATION_GROUPS[0].id && !collapsed && (
                                <p
                                    className="px-2.5 pt-1 pb-0.5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                                    aria-hidden="true"
                                >
                                    Tools
                                </p>
                            )}
                            <button
                                type="button"
                                aria-expanded={open}
                                aria-controls={listId}
                                aria-label={
                                    category ? `${group.group}, ${count} workflows` : undefined
                                }
                                title={collapsed ? group.group : undefined}
                                onClick={() => {
                                    onExpand?.();
                                    if (isFavorites) {
                                        setFavoritesExpanded(!open);
                                        return;
                                    }
                                    setSelection({ route, group: open ? undefined : group.id });
                                }}
                                className={cn(
                                    ROW,
                                    GROUP_ROW,
                                    collapsed && 'justify-center px-0',
                                    group.id === active && GROUP_ACTIVE,
                                )}
                            >
                                <span
                                    aria-hidden="true"
                                    className={cn(
                                        'grid size-[22px] shrink-0 place-items-center rounded-md ring-1 ring-inset ring-current/10',
                                        categoryArt[group.id]?.color ??
                                            'bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200',
                                    )}
                                >
                                    <HugeiconsIcon icon={group.icon} size={14} />
                                </span>
                                <span className={cn('flex-1 truncate', collapsed && 'sr-only')}>
                                    {group.group}
                                </span>
                                {!collapsed && (
                                    <>
                                        <span
                                            aria-hidden
                                            className="text-xs text-slate-500 tabular-nums dark:text-slate-400"
                                        >
                                            {count}
                                        </span>
                                        <HugeiconsIcon
                                            icon={ArrowRight01Icon}
                                            size={14}
                                            className={cn(
                                                'shrink-0 text-slate-500 motion-safe:transition-transform dark:text-slate-400',
                                                open && 'rotate-90',
                                            )}
                                        />
                                    </>
                                )}
                            </button>
                            <ul
                                id={listId}
                                hidden={!open}
                                className={cn(
                                    'mt-1 ml-5 space-y-0.5 border-l border-slate-200 pl-2 dark:border-white/10',
                                    !isFavorites && 'mb-2',
                                )}
                            >
                                {open &&
                                    group.items.map((item) => {
                                        const params = item.route?.params;
                                        const itemId = params?.tool;
                                        const itemTask =
                                            params && 'task' in params ? params.task : undefined;
                                        const current =
                                            itemId === tool &&
                                            itemId !== undefined &&
                                            (!category || itemTask === taskSlug);
                                        const favorite =
                                            itemId !== undefined && favorites.includes(itemId);
                                        return (
                                            <li
                                                key={item.name}
                                                className={cn(
                                                    'group/tool flex min-w-0 items-center rounded-lg hover:bg-slate-100 dark:hover:bg-white/5',
                                                    current && ACTIVE,
                                                )}
                                            >
                                                <ToolLink
                                                    tool={item}
                                                    onClick={item.route ? navigate : undefined}
                                                    aria-current={current ? 'page' : undefined}
                                                    className={cn(
                                                        ROW,
                                                        'min-h-8 flex-1 px-2 text-[13px] hover:bg-transparent lg:min-h-7 dark:hover:bg-transparent',
                                                        current && 'text-inherit dark:text-inherit',
                                                    )}
                                                >
                                                    <span className="truncate">{item.name}</span>
                                                    {item.ai && category !== 'ai' && <AiBadge />}
                                                </ToolLink>
                                                {itemId && !category && (
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        aria-label={`Favorite ${item.name}`}
                                                        aria-pressed={favorite}
                                                        title={
                                                            favorite
                                                                ? 'Remove from Favorites'
                                                                : 'Add to Favorites'
                                                        }
                                                        className={cn(
                                                            'focus-visible:-outline-offset-2',
                                                            favorite
                                                                ? 'text-brand-500 dark:text-brand-300'
                                                                : '[@media(hover:hover)_and_(pointer:fine)]:opacity-0 group-hover/tool:opacity-100 group-focus-within/tool:opacity-100',
                                                        )}
                                                        onClick={() => {
                                                            setFavorites(
                                                                favorite
                                                                    ? favorites.filter(
                                                                          (id) => id !== itemId,
                                                                      )
                                                                    : [...favorites, itemId],
                                                            );
                                                            if (!favorite)
                                                                setFavoritesExpanded(true);
                                                        }}
                                                    >
                                                        <HugeiconsIcon
                                                            icon={StarIcon}
                                                            fill={
                                                                favorite ? 'currentColor' : 'none'
                                                            }
                                                            aria-hidden
                                                        />
                                                    </Button>
                                                )}
                                            </li>
                                        );
                                    })}
                                {open && all && (
                                    <li>
                                        <Link
                                            {...all.route}
                                            onClick={navigate}
                                            aria-current={
                                                section === 'browse' && category === collection
                                                    ? 'page'
                                                    : undefined
                                            }
                                            className={cn(
                                                ROW,
                                                'min-h-8 px-2 text-[13px] lg:min-h-7',
                                                section === 'browse' &&
                                                    category === collection &&
                                                    ACTIVE,
                                            )}
                                        >
                                            {all.label}
                                            <HugeiconsIcon
                                                icon={ArrowRight01Icon}
                                                size={14}
                                                className="ml-auto shrink-0"
                                            />
                                        </Link>
                                    </li>
                                )}
                            </ul>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}

export function ToolsSidebar({ onSearch }: { onSearch: () => void }) {
    const [collapsed, setCollapsed] = usePreference('navigation.tools-sidebar-collapsed', false);
    const label = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

    return (
        <aside
            aria-label="Tools sidebar"
            className={cn(
                'hidden min-h-0 shrink-0 flex-col border-r border-slate-200 bg-slate-50 lg:flex dark:border-white/10 dark:bg-zinc-900',
                collapsed ? 'w-16' : 'w-62',
            )}
        >
            <div
                className={cn(
                    'flex shrink-0 items-center px-3',
                    collapsed ? 'flex-col gap-2 pt-4' : 'h-[68px] justify-between',
                )}
            >
                <Logo alwaysShowName markOnly={collapsed} showVersion />
                <Button
                    variant="ghost"
                    size="icon"
                    aria-label={label}
                    title={label}
                    onClick={() => setCollapsed(!collapsed)}
                >
                    <HugeiconsIcon icon={collapsed ? PanelLeftOpenIcon : PanelLeftCloseIcon} />
                </Button>
            </div>
            <ToolsNavigation
                collapsed={collapsed}
                onExpand={() => setCollapsed(false)}
                onSearch={onSearch}
            />
            <div
                className={cn(
                    'flex shrink-0 items-center gap-1 border-t border-slate-200 p-2 dark:border-white/10',
                    collapsed && 'flex-col',
                )}
            >
                <McpLink iconOnly={collapsed} />
                <ShortcutsButton className={collapsed ? undefined : 'ml-auto'} />
                <ThemeToggle />
                <SettingsButton />
            </div>
        </aside>
    );
}

/** The MCP page, left of the shortcuts, theme and settings buttons: icon and name, or the icon when collapsed. */
function McpLink({ iconOnly = false, onClick }: { iconOnly?: boolean; onClick?: () => void }) {
    return (
        <Button asChild variant="ghost" size={iconOnly ? 'icon' : 'default'}>
            <Link to="/mcp" title="MCP: use DevTools from an AI assistant" onClick={onClick}>
                <HugeiconsIcon icon={McpServerIcon} size={iconOnly ? 18 : 16} />
                <span className={iconOnly ? 'sr-only' : undefined}>MCP</span>
            </Link>
        </Button>
    );
}

export function ToolsDrawer({ onSearch }: { onSearch: () => void }) {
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
                    aria-label="Open tool navigation"
                    data-guide="app-library"
                    className="lg:hidden"
                >
                    <HugeiconsIcon icon={Menu01Icon} size={20} />
                </Button>
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
                <DialogOverlay />
                <DialogPrimitive.Content
                    data-slot="nav-drawer"
                    data-side="right"
                    aria-describedby={undefined}
                    onKeyDown={(event) => {
                        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')
                            setOpen(false);
                        if (event.key === '/') setOpen(false);
                    }}
                    className="fixed inset-y-3 right-3 z-50 flex w-[min(19rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-2xl outline-none dark:border-white/10 dark:bg-zinc-900"
                >
                    <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 px-3 dark:border-white/10">
                        <DialogPrimitive.Title className="sr-only">
                            Tool navigation
                        </DialogPrimitive.Title>
                        <Logo alwaysShowName showVersion />
                        <DialogPrimitive.Close asChild>
                            <Button variant="ghost" size="icon" aria-label="Close tool navigation">
                                <HugeiconsIcon icon={Cancel01Icon} />
                            </Button>
                        </DialogPrimitive.Close>
                    </div>
                    <ToolsNavigation
                        onNavigate={() => setOpen(false)}
                        onSearch={() => {
                            setOpen(false);
                            onSearch();
                        }}
                    />
                    <div className="flex shrink-0 items-center gap-1 border-t border-slate-200 p-2 dark:border-white/10">
                        <McpLink onClick={() => setOpen(false)} />
                        <ShortcutsButton
                            className="ml-auto"
                            onClick={() => {
                                setOpen(false);
                                openShortcuts();
                            }}
                        />
                        <ThemeToggle />
                        <SettingsButton onClick={() => setOpen(false)} />
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
