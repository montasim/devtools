import {
    ApiIcon,
    Bookmark01Icon,
    Cancel01Icon,
    ChartBarLineIcon,
    Clock01Icon,
    Delete02Icon,
    Download04Icon,
    Link01Icon,
    Search01Icon,
    Share08Icon,
    Wrench01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Link, useLocation, useNavigate } from '@tanstack/react-router';
import { taskLink } from '@/features/json/tasks/registry';
import { useServerFn } from '@tanstack/react-start';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import { useNow } from '@/hooks/use-now';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { TASK_IDS, type TaskId } from '@/features/json/tasks/registry';
import { revokeShare } from '@/features/share/share.functions';
import { useMakeLink } from '@/features/share/use-make-link';
import { useCopy } from '@/hooks/use-copy';
import { saveFile } from '@/lib/download';
import { useStorageUsage } from '@/hooks/use-storage-usage';
import { cn } from '@/lib/utils';

import { fmtBytes, toolLabel } from '../format';
import { useLinkStats } from '../hooks/use-link-stats';
import { type LibraryTab, type OwnedLink, type RecentItem, type SavedItem } from '../model';
import { loadIntoWorkspace } from '../open-in-workspace';
import { useLibrary } from '../use-library';
import { type ConfirmRequest, ConfirmDialog } from './confirm-delete-dialog';
import { EmptyArt } from '@/features/api/components/page-art';
import { useMeaningMatches } from '@/features/ai/use-meaning-matches';
import { LibraryApiView } from './library-api-view';
import { LibraryPreview } from './library-preview';
import { LibraryStatsView } from './library-stats-view';
import { ItemRow, LinkRow } from './library-row';

type Sort = 'new' | 'old' | 'name';
type LinkState = 'live' | 'expired' | 'revoked';

