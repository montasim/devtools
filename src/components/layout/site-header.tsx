import { CAPPED_WIDTH } from './page-width';
import { Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { cn } from '@/lib/utils';

import { Logo } from './logo';
import { ShortcutsButton } from './shortcuts-dialog';
import { SettingsButton } from './settings-button';
import { ThemeToggle } from './theme';
import { ToolsDrawer } from './tools-sidebar';
import { useModKey } from './use-mod-key';

interface SiteHeaderProps {
    onSearch: () => void;
    toolsNavigation?: boolean;
    /** The page's content is capped; the header keeps the same width. */
    capped?: boolean;
}

/** The global header holds the logo and search, with the tools drawer on small workspace screens. */
export function SiteHeader({ onSearch, toolsNavigation = false, capped = false }: SiteHeaderProps) {
    const mod = useModKey();

    return (
        <header
            className={cn(
                'relative z-40 shrink-0 px-(--page-gutter) pt-(--page-gutter)',
                toolsNavigation && 'lg:hidden',
            )}
        >
            <div
                className={cn(
                    'relative grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5 dark:border-white/10 dark:bg-zinc-900',
                    !toolsNavigation && 'md:h-14 md:py-0',
                    capped && CAPPED_WIDTH,
                )}
            >
                <span className="flex items-center gap-1">
                    <Logo />
                </span>

                <div className="flex min-w-0 items-center justify-end gap-3">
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
                    {toolsNavigation && <ToolsDrawer onSearch={onSearch} />}
                    {!toolsNavigation && (
                        <div className="flex shrink-0 items-center gap-1">
                            <ShortcutsButton className="hidden sm:inline-flex" />
                            <ThemeToggle />
                            <SettingsButton />
                        </div>
                    )}
                </div>
                <div
                    data-reading-progress
                    className="pointer-events-none absolute -inset-px overflow-hidden rounded-xl"
                />
            </div>
        </header>
    );
}
