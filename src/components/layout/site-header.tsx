import { ArrowRight01Icon, BookOpen01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';

import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import { cn } from '@/lib/utils';

import { Logo } from './logo';
import { ShortcutsButton } from './shortcuts-dialog';
import { SettingsButton } from './settings-button';
import { ThemeToggle } from './theme';
import { ToolsDrawer, usePlace } from './tools-sidebar';
import { useModKey } from './use-mod-key';

interface SiteHeaderProps {
    onSearch: () => void;
    /** Pages with the tools sidebar: on desktop the sidebar replaces this bar. */
    toolsNavigation?: boolean;
    /** Kept for callers; the bar is full width everywhere in the spec. */
    capped?: boolean;
}

/**
 * The spec's app bar (`.ab`, 52px). With the tools navigation (tablet and phone): the menu (left on
 * tablets, right on phones), the logo, the trail, search, and Library on tools. Elsewhere: the
 * logo and name, search, shortcuts, theme and settings.
 */
export function SiteHeader({ onSearch, toolsNavigation = false }: SiteHeaderProps) {
    const mod = useModKey();
    const place = usePlace();
    return (
        <header
            className={cn(
                'relative z-40 flex h-[52px] shrink-0 items-center gap-2 border-b border-line bg-surface px-3.5 text-[13px]',
                toolsNavigation && 'lg:hidden',
            )}
        >
            {toolsNavigation && <ToolsDrawer onSearch={onSearch} className="max-sm:order-last" />}
            <Logo markOnly={toolsNavigation} />
            {toolsNavigation && place.tool && (
                <span className="hidden min-w-0 items-center gap-1.5 whitespace-nowrap text-subtle sm:flex [&>svg]:size-[17px]">
                    {place.group && (
                        <>
                            <span className="truncate">{place.group}</span>
                            <HugeiconsIcon icon={ArrowRight01Icon} />
                        </>
                    )}
                    <b className="truncate font-semibold text-ink">{place.tool}</b>
                </span>
            )}
            <button
                type="button"
                data-action="open-search"
                data-guide="app-search"
                onClick={onSearch}
                className="ml-auto flex h-[34px] max-w-[420px] min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-surface-2 px-2.5 text-subtle hover:border-line-strong focus-visible:outline-2 focus-visible:outline-brand [&>svg]:size-[17px] [&>svg]:shrink-0"
            >
                <HugeiconsIcon icon={Search01Icon} />
                <span className="truncate">
                    Search<span className="max-sm:hidden"> tools and files</span>
                </span>
                <Kbd className="ml-auto border-line-strong px-[5px] py-px">
                    {mod.length > 1 ? `${mod} K` : `${mod}K`}
                </Kbd>
            </button>
            {toolsNavigation ? (
                // Library sits in the bar on tool workspaces only (tablets)
                place.group && (
                    <Button asChild variant="ghost" className="max-sm:hidden">
                        <Link to="/library">
                            <HugeiconsIcon icon={BookOpen01Icon} />
                            Library
                        </Link>
                    </Button>
                )
            ) : (
                <div className="flex shrink-0 items-center gap-1">
                    <ShortcutsButton className="max-sm:hidden" />
                    <ThemeToggle />
                    <SettingsButton />
                </div>
            )}
            <div
                data-reading-progress
                className="pointer-events-none absolute inset-x-0 -bottom-px h-px overflow-hidden"
            />
        </header>
    );
}
