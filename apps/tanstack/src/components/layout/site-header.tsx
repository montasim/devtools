import {
    ArrowRight01Icon,
    FolderLibraryIcon,
    KeyboardIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, useRouterState } from '@tanstack/react-router';

import {
    isToolId,
    TASKS,
    type TaskId,
    taskLink,
    type ToolId,
    TOOLS,
} from '@/features/json/tasks/registry';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

import { Logo } from './logo';
import { ThemeToggle } from './theme';
import { ToolsMenu } from './tools-menu';
import { useModKey } from './use-mod-key';

interface SiteHeaderProps {
    onSearch: () => void;
    onShortcuts: () => void;
}

/** A page in the trail (`link`: links to that tool's workspace), or the "All tools" menu. */
type Crumb = { label: string; link?: ToolId } | { menu: true; current?: string };

const LEGAL_TITLES: Record<string, string> = {
    '/privacy': 'Privacy Policy',
    '/terms': 'Terms of Service',
    '/cookies': 'Cookie Policy',
    '/disclaimer': 'Disclaimer',
};

/**
 * Breadcrumb follows one rule: the logo is Home, then the section, then the page. Home itself has none;
 * tool pages start with the "All tools" menu (prototype: index.html, shared.html, library.html, legal pages).
 */
function useBreadcrumb(): Crumb[] {
    const path = useRouterState({ select: (s) => s.location.pathname });
    // A shared link names the tool it was made with (known once its data has loaded)
    const shared = useRouterState({
        select: (s) => {
            const match = s.matches.find((m) => m.routeId === '/$code/' && m.status !== 'notFound');
            const data = match?.loaderData as { task?: TaskId } | undefined;
            return match ? { task: data?.task } : null;
        },
    });
    const sharedTask = shared?.task;
    if (path === '/') return [];
    if (path.startsWith('/library')) return [{ label: 'My library' }];
    if (shared) {
        const tool = sharedTask ? TOOLS[TASKS[sharedTask].tool] : null;
        return tool
            ? [{ menu: true }, { label: tool.name, link: tool.id }, { label: 'Shared link' }]
            : [{ menu: true }, { label: 'Shared link' }];
    }
    const legal = LEGAL_TITLES[path.replace(/\/$/, '')];
    if (legal) return [{ label: legal }];
    // Tool pages: /tools/json/…, /tools/xml/…
    const seg = path.startsWith('/tools/') ? path.split('/')[2] : '';
    // An address that isn't a tool is the not-found page: say that, not a tool's name
    if (!isToolId(seg)) return [{ menu: true }, { label: 'Page not found' }];
    const name = TOOLS[seg].name;
    return [{ menu: true, current: name }, { label: name }];
}

/** The global header: a 56px card (logo · breadcrumb · search · My library · shortcuts · theme). */
export function SiteHeader({ onSearch, onShortcuts }: SiteHeaderProps) {
    const crumbs = useBreadcrumb();
    const onLibrary = useRouterState({ select: (s) => s.location.pathname.startsWith('/library') });
    const mod = useModKey();

    return (
        // A card like the page's own, 12px (16px from sm) from the edges; the task bar card sits 12px below
        <header className="relative z-40 shrink-0 px-3 pt-3 sm:px-4">
            <div className="flex h-14 items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 dark:border-white/10 dark:bg-zinc-900">
                <Logo />
                {crumbs.length > 0 && (
                    <nav
                        aria-label="Breadcrumb"
                        className="hidden items-center gap-1.5 text-sm text-slate-500 md:flex dark:text-slate-400"
                    >
                        {crumbs.map((c, i) => (
                            <span key={'menu' in c ? 'all-tools' : c.label} className="contents">
                                <HugeiconsIcon icon={ArrowRight01Icon} size={12} />
                                {'menu' in c ? (
                                    <ToolsMenu current={c.current} />
                                ) : c.link && i < crumbs.length - 1 ? (
                                    <Link
                                        {...taskLink(TOOLS[c.link].defaultTask)}
                                        className="rounded-md px-1.5 py-1 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-white/5 dark:hover:text-white"
                                    >
                                        {c.label}
                                    </Link>
                                ) : (
                                    <span
                                        className="font-medium text-slate-900 dark:text-white"
                                        aria-current="page"
                                    >
                                        {c.label}
                                    </span>
                                )}
                            </span>
                        ))}
                    </nav>
                )}

                <button
                    type="button"
                    data-action="open-search"
                    onClick={onSearch}
                    className="ml-auto flex h-9 w-full max-w-xs items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-500 hover:border-slate-300 focus-visible:outline-2 focus-visible:outline-brand-500 dark:border-white/10 dark:bg-white/5 dark:text-slate-400"
                >
                    <HugeiconsIcon icon={Search01Icon} size={14} className="hint-scale shrink-0" />
                    <span className="flex-1 truncate text-left">Search everything…</span>
                    <kbd className="hidden rounded-sm border border-slate-200 bg-white px-1.5 text-[11px] font-medium sm:inline dark:border-white/10 dark:bg-zinc-900">
                        {mod} K
                    </kbd>
                </button>

                {/* Ghost icon buttons carry their own padding: 4px apart reads as one set */}
                <div className="flex shrink-0 items-center gap-1">
                    <Link
                        to="/library"
                        aria-label="My library"
                        aria-current={onLibrary ? 'page' : undefined}
                        title="Saved, shared and recent work from every tool"
                        className={cn(
                            'flex h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-sm font-medium',
                            onLibrary
                                ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/5',
                        )}
                    >
                        <HugeiconsIcon icon={FolderLibraryIcon} size={18} />
                        <span className="hidden lg:inline">My library</span>
                    </Link>
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={onShortcuts}
                        aria-label="Keyboard shortcuts"
                        title="Keyboard shortcuts (?)"
                        // No keyboard on a phone, and no room in the header there
                        className="hidden sm:inline-flex"
                    >
                        <HugeiconsIcon icon={KeyboardIcon} size={18} className="hint-scale" />
                    </Button>
                    <ThemeToggle />
                </div>
            </div>
        </header>
    );
}
