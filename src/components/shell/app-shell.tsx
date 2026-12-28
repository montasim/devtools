import { pressedKeys, useShortcutBindings } from '@/hooks/use-shortcut-bindings';
import { BookOpen01Icon, Menu01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';

import {
    AppContextMenu,
    contextTarget,
    type ContextTarget,
} from '@/components/shell/app-context-menu';
import { AppSidebar } from '@/components/shell/app-sidebar';
import { focusSearchBox } from '@/lib/focus-search';
import { SearchField } from '@/components/shell/search-field';
import { SearchDialog } from '@/components/shell/search-dialog';
import { ToolNotice } from '@/components/shell/tool-notice';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Linger } from '@/components/ui/linger';
import { AppBar, AppColumn, AppFrame, AppMain, Breadcrumb, Logo } from '@/components/ui/sidebar';
import { OpenSearchContext } from '@/hooks/use-open-search';
import { useAppShortcut } from '@/hooks/use-app-shortcut';
import { ShortcutSheet } from '@/components/shell/shortcut-sheet';
import { useTheme } from '@/hooks/use-theme';
import { shellSizeFor, useWorkspaceSize, type WorkspaceSize } from '@/hooks/use-workspace-size';
import { PAGE_PATHS, isPageLabel } from '@/lib/app-routes';
import { GROUPS } from '@/lib/catalog';
import { noticeTime } from '@/lib/notice-time';
import { useShellStore } from '@/stores/shell';
import { t } from '@/lib/language';

type AppShellProps = {
    groupId?: string;
    toolId?: string;
    toolName: string;
    page?: string;
    bare?: boolean;
    rail?: boolean;
    onTool?: (toolId: string, groupId: string) => void;
    overlay?: (size: WorkspaceSize, openSearch: (query?: string) => void) => ReactNode;
    children:
        ReactNode | ((size: WorkspaceSize, openSearch: (query?: string) => void) => ReactNode);
};

