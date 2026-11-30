import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';

import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

import { SearchCommand } from './search-command';
import { ShortcutsDialog } from './shortcuts-dialog';
import { SiteHeader } from './site-header';
import { ThemeProvider } from './theme';

const isTyping = (el: Element | null) =>
    !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || (el as HTMLElement).isContentEditable);

interface ShellActions {
    openSearch: () => void;
    openShortcuts: () => void;
}
const ShellContext = createContext<ShellActions | null>(null);

/** Open the global dialogs (⌘K search, keyboard shortcuts) from anywhere, e.g. the footer. */
export function useShell(): ShellActions {
    const ctx = useContext(ShellContext);
    if (!ctx) throw new Error('useShell must be used inside <AppShell>');
    return ctx;
}

/** Header, global dialogs (⌘K search, shortcuts), toasts and app-wide keyboard shortcuts. */
export function AppShell({ children }: { children: ReactNode }) {
    const [searchOpen, setSearchOpen] = useState(false);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const actions = useMemo<ShellActions>(
        () => ({
            openSearch: () => setSearchOpen(true),
            openShortcuts: () => setShortcutsOpen(true),
        }),
        [],
    );

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const typing = isTyping(document.activeElement);
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                setSearchOpen(true);
            } else if (!typing && e.key === '/') {
                e.preventDefault();
                setSearchOpen(true);
            } else if (!typing && e.key === '?') {
                e.preventDefault();
                setShortcutsOpen(true);
            }
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    return (
        <ThemeProvider>
            <ShellContext.Provider value={actions}>
                <TooltipProvider>
                    <div className="flex h-dvh flex-col overflow-hidden">
                        <a
                            href="#main"
                            className="sr-only z-50 rounded-md bg-brand-600 px-3 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
                        >
                            Skip to content
                        </a>
                        <SiteHeader
                            onSearch={actions.openSearch}
                            onShortcuts={actions.openShortcuts}
                        />
                        {children}
                    </div>
                    <SearchCommand
                        open={searchOpen}
                        onOpenChange={setSearchOpen}
                        onShowShortcuts={actions.openShortcuts}
                    />
                    <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
                    <Toaster />
                </TooltipProvider>
            </ShellContext.Provider>
        </ThemeProvider>
    );
}
