import {
    Bookmark01Icon,
    Clock01Icon,
    FolderLibraryIcon,
    Link01Icon,
    Search01Icon,
    Wrench01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { taskLink } from '@/features/json/tasks/registry';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useMemo, useRef, useState } from 'react';

import { useNow } from '@/hooks/use-now';
import { toast } from 'sonner';

import { SiteFooter } from '@/components/layout/site-footer';
import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { TASK_IDS, type TaskId } from '@/features/json/tasks/registry';
import { revokeShare } from '@/features/share/share.functions';
import { useStorageUsage } from '@/hooks/use-storage-usage';

import { toolLabel } from '../format';
import { useLinkStats } from '../hooks/use-link-stats';
import type { LibraryTab, OwnedLink, RecentItem, SavedItem } from '../model';
import { loadIntoWorkspace } from '../open-in-workspace';
import { useLibrary } from '../use-library';
import { type ConfirmRequest, ConfirmDialog } from './confirm-delete-dialog';
import { ItemRow, LinkRow } from './library-row';
import { LibraryStats } from './library-stats';

type Sort = 'new' | 'old' | 'name';
type LinkState = 'live' | 'expired' | 'revoked';

const TABS: { value: LibraryTab; label: string; icon: IconSvgElement }[] = [
    { value: 'saved', label: 'Saved', icon: Bookmark01Icon },
    { value: 'shared', label: 'Shared links', icon: Link01Icon },
    { value: 'recent', label: 'Recent', icon: Clock01Icon },
];
const HELP: Record<LibraryTab, string> = {
    saved: 'Things you saved with the Save button. Open one to continue where you left off.',
    shared: 'Read-only links you created. Revoke a link to stop anyone from opening it.',
    recent: 'Your last few inputs in any tool, kept automatically on this device for 7 days.',
};
const isTab = (h: string): h is LibraryTab => h === 'saved' || h === 'shared' || h === 'recent';
const reducedMotion = () =>
    typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Fold a row away (height, padding and a small slide) before it leaves the list. */
