import { Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, type LinkProps, useRouterState } from '@tanstack/react-router';

import { isToolId, taskLink, TOOLS } from '@/features/json/tasks/registry';

import { cn } from '@/lib/utils';

import { Logo } from './logo';
import { NavDrawer } from './nav-drawer';
import { ShortcutsButton } from './shortcuts-dialog';
import { SUPPORT_URL } from './support-link';
import { ThemeToggle } from './theme';
import { ToolsMenu } from './tools-menu';
import { ToolsDrawer } from './tools-sidebar';
import { useModKey } from './use-mod-key';

interface SiteHeaderProps {
    onSearch: () => void;
    toolsNavigation?: boolean;
}

/** The header's tabs after Tools: each a page, active while its address is open. */
const TABS: { label: string; link: LinkProps; path: string; title: string }[] = [
    {
        label: 'Library',
        link: { to: '/library' },
        path: '/library',
        title: 'Saved, shared and recent work from every tool',
    },
    {
        label: TOOLS['share'].name,
        link: taskLink(TOOLS['share'].defaultTask),
        path: '/tools/share',
        title: 'Share notes and snippets as a link',
    },
    {
        label: TOOLS['url-shortener'].name,
        link: taskLink(TOOLS['url-shortener'].defaultTask),
        path: '/tools/url-shortener',
        title: 'Short, shareable links',
    },
    {
        label: 'MCP',
        link: { to: '/mcp' },
        path: '/mcp',
        title: 'Use every tool from your AI assistant (MCP server)',
    },
];

const TAB =
    'inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-1.5 text-[13px] font-medium sm:px-3 sm:text-sm focus-visible:outline-2 focus-visible:outline-brand-500';
const tone = (on: boolean) =>
    on
        ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-white/5 dark:hover:text-white';

/**
 * The global header: a card with the logo, the tabs in the centre (Tools · Library · Share ·
 * URL shortener · MCP), then search, shortcuts and theme. On phones the tabs take a row of their own.
 */
export function SiteHeader({ onSearch, toolsNavigation = false }: SiteHeaderProps) {
    const path = useRouterState({ select: (s) => s.location.pathname });
    const mod = useModKey();
    const tabbed = TABS.some((t) => path.startsWith(t.path));
    const tool = path.startsWith('/tools/') ? path.split('/')[2] : '';
    // Tool pages and the All tools page (/tools)
    const onTool = (isToolId(tool) && !tabbed) || path.replace(/\/$/, '') === '/tools';

    return (
        // A card like the page's own, 12px (16px from sm) from the edges; the task bar card sits 12px below
        <header
            className={cn(
                'relative z-40 shrink-0 px-3 pt-3 sm:px-4',
                toolsNavigation && 'lg:hidden',
                // On the landing page the strip around the card is the hero's colour, so they read as one
                path === '/' && 'bg-white dark:bg-zinc-900',
            )}
        >
            <div
                className={cn(
                    'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-white/10 dark:bg-zinc-900',
                    !toolsNavigation &&
                        'md:h-14 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:py-0',
                )}
            >
                <span className="flex items-center gap-1">
                    {toolsNavigation && <ToolsDrawer onSearch={onSearch} />}
                    <Logo />
                </span>

                {/* Ghost tabs carry their own padding: 4px apart reads as one set */}
                {!toolsNavigation && (
                    <nav
                        aria-label="Main"
                        className="hidden items-center gap-1 md:flex md:justify-center"
                    >
                        <ToolsMenu
                            current={isToolId(tool) && !tabbed ? TOOLS[tool].name : undefined}
                            className={cn(TAB, tone(onTool))}
                        />
                        {TABS.map((t) => {
                            const on = path.startsWith(t.path);
                            return (
                                <Link
                                    key={t.path}
                                    {...t.link}
                                    aria-current={on ? 'page' : undefined}
                                    data-guide={t.path === '/library' ? 'app-library' : undefined}
                                    title={t.title}
                                    className={cn(TAB, tone(on))}
                                >
                                    {t.label}
                                </Link>
                            );
                        })}
                        <a
                            href={SUPPORT_URL}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Support DevTools (opens in a new tab)"
                            className={cn(TAB, tone(false))}
                        >
                            Support
                        </a>
                    </nav>
                )}

                <div
                    className={cn(
                        'col-start-2 row-start-1 flex min-w-0 items-center justify-end gap-3',
                        !toolsNavigation && 'md:col-start-3',
                    )}
                >
                    <button
                        type="button"
                        data-action="open-search"
                        data-guide="app-search"
                        onClick={onSearch}
                        className="flex h-9 w-full max-w-xs min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400"
                    >
                        <HugeiconsIcon
                            icon={Search01Icon}
                            size={14}
                            className="hint-scale shrink-0"
                        />
                        <span className="flex-1 truncate text-left">Search everything…</span>
                        <kbd className="hidden rounded-sm border border-slate-200 bg-white px-1.5 text-[11px] font-medium sm:inline dark:border-white/10 dark:bg-zinc-900">
                            {mod} K
                        </kbd>
                    </button>
                    {!toolsNavigation && (
                        <div className="flex shrink-0 items-center gap-1">
                            <ShortcutsButton className="hidden sm:inline-flex" />
                            <ThemeToggle />
                            <NavDrawer
                                support={SUPPORT_URL}
                                items={[
                                    {
                                        label: 'Tools',
                                        link: { to: '/tools' },
                                        title: 'Every tool, by category',
                                        on: onTool,
                                    },
                                    ...TABS.map((t) => ({ ...t, on: path.startsWith(t.path) })),
                                ]}
                            />
                        </div>
                    )}
                </div>
            </div>
        </header>
    );
}