/** The tabs: three lists, then the numbers behind them. */
type View = LibraryTab | 'stats' | 'api';
const TABS: { value: View; label: string; icon: IconSvgElement }[] = [
    { value: 'saved', label: 'Saved', icon: Bookmark01Icon },
    { value: 'shared', label: 'Shared links', icon: Link01Icon },
    { value: 'recent', label: 'Recent', icon: Clock01Icon },
    { value: 'stats', label: 'Stats', icon: ChartBarLineIcon },
    { value: 'api', label: 'API', icon: ApiIcon },
];
const DAY = 86_400_000;
const isTab = (h: string): h is View =>
    h === 'saved' || h === 'shared' || h === 'recent' || h === 'stats' || h === 'api';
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
    const makeLink = useMakeLink();
    const { copy } = useCopy();
    const search = useRef<HTMLInputElement>(null);
    const list = useRef<HTMLUListElement>(null);

    const [tab, setTab] = useState<View>(() => (isTab(hash) ? hash : 'saved'));
    // Global search can deep-link here with a search already filled in: /library?q=…#saved
    const [query, setQuery] = useState(() =>
        typeof window === 'undefined'
            ? ''
            : (new URLSearchParams(window.location.search).get('q') ?? ''),
    );
    const [toolChoice, setTool] = useState<TaskId | 'all'>('all');
    const [sort, setSort] = useState<Sort>('new');
    // Rows picked for a bulk delete (ids, or codes for links); cleared when the tab changes
    const [picked, setPicked] = useState<Set<string>>(() => new Set());
    const pick = (id: string, on: boolean) =>
        setPicked((p) => {
            const n = new Set(p);
            if (on) n.add(id);
            else n.delete(id);
            return n;
        });
    // The item previewed beside the list on wide screens
    const [focused, setFocused] = useState<string>();
    const select = (item: SavedItem | RecentItem) =>
        matchMedia('(min-width: 80rem)').matches ? setFocused(item.id) : open(item);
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
    const switchTab = (t: View) => {
        if (t !== tab) {
            cascade();
            setPicked(new Set());
        }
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

    // With the search model on this device, items close in meaning match too ("billing" → an invoice)
    const meaningItems = useMemo(
        () => [
            ...lib.saved.map((x) => ({
                id: x.id,
                text: `${toolLabel(x.task)}: ${x.title} ${x.content.slice(0, 400)}`,
            })),
            ...lib.recent.map((x) => ({
                id: x.id,
                text: `${toolLabel(x.task)}: ${x.content.slice(0, 400)}`,
            })),
            ...lib.links.map((x) => ({ id: x.code, text: `${toolLabel(x.task)}: ${x.title}` })),
        ],
        [lib.saved, lib.recent, lib.links],
    );
    const byMeaning = useMeaningMatches(query, meaningItems);
    const q = query.trim().toLowerCase();
    const matches = (task: TaskId, id: string, ...text: (string | null | undefined)[]) =>
        (tool === 'all' || task === tool) &&
        (!q || byMeaning.has(id) || [...text, toolLabel(task)].join(' ').toLowerCase().includes(q));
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

    const counts: Record<View, number | null> = {
        stats: null,
        api: null,
        saved: lib.saved.length,
        shared: lib.links.length,
        recent: lib.recent.length,
    };

    // The numbers that used to be tiles, each next to what it is about
    const savedWeek = lib.saved.filter((x) => x.createdAt >= now - 7 * DAY).length;
    const live = lib.links.filter((l) => linkState(l) === 'live');
    const soon = live.filter((l) => l.expiresAt != null && l.expiresAt - now < DAY).length;
    const viewsLoaded = stats != null;
    const views = lib.links.reduce((n, l) => n + (viewsOf(l) ?? 0), 0);

    /** Rows in labelled groups: by day (Saved, Recent) or by state (Shared); A–Z is one group. */
    // Ids of the rows on screen (after search and filter): what Select all and Delete act on
    const visible: string[] = [];
    const groups: { label: string; rows: ReactNode[] }[] = (() => {
        const byDay = <T extends { createdAt: number }>(items: T[], row: (x: T) => ReactNode) => {
            if (sort === 'name') return [{ label: '', rows: items.map(row) }];
            const out = new Map<string, ReactNode[]>();
            items.forEach((x) => {
                const k = dayGroup(x.createdAt, now);
                out.set(k, [...(out.get(k) ?? []), row(x)]);
            });
            return [...out].map(([label, rows]) => ({ label, rows }));
        };
        if (tab === 'saved')
            return byDay(
                order(
                    lib.saved.filter((s) => matches(s.task, s.id, s.title, s.content)),
                    (s) => s.title,
                ),
                (s) => (
                    <ItemRow
                        key={(visible.push(s.id), s.id)}
                        kind="saved"
                        item={s}
                        picked={picked.has(s.id)}
                        onPick={(on) => pick(s.id, on)}
                        onOpen={() => open(s)}
                        onSelect={() => select(s)}
                        selected={focused === s.id}
                        onDelete={() => askDelete('saved', s)}
                    />
                ),
            );
        if (tab === 'recent')
            return byDay(
                order(
                    lib.recent.filter((r) => matches(r.task, r.id, r.content)),
                    (r) => r.content,
                ),
                (r) => (
                    <ItemRow
                        key={(visible.push(r.id), r.id)}
                        kind="recent"
                        item={r}
                        picked={picked.has(r.id)}
                        onPick={(on) => pick(r.id, on)}
                        onOpen={() => open(r)}
                        onSelect={() => select(r)}
                        selected={focused === r.id}
                        onKeep={() => keep(r)}
                        onDelete={() => askDelete('recent', r)}
                    />
                ),
            );
        const links = order(
            lib.links.filter((l) => matches(l.task, l.code, l.title, l.code)),
            (l) => l.title || l.code,
        );
        const row = (l: OwnedLink) => (
            <LinkRow
                key={(visible.push(l.code), l.code)}
                link={l}
                picked={picked.has(l.code)}
                onPick={(on) => pick(l.code, on)}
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
        );
        return [
            { label: 'Live', rows: links.filter((l) => linkState(l) === 'live').map(row) },
            { label: 'Ended', rows: links.filter((l) => linkState(l) !== 'live').map(row) },
        ].filter((g) => g.rows.length);
    })();
    const shown = groups.reduce((n, g) => n + g.rows.length, 0);
    const sel = visible.filter((id) => picked.has(id));
    const allPicked = sel.length > 0 && sel.length === visible.length;
    const items = (n: number) => `${n} ${tab === 'shared' ? 'link' : 'item'}${n === 1 ? '' : 's'}`;

    /** Saved or Recent items by id (what Share and Export act on). */
    const itemsOf = (ids: readonly string[]) =>
        (tab === 'saved' ? lib.saved : lib.recent).filter((i) => ids.includes(i.id));

    /** A 7-day link for each item, copied (one per line); the links join Shared links. */
    const shareItems = async (list: (SavedItem | RecentItem)[]) => {
        const usable = list.filter((i) => i.content.trim());
        if (!usable.length) return toast.error('Nothing to share: these items have no content');
        try {
            const made = await Promise.all(
                usable.slice(0, 20).map((i) =>
                    makeLink({
                        task: i.task,
                        title: 'title' in i ? i.title : undefined,
                        content: i.content,
                        contentB: i.contentB,
                        expiry: '7d',
                    }),
                ),
            );
            copy(
                made.map((m) => m.url).join('\n'),
                made.length === 1 ? 'Link copied' : `${made.length} links copied`,
            );
        } catch (error) {
            toast.error((error as Error).message || 'Couldn’t create the link');
        }
    };

    /** The picked items as one JSON file, the same shape My library keeps. */
    const exportItems = (list: (SavedItem | RecentItem)[]) =>
        saveFile(
            JSON.stringify({ exported: new Date().toISOString(), items: list }, null, 2),
            `devtools-library-${tab}.json`,
            'application/json',
        );

    /** Delete what is picked: Saved and Recent can be undone; links are revoked (if live) first. */
    const deleteSelected = () => {
        const ids = new Set(sel);
        if (tab === 'shared') {
            const chosen = lib.links.filter((l) => ids.has(l.code));
            const liveOnes = chosen.filter((l) => linkState(l) === 'live');
            setConfirm({
                title: `Delete ${items(chosen.length)}?`,
                body: liveOnes.length
                    ? `${liveOnes.length} still live will be revoked first, so nobody can open them any more. This can’t be undone.`
                    : 'They will be removed from this list.',
                okLabel: 'Delete',
                run: async () => {
                    const results = await Promise.allSettled(
                        liveOnes.map((l) =>
                            revoke({ data: { code: l.code, ownerToken: l.ownerToken } }),
                        ),
                    );
                    const failed = new Set(
                        liveOnes
                            .filter((_, i) => results[i].status === 'rejected')
                            .map((l) => l.code),
                    );
                    lib.setLinks((list) =>
                        list.filter((x) => !ids.has(x.code) || failed.has(x.code)),
                    );
                    setPicked(failed);
                    if (failed.size)
                        toast.error(
                            `Couldn’t revoke ${items(failed.size)}; they are still in the list`,
                        );
                    else toast.success(`Deleted ${items(chosen.length)}`);
                },
            });
            return;
        }
        const setter = (tab === 'saved' ? lib.setSaved : lib.setRecent) as (
            fn: (l: (SavedItem | RecentItem)[]) => (SavedItem | RecentItem)[],
        ) => void;
        setConfirm({
            title: `Delete ${items(ids.size)}?`,
            body: `They will be removed from ${tab === 'saved' ? 'Saved' : 'Recent'}. You can undo this straight after.`,
            okLabel: 'Delete',
            run: () => {
                let gone: (SavedItem | RecentItem)[] = [];
                setter((l) => {
                    gone = l.filter((x) => ids.has(x.id));
                    return l.filter((x) => !ids.has(x.id));
                });
                setPicked(new Set());
                const id = toast.info(`Deleted ${items(ids.size)}`, {
                    // Long enough to notice and undo a bigger delete
                    duration: 10_000,
                    action: {
                        label: 'Undo',
                        onClick: () => {
                            // Back in beside anything added since; the list sorts itself
                            setter((l) => [
                                ...gone.filter((x) => !l.some((y) => y.id === x.id)),
                                ...l,
                            ]);
                            toast.dismiss(id);
                        },
                    },
                });
            },
        });
    };

    const filterWord = query.trim() || (tool !== 'all' ? toolLabel(tool) : '');
    const current = TABS.find((t) => t.value === tab)!;
    const emptyIcon = filterWord ? Search01Icon : current.icon;

    const listTab = tab !== 'stats' && tab !== 'api';
    const focusedItem =
        tab === 'saved'
            ? lib.saved.find((x) => x.id === focused)
            : tab === 'recent'
              ? lib.recent.find((x) => x.id === focused)
              : undefined;
    const showPreview = tab === 'saved' || tab === 'recent';
    const NAV_ITEM =
        'flex h-8 w-full items-center gap-2 rounded-md px-2.5 text-left text-[13px] text-ink hover:bg-surface-2 aria-[current=true]:bg-brand-soft aria-[current=true]:font-medium aria-[current=true]:text-brand-ink';

    return (
        <main id="main" className="flex min-h-0 flex-1 flex-col">
            <div
                data-enter-group
                className={cn(
                    'grid min-h-0 flex-1 lg:grid-cols-[13.5rem_minmax(0,1fr)]',
                    showPreview && 'xl:grid-cols-[13.5rem_minmax(0,1fr)_24rem]',
                )}
            >
                {/* Sections, then the tools used as filters, then what this browser holds */}
                <aside
                    data-enter
                    aria-label="Library sections"
                    className="flex min-h-0 flex-col border-r border-line bg-surface max-lg:hidden"
                >
                    <nav className="grid gap-0.5 p-2">
                        {TABS.map((t) => (
                            <button
                                key={t.value}
                                type="button"
                                aria-current={t.value === tab}
                                onClick={() => switchTab(t.value)}
                                className={NAV_ITEM}
                            >
                                <HugeiconsIcon icon={t.icon} size={15} />
                                <span className="flex-1">{t.label}</span>
                                {counts[t.value] != null && (
                                    <span className="text-xs text-subtle tabular-nums">
                                        {counts[t.value]}
                                    </span>
                                )}
                            </button>
                        ))}
                    </nav>
                    {listTab && tools.length > 0 && (
                        <div className="min-h-0 flex-1 overflow-y-auto border-t border-line p-2">
                            <p className="px-2.5 pt-1 pb-1.5 text-[11px] font-semibold tracking-wide text-subtle uppercase">
                                Tools
                            </p>
                            <button
                                type="button"
                                aria-current={tool === 'all'}
                                onClick={() => setTool('all')}
                                className={NAV_ITEM}
                            >
                                <span className="flex-1">All tools</span>
                            </button>
                            {tools.map((t) => (
                                <button
                                    key={t}
                                    type="button"
                                    aria-current={tool === t}
                                    onClick={() => setTool(t)}
                                    className={NAV_ITEM}
                                >
                                    <span className="flex-1 truncate">{toolLabel(t)}</span>
                                    <span className="text-xs text-subtle tabular-nums">
                                        {toolCounts.get(t)}
                                    </span>
                                </button>
                            ))}
                        </div>
                    )}
                    <div className="mt-auto grid gap-1.5 border-t border-line p-3 text-xs text-subtle">
                        <span>Stored in this browser</span>
                        <span className="h-1.5 overflow-hidden rounded-full bg-surface-2">
                            <span
                                className="block h-full rounded-full bg-brand"
                                style={{
                                    width: `${Math.min(100, (bytes / (5 * 1024 * 1024)) * 100)}%`,
                                }}
                            />
                        </span>
                        <span className="tabular-nums">{fmtBytes(bytes)} of about 5 MB</span>
                    </div>
                </aside>
                <section
                    data-enter
                    aria-label="Library"
                    className="flex min-h-0 min-w-0 flex-col bg-surface"
                >
                    {/* Search and filters for the list tabs; Stats and API have nothing to filter */}
                    {listTab && (
                        <div className="flex flex-wrap gap-2 border-b border-line p-2.5">
                            <label className="relative min-w-0 flex-1 max-sm:basis-full sm:w-56 sm:flex-none">
                                <span className="sr-only">Search the library</span>
                                <HugeiconsIcon
                                    icon={Search01Icon}
                                    size={14}
                                    className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
                                />
                                <input
                                    ref={search}
                                    type="search"
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    placeholder="Search name or content"
                                    title="Search (F)"
                                    className="h-8 w-full rounded-lg border border-slate-200 bg-white pr-3 pl-8 text-sm focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 focus:outline-none dark:border-white/10 dark:bg-zinc-900"
                                />
                            </label>
                            <Select
                                value={tool}
                                onValueChange={(v) => setTool(v as TaskId | 'all')}
                            >
                                <SelectTrigger
                                    aria-label="Tool"
                                    className="h-8 min-w-36 pr-9 pl-3 max-sm:flex-1 lg:hidden"
                                >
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
                                <SelectTrigger
                                    aria-label="Sort"
                                    className="h-8 min-w-32 pr-9 pl-3 max-sm:flex-1"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="new">Newest first</SelectItem>
                                    <SelectItem value="old">Oldest first</SelectItem>
                                    <SelectItem value="name">Name A–Z</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    )}

                    <div className="min-h-0 flex-1 overflow-y-auto">
                        {/* Tablets and phones: the sections as tabs above the list */}
                        <div
                            role="tablist"
                            aria-label="Library sections"
                            className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line px-2 lg:hidden"
                        >
                            {TABS.map((t) => {
                                const on = t.value === tab;
                                return (
                                    <button
                                        key={t.value}
                                        type="button"
                                        role="tab"
                                        aria-selected={on}
                                        onClick={() => switchTab(t.value)}
                                        className={cn(
                                            'relative flex h-12 shrink-0 items-center gap-2 px-3 text-sm font-medium whitespace-nowrap focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500',
                                            on
                                                ? 'text-brand-700 after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded-full after:bg-brand-600 dark:text-brand-300 dark:after:bg-brand-400'
                                                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white',
                                        )}
                                    >
                                        <HugeiconsIcon
                                            icon={t.icon}
                                            size={16}
                                            className="max-sm:hidden"
                                        />
                                        {t.label}
                                        {counts[t.value] != null && (
                                            <span
                                                className={cn(
                                                    'rounded-full px-1.5 py-px text-[11px] tabular-nums',
                                                    on
                                                        ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                                                        : 'bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400',
                                                )}
                                            >
                                                {counts[t.value]}
                                            </span>
                                        )}
                                    </button>
                                );
                            })}
                        </div>
                        {tab === 'api' ? (
                            <LibraryApiView now={now} />
                        ) : tab === 'stats' ? (
                            <LibraryStatsView
                                items={[...lib.saved, ...lib.links, ...lib.recent]}
                                now={now}
                                saved={lib.saved.length}
                                savedWeek={savedWeek}
                                live={live.length}
                                soon={soon}
                                views={viewsLoaded ? views : null}
                                bytes={bytes}
                            />
                        ) : (
                            <>
                                {shown > 0 && (
                                    // Select all, how many are picked, and Delete for them
                                    <div className="flex h-11 items-center gap-3 border-b border-slate-200 px-4 text-sm dark:border-white/10">
                                        <Checkbox
                                            checked={allPicked}
                                            ref={(el: HTMLInputElement | null) => {
                                                if (el)
                                                    el.indeterminate = sel.length > 0 && !allPicked;
                                            }}
                                            onCheckedChange={(on) =>
                                                setPicked(
                                                    new Set(
                                                        on
                                                            ? [...picked, ...visible]
                                                            : [...picked].filter(
                                                                  (id) => !visible.includes(id),
                                                              ),
                                                    ),
                                                )
                                            }
                                            aria-label="Select all"
                                            className="size-4 cursor-pointer"
                                        />
                                        <span
                                            className={cn(
                                                'tabular-nums',
                                                sel.length
                                                    ? 'font-medium text-slate-900 dark:text-white'
                                                    : 'text-slate-500 dark:text-slate-400',
                                            )}
                                        >
                                            {sel.length
                                                ? `${sel.length} selected`
                                                : `Select all ${items(visible.length)}`}
                                        </span>
                                        {sel.length > 0 && (
                                            <Button
                                                variant="ghost"
                                                size="icon-sm"
                                                onClick={() => setPicked(new Set())}
                                                title="Clear selection"
                                                aria-label="Clear selection"
                                            >
                                                <HugeiconsIcon icon={Cancel01Icon} size={14} />
                                            </Button>
                                        )}
                                        <span className="flex-1" />
                                        {sel.length > 0 && tab !== 'shared' && (
                                            <>
                                                <Button
                                                    size="sm"
                                                    onClick={() => void shareItems(itemsOf(sel))}
                                                >
                                                    <HugeiconsIcon icon={Share08Icon} size={14} />
                                                    Share
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    onClick={() => exportItems(itemsOf(sel))}
                                                >
                                                    <HugeiconsIcon
                                                        icon={Download04Icon}
                                                        size={14}
                                                    />
                                                    Export
                                                </Button>
                                            </>
                                        )}
                                        {sel.length > 0 && (
                                            <button
                                                type="button"
                                                onClick={deleteSelected}
                                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 text-xs font-medium text-rose-600 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-rose-500 dark:border-rose-500/30 dark:bg-transparent dark:text-rose-400 dark:hover:bg-rose-500/10"
                                            >
                                                <HugeiconsIcon icon={Delete02Icon} size={14} />
                                                Delete {sel.length}
                                            </button>
                                        )}
                                    </div>
                                )}
                                <ul ref={list} className="lib-list" aria-live="polite">
                                    {shown ? (
                                        groups.flatMap((g) => [
                                            ...(g.label
                                                ? [
                                                      <li
                                                          key={`g-${g.label}`}
                                                          role="presentation"
                                                          className="flex items-center gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-1.5 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:border-white/5 dark:bg-white/[0.02] dark:text-slate-400"
                                                      >
                                                          {g.label}
                                                          <span className="font-normal tabular-nums">
                                                              {g.rows.length}
                                                          </span>
                                                      </li>,
                                                  ]
                                                : []),
                                            ...g.rows,
                                        ])
                                    ) : (
                                        <li className="px-6 py-12 text-center">
                                            {filterWord ? (
                                                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
                                                    <HugeiconsIcon icon={emptyIcon} size={20} />
                                                </span>
                                            ) : (
                                                <EmptyArt icon={current.icon} />
                                            )}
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
                                                      : tab === 'recent'
                                                        ? 'What you paste into a tool shows up here for a week.'
                                                        : 'Use Save on any result and it will show up here.'}
                                            </p>
                                            {!filterWord && (
                                                <Button
                                                    asChild
                                                    className="mt-5 h-9 gap-2 px-4 text-sm"
                                                >
                                                    <Link to="/" hash="tools">
                                                        <HugeiconsIcon
                                                            icon={Wrench01Icon}
                                                            size={14}
                                                        />
                                                        Browse the tools
                                                    </Link>
                                                </Button>
                                            )}
                                        </li>
                                    )}
                                </ul>
                            </>
                        )}
                    </div>
                </section>
                {showPreview && (
                    <aside
                        data-enter
                        aria-label="Preview"
                        className="min-h-0 border-l border-line bg-surface max-xl:hidden"
                    >
                        <LibraryPreview
                            item={focusedItem}
                            kind={tab === 'saved' ? 'saved' : 'recent'}
                            onOpen={() => focusedItem && open(focusedItem)}
                            onShare={() => focusedItem && void shareItems([focusedItem])}
                            onDelete={() =>
                                focusedItem &&
                                askDelete(tab === 'saved' ? 'saved' : 'recent', focusedItem)
                            }
                            onKeep={
                                tab === 'recent' && focusedItem
                                    ? () => keep(focusedItem as RecentItem)
                                    : undefined
                            }
                            onRename={
                                tab === 'saved' && focusedItem
                                    ? (title) =>
                                          lib.setSaved((l) =>
                                              l.map((x) =>
                                                  x.id === focusedItem.id ? { ...x, title } : x,
                                              ),
                                          )
                                    : undefined
                            }
                        />
                    </aside>
                )}
            </div>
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

/** "Today", "Yesterday", "This week", "Earlier": for grouping by when something was made. */
function dayGroup(ms: number, now: number) {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const t = start.getTime();
    if (ms >= t) return 'Today';
    if (ms >= t - DAY) return 'Yesterday';
    if (ms >= t - 6 * DAY) return 'This week';
    return 'Earlier';
}