export function AppShell({
    groupId = '',
    toolId,
    toolName,
    page,
    bare,
    rail,
    onTool,
    overlay,
    children,
}: AppShellProps) {
    const overrides = useShortcutBindings();
    const searchKeys = overrides['Search everything']?.[0]?.join('') ?? '⌘K';
    const navigate = useNavigate();
    const openTool =
        onTool ?? ((id: string) => void navigate({ to: '/tools/$toolId', params: { toolId: id } }));
    const openPage = (label: string) => {
        setDrawer(false);
        setSearch(false);
        if (isPageLabel(label)) void navigate({ href: PAGE_PATHS[label] });
    };
    const [ref, size, measured] = useWorkspaceSize<HTMLDivElement>(shellSizeFor);
    const { theme, cycle } = useTheme();
    const collapsed = useShellStore((state) => state.collapsed);
    const setCollapsed = useShellStore((state) => state.setCollapsed);
    const [moved, setMoved] = useState(false);
    const toggleCollapsed = () => {
        setMoved(true);
        setCollapsed(!collapsed);
    };
    const folded = Boolean(rail) || collapsed;
    const [drawer, setDrawer] = useState(false);
    const favouritesOpen = useShellStore((state) => state.favouritesOpen);
    const setFavouritesOpen = useShellStore((state) => state.setFavouritesOpen);
    const [search, setSearch] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [contextMenu, setContextMenu] = useState<ContextTarget | null>(null);
    const [menuNote, setMenuNote] = useState<{
        title: string;
        detail?: string;
        failed?: boolean;
        at: number;
    } | null>(null);
    useEffect(() => {
        if (!menuNote) return;
        const timer = setTimeout(() => setMenuNote(null), noticeTime(menuNote.failed));
        return () => clearTimeout(timer);
    }, [menuNote]);
    const voiceTrigger = useRef<() => void>(null);
    const openSearch = (query = '') => {
        setSearchQuery(query);
        setSearch(true);
    };
    const [shortcuts, setShortcuts] = useState(false);
    useAppShortcut('Show this list', () => setShortcuts(true));
    useAppShortcut('Switch theme', () => cycle());
    useAppShortcut('Show or hide the sidebar', () => {
        if (size === 'desktop' && !rail) toggleCollapsed();
        else setDrawer(!drawer);
    });
    useAppShortcut('Command palette', () => openSearch());
    const openSearchOrVoice = (query = '', voice = false) => {
        if (voice) {
            setSearch(true);
            voiceTrigger.current?.();
        } else openSearch(query);
    };
    const [level, setLevel] = useState<'home' | 'group'>(groupId ? 'group' : 'home');
    const [shownGroup, setShownGroup] = useState(groupId);
    const [currentGroup, setCurrentGroup] = useState(groupId);
    if (groupId !== currentGroup) {
        setCurrentGroup(groupId);
        setShownGroup(groupId);
        setLevel(groupId ? 'group' : 'home');
    }

    useEffect(() => {
        const open = (event: KeyboardEvent) => {
            if (event.defaultPrevented || event.isComposing) return;
            if (
                !event.ctrlKey &&
                !event.metaKey &&
                !event.altKey &&
                event.target instanceof HTMLElement &&
                (event.target.isContentEditable || event.target.closest('input,textarea,select'))
            )
                return;
            if (pressedKeys(event).join('') === searchKeys) {
                event.preventDefault();
                if (focusSearchBox()) return;
                setSearchQuery('');
                setSearch(true);
            }
        };
        window.addEventListener('keydown', open);
        return () => window.removeEventListener('keydown', open);
    }, [searchKeys]);

    const sidebar = (mode: 'open' | 'rail' | 'drawer') => (
        <AppSidebar
            mode={mode}
            animate={moved}
            level={level}
            groupId={shownGroup}
            toolId={toolId}
            page={page}
            theme={theme}
            onLevel={(next, id) => {
                setLevel(next);
                if (id) setShownGroup(id);
            }}
            onTool={(id, group) => {
                setDrawer(false);
                openTool(id, group);
            }}
            onSearch={() => {
                setDrawer(false);
                setSearch(true);
            }}
            onToggle={() => (rail ? setDrawer(true) : toggleCollapsed())}
            onClose={() => setDrawer(false)}
            onTheme={cycle}
            onPage={(label) => {
                if (mode === 'rail') setCollapsed(true);
                openPage(label);
            }}
            onKeepRail={() => setCollapsed(true)}
            favouritesOpen={favouritesOpen}
            onFavourites={setFavouritesOpen}
        />
    );

    const menu = (
        <Button
            variant="ghost"
            size="icon"
            aria-label={t('Open the tools menu')}
            onClick={() => setDrawer(true)}
        >
            <HugeiconsIcon icon={Menu01Icon} />
        </Button>
    );
    const phone = size === 'phone';
    const groupLabel = GROUPS.find((group) => group.id === groupId)?.label;
    const chrome = !bare;

    return (
        <OpenSearchContext.Provider value={openSearchOrVoice}>
            <AppFrame
                ref={ref}
                measured={measured}
                onContextMenu={
                    overlay
                        ? undefined
                        : (event) => {
                              if (event.shiftKey) return;
                              event.preventDefault();
                              setContextMenu(contextTarget(event));
                          }
                }
            >
                {chrome && size === 'desktop' ? sidebar(folded ? 'rail' : 'open') : null}
                <AppColumn>
                    {!chrome || size === 'desktop' ? null : (
                        <AppBar>
                            {phone ? null : menu}
                            <Logo />
                            {phone ? null : (
                                <Breadcrumb
                                    parent={groupLabel === toolName ? undefined : groupLabel}
                                    current={toolName}
                                />
                            )}
                            <SearchField
                                placement="bar"
                                label="Search tools and pages"
                                placeholder={phone ? t('Search') : t('Search tools and pages')}
                                onTool={openTool}
                                onPage={openPage}
                            />
                            {phone ? menu : null}
                            {phone || page !== undefined ? null : (
                                <Button variant="ghost" onClick={() => openPage('Library')}>
                                    <HugeiconsIcon icon={BookOpen01Icon} />
                                    {t('Library')}
                                </Button>
                            )}
                        </AppBar>
                    )}
                    <AppMain>
                        {typeof children === 'function' ? children(size, openSearch) : children}
                    </AppMain>
                </AppColumn>
                {overlay?.(size, openSearch)}
                {contextMenu ? (
                    <AppContextMenu
                        target={contextMenu}
                        size={size}
                        toolId={toolId}
                        openSearch={openSearch}
                        onNotice={(title, detail, failed) =>
                            setMenuNote((current) => ({
                                title,
                                detail,
                                failed,
                                at: (current?.at ?? 0) + 1,
                            }))
                        }
                        onClose={() => setContextMenu(null)}
                    />
                ) : null}
                <Linger>
                    {menuNote ? (
                        <ToolNotice
                            key={menuNote.at}
                            title={menuNote.title}
                            detail={menuNote.detail}
                            failed={menuNote.failed}
                            phone={phone}
                            onDismiss={() => setMenuNote(null)}
                        />
                    ) : null}
                </Linger>
                <ShortcutSheet
                    open={shortcuts}
                    phone={size === 'phone'}
                    onClose={() => setShortcuts(false)}
                />
                <Dialog open={drawer} onOpenChange={setDrawer}>
                    <DialogContent
                        placement={phone ? 'right' : 'left'}
                        showCloseButton={false}
                        aria-describedby={undefined}
                    >
                        <DialogTitle hidden>{t('Tools menu')}</DialogTitle>
                        {sidebar('drawer')}
                    </DialogContent>
                </Dialog>
                <SearchDialog
                    voiceTrigger={voiceTrigger}
                    key={searchQuery}
                    initialQuery={searchQuery}
                    open={search}
                    phone={phone}
                    onOpenChange={setSearch}
                    onTool={openTool}
                    onPage={openPage}
                />
            </AppFrame>
        </OpenSearchContext.Provider>
    );
}
