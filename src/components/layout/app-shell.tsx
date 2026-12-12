import { isCappedPage } from './page-width';
import { type ReactNode, useEffect, useState } from 'react';
import { useRouterState } from '@tanstack/react-router';

import { suggestPastedTask } from '@/features/library/paste-input';
import { isCollectionId } from '@/features/catalog/collections';
import { isToolId, type TaskId } from '@/features/json/tasks/registry';

import { Toaster } from '@/components/ui/sonner';
import { useApplySettings } from '@/features/settings/app-settings';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { startClock } from '@/stores/clock-store';
import { connectTheme, useThemeStore } from '@/stores/theme-store';
import { openSearch, openShortcuts, useUiStore } from '@/stores/ui-store';

import { SearchCommand } from './search-command';
import { runShortcut, singleKeyAction, useSingleKeys } from './shortcuts';
import { ShortcutsDialog } from './shortcuts-dialog';
import { SiteHeader } from './site-header';
import { ToolsSidebar } from './tools-sidebar';

const isTyping = (el: Element | null) =>
    !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || (el as HTMLElement).isContentEditable);

/** Header, global dialogs (⌘K search, shortcuts), toasts and app-wide keyboard shortcuts. */
export function AppShell({ children }: { children: ReactNode }) {
    const toolsNavigation = useRouterState({
        select: ({ location, matches }) => {
            // Not found keeps the sidebar, so nobody is thrown out of the app
            if (matches.some((m) => m.status === 'notFound')) return true;
            const path = location.pathname.replace(/\/$/, '');
            const [, section, tool] = path.split('/');
            return (
                path === '' ||
                path === '/library' ||
                path === '/ai-workspace' ||
                path === '/mcp' ||
                path === '/settings' ||
                path.startsWith('/settings/') ||
                path === '/api-keys' ||
                section === 'games' ||
                (section === 'browse' && isCollectionId(tool ?? '')) ||
                (section === 'tools' && isToolId(tool ?? ''))
            );
        },
    });
    const pathname = useRouterState({ select: ({ location }) => location.pathname });
    useApplySettings(pathname);
    const capped = useRouterState({
        select: ({ location }) => isCappedPage(location.pathname.replace(/\/$/, '')),
    });
    const [pasted, setPasted] = useState<{ task: TaskId; content: string }>();
    const searchOpen = useUiStore((s) => s.searchOpen);
    const shortcutsOpen = useUiStore((s) => s.shortcutsOpen);
    const setSearchOpen = useUiStore((s) => s.setSearchOpen);
    const setShortcutsOpen = useUiStore((s) => s.setShortcutsOpen);

    useEffect(() => {
        const probe = document.createElement('div');
        probe.style.cssText =
            'position:fixed;top:0;width:100px;height:100px;visibility:hidden;overflow-y:auto;scrollbar-gutter:stable';
        document.body.append(probe);
        const root = document.documentElement;
        const measure = () => {
            root.style.setProperty(
                '--page-scrollbar-width',
                `${probe.offsetWidth - probe.clientWidth}px`,
            );
        };
        const observer = new ResizeObserver(measure);
        observer.observe(probe);
        measure();
        return () => {
            observer.disconnect();
            probe.remove();
            root.style.removeProperty('--page-scrollbar-width');
        };
    }, []);

    // Browser-only stores: the theme (light until dark is picked) and the clock
    useEffect(() => {
        const stopTheme = connectTheme();
        const stopClock = startClock();
        // Installable app and offline pages (not in dev: it would cache Vite's modules)
        if (import.meta.env.PROD && 'serviceWorker' in navigator)
            navigator.serviceWorker.register('/sw.js').catch(() => {});
        return () => {
            stopTheme();
            stopClock();
        };
    }, []);

    const [singleKeys] = useSingleKeys();
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const typing = isTyping(document.activeElement);
            const mod = e.metaKey || e.ctrlKey;
            const single = singleKeyAction(e);
            if (mod && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                openSearch();
            } else if (mod && e.shiftKey && e.key.toLowerCase() === 'l') {
                e.preventDefault();
                useThemeStore.getState().toggle();
            } else if (
                single &&
                singleKeys &&
                !typing &&
                !e.repeat &&
                !document.querySelector('[role="dialog"], [role="alertdialog"], [role="menu"]') &&
                runShortcut(single)
            ) {
                e.preventDefault();
            } else if (!typing && e.key === '/') {
                e.preventDefault();
                openSearch();
            } else if (!typing && e.key === '?') {
                e.preventDefault();
                openShortcuts();
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [singleKeys]);

    useEffect(() => {
        const onPaste = (event: ClipboardEvent) => {
            if (
                event.defaultPrevented ||
                isTyping(document.activeElement) ||
                document.querySelector('[role="dialog"], [role="alertdialog"]')
            )
                return;
            const content = event.clipboardData?.getData('text/plain') ?? '';
            const task = suggestPastedTask(content);
            if (!task) return;
            event.preventDefault();
            setPasted({ task, content });
            openSearch();
        };
        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, []);

    return (
        <TooltipProvider>
            <div className="flex h-dvh overflow-hidden">
                <a
                    href="#main"
                    className="sr-only z-50 rounded-md bg-brand px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
                >
                    Skip to content
                </a>
                {toolsNavigation && <ToolsSidebar onSearch={openSearch} />}
                <div
                    className={cn(
                        '@container/workspace flex min-w-0 flex-1 flex-col [--site-header-height:52px]',
                        toolsNavigation && 'lg:[--site-header-height:0px]',
                    )}
                >
                    <SiteHeader
                        onSearch={openSearch}
                        toolsNavigation={toolsNavigation}
                        capped={capped}
                    />
                    {children}
                </div>
            </div>
            <SearchCommand
                open={searchOpen}
                pasted={pasted}
                onOpenChange={(open) => {
                    if (!open) setPasted(undefined);
                    setSearchOpen(open);
                }}
                onShowShortcuts={openShortcuts}
            />
            <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
            <Toaster />
        </TooltipProvider>
    );
}