function foldRow(id: string): number {
    const row = document.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]`);
    if (!row || reducedMotion()) return 0;
    row.style.overflow = 'hidden';
    row.animate(
        [
            { opacity: 1, height: `${row.offsetHeight}px`, transform: 'none' },
            {
                opacity: 0,
                height: '0px',
                marginTop: '0px',
                paddingTop: '0px',
                paddingBottom: '0px',
                transform: 'translateX(-12px)',
            },
        ],
        { duration: 260, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' },
    );
    return 240;
}

export function LibraryPage() {
    const lib = useLibrary();
    const navigate = useNavigate();
    const hash = useLocation({ select: (l) => l.hash });
    const revoke = useServerFn(revokeShare);
    const search = useRef<HTMLInputElement>(null);
    const list = useRef<HTMLUListElement>(null);

    const [tab, setTab] = useState<LibraryTab>(() => (isTab(hash) ? hash : 'saved'));
    // Global search can deep-link here with a search already filled in: /library?q=…#saved
    const [query, setQuery] = useState(() =>
        typeof window === 'undefined'
            ? ''
            : (new URLSearchParams(window.location.search).get('q') ?? ''),
    );
    const [toolChoice, setTool] = useState<TaskId | 'all'>('all');
    const [sort, setSort] = useState<Sort>('new');
    const [confirm, setConfirm] = useState<(ConfirmRequest & { run: () => void }) | null>(null);
    const bytes = useStorageUsage();
    // The page renders only in the browser (ssr: false), so the address is always there
    const host = window.location.host;

    // A #saved / #shared / #recent link (e.g. from ⌘K) switches the tab, while rendering
    const [seenHash, setSeenHash] = useState(hash);
    if (hash !== seenHash) {
        setSeenHash(hash);
        if (isTab(hash)) setTab(hash);
    }

    // Rows cascade in on load and when switching tabs (attribute removed once they've arrived)
    const cascade = () => {
        const el = list.current;
        if (!el) return;
        el.setAttribute('data-cascade', '');
        window.clearTimeout(Number(el.dataset.cascadeTimer));
        el.dataset.cascadeTimer = String(
            window.setTimeout(() => el.removeAttribute('data-cascade'), 700),
        );
    };
    useEffect(cascade, []);
    const switchTab = (t: LibraryTab) => {
        if (t !== tab) cascade();
        setTab(t);
        history.replaceState(null, '', `#${t}`);
    };

    // F focuses the search (when not typing somewhere else)
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            const typing =
                /INPUT|TEXTAREA|SELECT/.test(
                    (document.activeElement as HTMLElement | null)?.tagName ?? '',
                ) || (document.activeElement as HTMLElement | null)?.isContentEditable;
            if (e.key.toLowerCase() === 'f' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
                e.preventDefault();
                search.current?.focus();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, []);

    const now = useNow();
    const stats = useLinkStats(useMemo(() => lib.links.map((l) => l.code), [lib.links]));
    const linkState = (l: OwnedLink): LinkState =>
        l.revoked
            ? 'revoked'
            : (stats?.get(l.code)?.state ??
              (l.expiresAt && l.expiresAt < now ? 'expired' : 'live'));
    const viewsOf = (l: OwnedLink) => (stats ? (stats.get(l.code)?.views ?? 0) : null);

    // Tool filter: only tasks that actually have items, with counts
    const toolCounts = useMemo(() => {
        const m = new Map<TaskId, number>();
        [...lib.saved, ...lib.links, ...lib.recent].forEach((x) =>
            m.set(x.task, (m.get(x.task) ?? 0) + 1),
        );
        return m;
    }, [lib.saved, lib.links, lib.recent]);
    const tools = TASK_IDS.filter((t) => toolCounts.has(t));
    // If the chosen tool has no items left (all deleted), the filter is back to "All tools"
    const tool = toolChoice !== 'all' && !toolCounts.has(toolChoice) ? 'all' : toolChoice;

    const q = query.trim().toLowerCase();
    const matches = (task: TaskId, ...text: (string | null | undefined)[]) =>
        (tool === 'all' || task === tool) &&
        (!q || [...text, toolLabel(task)].join(' ').toLowerCase().includes(q));
    const order = <T extends { createdAt: number }>(items: T[], name: (x: T) => string) =>
        [...items].sort((a, b) =>
            sort === 'old'
                ? a.createdAt - b.createdAt
                : sort === 'name'
                  ? name(a).localeCompare(name(b))
                  : b.createdAt - a.createdAt,
        );

    const open = (item: SavedItem | RecentItem) => {
        loadIntoWorkspace(item);
        navigate(taskLink(item.task));
    };

    const askDelete = (kind: 'saved' | 'recent', item: SavedItem | RecentItem) => {
        const name = kind === 'saved' ? `“${(item as SavedItem).title}”` : 'this item';
        setConfirm({
            title: `Delete ${name}?`,
            body: `It will be removed from ${kind === 'saved' ? 'Saved' : 'Recent'}.`,
            okLabel: 'Delete',
            run: () => {
                window.setTimeout(() => {
                    const setter = (kind === 'saved' ? lib.setSaved : lib.setRecent) as (
                        fn: (l: (SavedItem | RecentItem)[]) => (SavedItem | RecentItem)[],
                    ) => void;
                    let index = -1;
                    setter((l) => {
                        index = l.findIndex((x) => x.id === item.id);
                        return l.filter((x) => x.id !== item.id);
                    });
                    const id = toast.info('Item deleted', {
                        action: {
                            label: 'Undo',
                            onClick: () => {
                                setter((l) =>
                                    l.some((x) => x.id === item.id)
                                        ? l
                                        : [
                                              ...l.slice(0, Math.max(0, index)),
                                              item,
                                              ...l.slice(Math.max(0, index)),
                                          ],
                                );
                                toast.dismiss(id);
                            },
                        },
                    });
                }, foldRow(item.id));
            },
        });
    };

    const askRevoke = (l: OwnedLink) =>
        setConfirm({
            title: 'Revoke this link?',
            body: 'Anyone who has it will no longer be able to open it. This can’t be undone.',
            okLabel: 'Revoke link',
            run: async () => {
                try {
                    await revoke({ data: { code: l.code, ownerToken: l.ownerToken } });
                    lib.setLinks((list) =>
                        list.map((x) => (x.code === l.code ? { ...x, revoked: true } : x)),
                    );
                    toast.success('Link revoked');
                } catch (e) {
                    toast.error(e instanceof Error ? e.message : 'Couldn’t revoke the link');
                }
            },
        });

    const keep = (r: RecentItem) => {
        lib.save({
            title: `${toolLabel(r.task)} · kept from recent`,
            task: r.task,
            content: r.content,
            contentB: r.contentB,
        });
        toast.success('Saved to your library', {
            action: { label: 'View', onClick: () => switchTab('saved') },
        });
    };

    const counts: Record<LibraryTab, number> = {
        saved: lib.saved.length,
        shared: lib.links.length,
        recent: lib.recent.length,
    };
    const rows = (() => {
        if (tab === 'saved')
            return order(
                lib.saved.filter((s) => matches(s.task, s.title, s.content)),
                (s) => s.title,
            ).map((s) => (
                <ItemRow
                    key={s.id}
                    kind="saved"
                    item={s}
                    onOpen={() => open(s)}
                    onDelete={() => askDelete('saved', s)}
                />
            ));
        if (tab === 'recent')
            return order(
                lib.recent.filter((r) => matches(r.task, r.content)),
                (r) => r.content,
            ).map((r) => (
                <ItemRow
                    key={r.id}
                    kind="recent"
                    item={r}
                    onOpen={() => open(r)}
                    onKeep={() => keep(r)}
                    onDelete={() => askDelete('recent', r)}
                />
            ));
        return order(
            lib.links.filter((l) => matches(l.task, l.title, l.code)),
            (l) => l.title || l.code,
        ).map((l) => (
            <LinkRow
                key={l.code}
                link={l}
                url={`${window.location.origin}/${l.code}`}
                host={host}
                state={linkState(l)}
                views={viewsOf(l)}
                onRevoke={() => askRevoke(l)}
                onRemove={() => {
                    lib.setLinks((list) => list.filter((x) => x.code !== l.code));
                    toast.success('Removed from the list');
                }}
            />
        ));
    })();

    const filterWord = query.trim() || (tool !== 'all' ? toolLabel(tool) : '');
    const emptyIcon = filterWord ? Search01Icon : TABS.find((t) => t.value === tab)!.icon;

    return (
        <main id="main" className="min-h-0 flex-1 overflow-y-auto">
            <div data-enter-group className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
                <div className="mb-6 flex items-start gap-4">
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-200 ring-inset dark:bg-brand-500/10 dark:text-brand-400 dark:ring-brand-500/30">
                        <HugeiconsIcon icon={FolderLibraryIcon} size={24} />
                    </span>
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                            My library
                        </h1>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                            Saved, shared and recent work from every tool. Stored on this device
                            only.
                        </p>
                    </div>
                </div>

                <LibraryStats
                    saved={lib.saved}
                    links={lib.links.map((l) => ({
                        title: l.title,
                        live: linkState(l) === 'live',
                        expiresAt: l.expiresAt,
                        views: viewsOf(l),
                    }))}
                    storageBytes={bytes}
                />

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <Segmented
                        variant="library"
                        ariaLabel="Library sections"
                        items={TABS.map((t) => ({
                            value: t.value,
                            label: t.label,
                            icon: <HugeiconsIcon icon={t.icon} size={14} />,
                            count: counts[t.value],
                        }))}
                        value={tab}
                        onChange={switchTab}
                    />
                    <div className="flex flex-1 gap-2 sm:justify-end">
                        <label className="relative flex-1 sm:max-w-xs">
                            <span className="sr-only">Search the library</span>
                            <HugeiconsIcon
                                icon={Search01Icon}
                                size={16}
                                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                            />
                            <input
                                ref={search}
                                type="search"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Search by name or content"
                                className="h-10 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-9 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-900"
                            />
                        </label>
                        <Select value={tool} onValueChange={(v) => setTool(v as TaskId | 'all')}>
                            <SelectTrigger aria-label="Tool" className="min-w-40">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All tools</SelectItem>
                                {tools.map((t) => (
                                    <SelectItem key={t} value={t}>
                                        {toolLabel(t)} ({toolCounts.get(t)})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select value={sort} onValueChange={(v) => setSort(v as Sort)}>
                            <SelectTrigger aria-label="Sort" className="min-w-[8.5rem]">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="new">Newest first</SelectItem>
                                <SelectItem value="old">Oldest first</SelectItem>
                                <SelectItem value="name">Name A–Z</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>
                </div>
                <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{HELP[tab]}</p>

                <ul ref={list} className="lib-list mt-3 space-y-2" aria-live="polite">
                    {rows.length ? (
                        rows
                    ) : (
                        <li className="rounded-xl border border-dashed border-slate-300 px-6 py-14 text-center dark:border-white/15">
                            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
                                <HugeiconsIcon icon={emptyIcon} size={20} />
                            </span>
                            <p className="mt-3 font-semibold text-slate-900 dark:text-white">
                                {filterWord
                                    ? `Nothing matches “${filterWord}”`
                                    : `No ${tab === 'shared' ? 'shared links' : tab === 'recent' ? 'recent work' : 'saved items'} yet`}
                            </p>
                            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                {filterWord
                                    ? 'Try a different word, or set the tool filter back to “All tools”.'
                                    : tab === 'shared'
                                      ? 'Use Share on any result to create a read-only link.'
                                      : 'Use Save on any result in the workspace and it will show up here.'}
                            </p>
                            <Button asChild className="mt-5 h-9 gap-2 px-4 text-sm">
                                <Link
                                    to="/tools/$tool/$task"
                                    params={{ tool: 'json', task: 'format' }}
                                >
                                    <HugeiconsIcon icon={Wrench01Icon} size={14} />
                                    Go to the workspace
                                </Link>
                            </Button>
                        </li>
                    )}
                </ul>
            </div>
            <SiteFooter />
            <ConfirmDialog
                request={confirm}
                onCancel={() => setConfirm(null)}
                onConfirm={() => {
                    confirm?.run();
                    setConfirm(null);
                }}
            />
        </main>
    );
}
