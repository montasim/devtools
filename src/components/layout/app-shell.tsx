import { type ReactNode, useCallback, useEffect, useState } from 'react';

import { suggestPastedTask } from '@/features/library/paste-input';
import type { TaskId } from '@/features/json/tasks/registry';

import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { startClock } from '@/stores/clock-store';
import { connectTheme } from '@/stores/theme-store';
import { openSearch, openShortcuts, useUiStore } from '@/stores/ui-store';

import { SearchCommand } from './search-command';
import { ShortcutsDialog } from './shortcuts-dialog';
import { SiteHeader } from './site-header';

const isTyping = (el: Element | null) =>
    !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || (el as HTMLElement).isContentEditable);

/** Header, global dialogs (⌘K search, shortcuts), toasts and app-wide keyboard shortcuts. */
export function AppShell({ children }: { children: ReactNode }) {
    const [pasted, setPasted] = useState<{ task: TaskId; content: string }>();
    const searchOpen = useUiStore((s) => s.searchOpen);
    const pasteMode = useUiStore((s) => s.pasteMode);
    const shortcutsOpen = useUiStore((s) => s.shortcutsOpen);
    const setSearchOpen = useUiStore((s) => s.setSearchOpen);
    const setShortcutsOpen = useUiStore((s) => s.setShortcutsOpen);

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

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const typing = isTyping(document.activeElement);
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                openSearch();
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
    }, []);

    const findPastedTool = useCallback(
        (content: string) => {
            const task = suggestPastedTask(content);
            if (!task) return false;
            setPasted({ task, content });
            setSearchOpen(true);
            return true;
        },
        [setSearchOpen],
    );

    useEffect(() => {
        const onPaste = (event: ClipboardEvent) => {
            if (
                event.defaultPrevented ||
                isTyping(document.activeElement) ||
                document.querySelector('[role="dialog"], [role="alertdialog"]')
            )
                return;
            const content = event.clipboardData?.getData('text/plain') ?? '';
            if (findPastedTool(content)) event.preventDefault();
        };
        window.addEventListener('paste', onPaste);
        return () => window.removeEventListener('paste', onPaste);
    }, [findPastedTool]);

    return (
        <TooltipProvider>
            <div className="flex h-dvh flex-col overflow-hidden">
                <a
                    href="#main"
                    className="sr-only z-50 rounded-md bg-brand-600 px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
                >
                    Skip to content
                </a>
                <SiteHeader onSearch={openSearch} onShortcuts={openShortcuts} />
                {children}
            </div>
            <SearchCommand
                open={searchOpen}
                pasted={pasted}
                pasteMode={pasteMode}
                onPasteText={findPastedTool}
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
