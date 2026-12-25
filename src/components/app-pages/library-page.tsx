import { useHydrated } from '@/hooks/use-hydrated';
import { useLibraryStore } from '@/stores/library';
import { useOpenLibraryItem } from '@/hooks/use-open-library-item';
import { LibraryPreview } from '@/components/app-pages/library-preview';
import { useSharedLinks } from '@/stores/shared-links';
import { shortRow, useShortLinks } from '@/stores/short-links';
import { useLinkStats } from '@/hooks/use-link-stats';
import { revokeShare } from '@/server/share.functions';
import { ConfirmButton } from '@/components/ui/confirm-button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Bookmark02Icon,
    Clock01Icon,
    Copy01Icon,
    Delete02Icon,
    Download04Icon,
    Edit02Icon,
    Link01Icon,
    LinkSquare02Icon,
    Search01Icon,
    Share08Icon,
    SquareLock02Icon,
    Unlink01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';

import {
    RECENT_ITEMS,
    SAVED_ITEMS,
    artOf,
    hueFor,
    iconFor,
    type LibraryItem,
    dayOf,
} from '@/components/app-pages/library-data';
import {
    SHARED_LINKS,
    SHORT_LINKS,
    sharedHref,
    type SharedLink,
    type ShortLink,
} from '@/components/app-pages/link-data';
import { AppShell } from '@/components/shell/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    KeepEmpty,
    KeepField,
    KeepHeading,
    KeepLayout,
    KeepListRow,
    KeepMenuField,
    KeepNavItem,
    KeepSectionLabel,
    KeepSelectionBar,
    KeepSkeleton,
    KeepStats,
    KeepText,
    KeepTextButton,
    KeepTileIcon,
} from '@/components/ui/keep';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ArtStage } from '@/components/ui/art-stage';
import { ToolArt } from '@/components/ui/tool-art';
import { foundIn, t } from '@/lib/language';

type View = 'saved' | 'recent' | 'shared' | 'short';

const VIEWS = [
    {
        id: 'saved',
        icon: Bookmark02Icon,
        label: 'Saved',
        short: 'Saved',
        noun: 'item',
        where: 'your saved items',
    },
    {
        id: 'recent',
        icon: Clock01Icon,
        label: 'Recent',
        short: 'Recent',
        noun: 'item',
        where: 'your recent work',
    },
    {
        id: 'shared',
        icon: Share08Icon,
        label: 'Tools links',
        short: 'Tools',
        noun: 'link',
        where: 'your shared links',
    },
    {
        id: 'short',
        icon: Link01Icon,
        label: 'Short links',
        short: 'Short',
        noun: 'link',
        where: 'your short links',
    },
] as const;

const EMPTY: Record<View, { title: string; text: string; action: string; to: string }> = {
    saved: {
        title: 'Nothing saved yet',
        text: 'Use Save on any result to keep it here. It stays in this browser.',
        action: 'Browse the tools',
        to: '/',
    },
    recent: {
        title: 'Nothing recent',
        text: 'Results you make in the tools show up here, saved or not. Settings › Storage sets how long they stay.',
        action: 'Browse the tools',
        to: '/',
    },
    shared: {
        title: 'No shared links',
        text: 'Use Share on any result to make a read-only link. Each one is listed here with its views.',
        action: 'Share some text',
        to: '/share',
    },
    short: {
        title: 'No short links',
        text: 'Shorten a long link and it is listed here with its clicks.',
        action: 'Make a short link',
        to: '/short',
    },
};

const ALL_TOOLS = 'All tools';
const SORTS = ['Newest first', 'Oldest first', 'Title A–Z'];
const SHORT_TOOL = 'URL shortener';

type Entry = {
    key: string;
    group: string;
    title: string;
    tool: string;
    detail: string;
    trailing: string;
    note: string;
    words: string;
    ended: boolean;
    locked: boolean;
    reopen?: LibraryItem['reopen'];
};

const itemEntry = (item: LibraryItem): Entry => ({
    key: item.title,
    group: dayOf(item),
    title: item.title,
    tool: item.tool,
    detail: `${item.tool} · ${item.detail}`,
    trailing: item.time,
    note: item.size,
    words: [item.title, item.tool, item.detail, ...item.preview].join(' '),
    ended: false,
    locked: false,
    reopen: item.reopen,
});

const works = (expiry: string) => (expiry === 'Always' ? 'never expires' : `works ${expiry}`);

const sharedEntry = (link: SharedLink): Entry => ({
    key: link.id,
    group: link.ended ? 'Ended' : 'Live',
    title: link.title,
    tool: link.tool,
    detail: `/s/${link.id} · ${link.tool} · ${link.ended ? 'stopped' : works(link.expiry)}`,
    trailing: `${link.views} view${link.views === 1 ? '' : 's'}`,
    note: link.created,
    words: [link.title, link.tool, link.id].join(' '),
    ended: link.ended,
    locked: link.password,
});

const shortEntry = (link: ShortLink): Entry => ({
    key: link.short,
    group: link.ended ? 'Ended' : 'Live',
    title: link.short,
    tool: SHORT_TOOL,
    detail: `→ ${link.site} · ${link.title}`,
    trailing: `${link.clicks} click${link.clicks === '1' ? '' : 's'}`,
    note: link.created,
    words: [link.short, link.site, link.title].join(' '),
    ended: link.ended,
    locked: false,
});

function downloadJson(name: string, data: unknown) {
    const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    );
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(url);
}

const copyText = (text: string) => void navigator.clipboard.writeText(text).catch(() => undefined);

function artStage(tool: string) {
    const recipe = artOf(tool);
    return recipe ? <ToolArt recipe={recipe} /> : null;
}

export default function LibraryPage({
    state,
    initialView = 'saved',
}: {
    state: string;
    initialView?: View;
}) {
    const navigate = useNavigate();
    const sample = state === 'ready';
    const blank = state === 'empty';
    const live = state === 'live';
    const hydrated = useHydrated();
    const loading = state === 'load' || (live && !hydrated);
    const [view, setView] = useState<View>(initialView);
    const [localSaved, setLocalSaved] = useState<LibraryItem[]>(blank ? [] : SAVED_ITEMS);
    const [localRecent, setLocalRecent] = useState<LibraryItem[]>(blank ? [] : RECENT_ITEMS);
    const stored = useLibraryStore();
    const saved = live ? stored.saved : localSaved;
    const recent = live ? stored.recent : localRecent;
    const setSaved = live ? stored.setSaved : setLocalSaved;
    const setRecent = live ? stored.setRecent : setLocalRecent;
    const [localShared, setLocalShared] = useState<SharedLink[]>(
        state === 'empty' ? [] : SHARED_LINKS,
    );
    const [localShort, setShort] = useState<ShortLink[]>(state === 'empty' ? [] : SHORT_LINKS);
    const ownLinks = useSharedLinks((links) => links.links);
    const shared: SharedLink[] = live ? ownLinks : localShared;
    const ownShort = useShortLinks((links) => links.links);
    const short = live ? ownShort.map(shortRow) : localShort;
    useLinkStats(live && hydrated);
    const ownShortOf = (key: string) =>
        live ? ownShort.find((link) => shortRow(link).short === key) : undefined;
    const [query, setQuery] = useState('');
    const [tool, setTool] = useState(ALL_TOOLS);
    const [sort, setSort] = useState(SORTS[0] ?? '');
    const [checked, setChecked] = useState<string[] | null>(null);
    const [focus, setFocus] = useState<string | null>(
        sample ? (SAVED_ITEMS[0]?.title ?? null) : null,
    );

    const items = view === 'recent' ? recent : saved;
    const setItems = view === 'recent' ? setRecent : setSaved;
    const counts: Record<View, number> = {
        saved: saved.length,
        recent: recent.length,
        shared: shared.length,
        short: short.length,
    };
    const entries =
        view === 'shared'
            ? shared.map(sharedEntry)
            : view === 'short'
              ? short.map(shortEntry)
              : items.map(itemEntry);
    const tools = [...new Set(entries.map((entry) => entry.tool))];
    const meta = VIEWS.find((one) => one.id === view) ?? VIEWS[0];
    const linkView = view === 'shared' || view === 'short';

    const pick = (next: View) => {
        setView(next);
        setTool(ALL_TOOLS);
        setChecked([]);
        setFocus(null);
    };
    const openTool = useOpenLibraryItem();
    const openShared = (id: string) => void navigate({ to: '/s/$id', params: { id } });
    const linkOf = (key: string) =>
        view === 'shared' ? sharedHref(key) : (ownShortOf(key)?.url ?? `https://${key}`);
    const openLink = (key: string) => {
        if (view === 'shared') openShared(key);
        else
            window.open(
                ownShortOf(key)?.href ??
                    `https://${short.find((one) => one.short === key)?.site ?? ''}`,
                '_blank',
                'noopener',
            );
    };
    const rename = (item: LibraryItem) => {
        const title = window.prompt('Rename', item.title)?.trim();
        if (!title) return;
        setItems((all) => all.map((one) => (one === item ? { ...one, title } : one)));
        if (focus === item.title) setFocus(title);
    };
    const describe = (item: LibraryItem) => {
        const detail = window.prompt('Description', item.detail)?.trim();
        if (detail === undefined) return;
        setItems((all) => all.map((one) => (one === item ? { ...one, detail } : one)));
    };
    const remove = (keys: string[]) => {
        if (view === 'shared') {
            if (live) useSharedLinks.getState().remove(keys);
            else setLocalShared((all) => all.filter((one) => !keys.includes(one.id)));
        } else if (view === 'short' && live)
            useShortLinks
                .getState()
                .remove(
                    ownShort
                        .filter((link) => keys.includes(shortRow(link).short))
                        .map((link) => link.code),
                );
        else if (view === 'short')
            setShort((all) => all.filter((one) => !keys.includes(one.short)));
        else setItems((all) => all.filter((one) => !keys.includes(one.title)));
        setChecked((all) => (all ?? []).filter((key) => !keys.includes(key)));
        if (focus && keys.includes(focus)) setFocus(null);
    };
    const stop = (key: string) => {
        if (view === 'shared' && live) {
            const link = ownLinks.find((one) => one.id === key);
            if (link)
                void revokeShare({ data: { code: link.id, ownerToken: link.ownerToken } }).then(
                    () => useSharedLinks.getState().end(key),
                );
        } else if (view === 'short' && live) {
            const link = ownShortOf(key);
            if (link)
                void revokeShare({ data: { code: link.code, ownerToken: link.ownerToken } }).then(
                    () => useShortLinks.getState().end(link.code),
                );
        } else if (view === 'shared')
            setLocalShared((all) =>
                all.map((one) => (one.id === key ? { ...one, ended: true } : one)),
            );
        else
            setShort((all) =>
                all.map((one) => (one.short === key ? { ...one, left: '—', ended: true } : one)),
            );
    };

    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = entries
        .filter((entry) => tool === ALL_TOOLS || entry.tool === tool)
        .filter((entry) => words.every((word) => foundIn(word, [entry.words, entry.tool])));
    const ordered = sort === 'Oldest first' ? [...shown].reverse() : shown;
    const groups = [...new Set(ordered.map((entry) => entry.group))].map((group) => {
        const rows = ordered.filter((entry) => entry.group === group);
        return {
            group,
            rows:
                sort === 'Title A–Z'
                    ? [...rows].sort((a, b) => a.title.localeCompare(b.title))
                    : rows,
        };
    });
    const countText =
        shown.length === entries.length
            ? `${entries.length} ${meta.noun}${entries.length === 1 ? '' : 's'}`
            : `${shown.length} of ${entries.length}`;

    const rowActions = (entry: Entry): ReactNode => {
        if (!linkView) {
            const item = items.find((one) => one.title === entry.key);
            return (
                <>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('Copy {{a}}', { a: entry.title })}
                        onClick={() => copyText(item?.preview.join('\n') ?? '')}
                    >
                        <HugeiconsIcon icon={Copy01Icon} />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('Open {{a}} in {{b}}', { a: entry.title, b: entry.tool })}
                        onClick={() => openTool(entry.tool, entry.reopen)}
                    >
                        <HugeiconsIcon icon={LinkSquare02Icon} />
                    </Button>
                </>
            );
        }
        return (
            <>
                {entry.ended ? null : (
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('Copy the link to {{a}}', { a: entry.title })}
                        onClick={() => copyText(linkOf(entry.key))}
                    >
                        <HugeiconsIcon icon={Copy01Icon} />
                    </Button>
                )}
                <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('Open {{a}}', { a: entry.title })}
                    onClick={() => openLink(entry.key)}
                >
                    <HugeiconsIcon icon={LinkSquare02Icon} />
                </Button>
                {entry.ended ? (
                    <ConfirmButton
                        variant="ghost"
                        size="icon-sm"
                        aria-label={t('Delete {{a}}', { a: entry.title })}
                        confirmation={{
                            title: t('Delete “{{a}}” from the list?', { a: entry.title }),
                            action: 'Delete',
                        }}
                        onClick={() => remove([entry.key])}
                    >
                        <HugeiconsIcon icon={Delete02Icon} />
                    </ConfirmButton>
                ) : (
                    <ConfirmButton
                        variant="ghost"
                        size="icon-sm"
                        aria-label={
                            view === 'shared'
                                ? t('Stop sharing {{a}}', { a: entry.title })
                                : t('Stop {{a}}', { a: entry.title })
                        }
                        confirmation={{
                            title: t('Stop “{{a}}”?', { a: entry.title }),
                            description: 'Anyone who opens the link is told it has ended.',
                            action: view === 'shared' ? 'Stop sharing' : 'Stop the link',
                        }}
                        onClick={() => stop(entry.key)}
                    >
                        <HugeiconsIcon icon={Unlink01Icon} />
                    </ConfirmButton>
                )}
            </>
        );
    };

    const itemInspector = (item: LibraryItem) => (
        <>
            <ArtStage hue={hueFor(item.tool)}>
                <LibraryPreview item={item} />
            </ArtStage>
            <KeepLayout kind="field-group">
                <KeepHeading size="preview">{t(item.title)}</KeepHeading>
                <KeepText kind="muted-sm">
                    {item.tool} · {view === 'saved' ? 'saved' : 'opened'} {item.time} · {item.size}
                </KeepText>
            </KeepLayout>
            <KeepText kind="sm">
                {t(item.detail)}{' '}
                <KeepTextButton kind="underline-muted" onClick={() => describe(item)}>
                    {t('Edit')}
                </KeepTextButton>
            </KeepText>
            <KeepLayout kind="library-actions">
                <Button variant="primary" onClick={() => openTool(item.tool, item.reopen)}>
                    <HugeiconsIcon icon={LinkSquare02Icon} />
                    {t('Open in')} {item.tool}
                </Button>
                <KeepLayout kind="button-row">
                    <KeepLayout kind="grow-button">
                        <Button onClick={() => void navigate({ to: '/share' })}>
                            <HugeiconsIcon icon={Share08Icon} />
                            {t('Share')}
                        </Button>
                    </KeepLayout>
                    <Button
                        size="icon-sm"
                        aria-label={t('Copy')}
                        onClick={() => copyText(item.preview.join('\n'))}
                    >
                        <HugeiconsIcon icon={Copy01Icon} />
                    </Button>
                    <Button size="icon-sm" aria-label={t('Rename')} onClick={() => rename(item)}>
                        <HugeiconsIcon icon={Edit02Icon} />
                    </Button>
                    <ConfirmButton
                        confirmation={{
                            title: t('Delete “{{a}}” from your Library?', { a: item.title }),
                            action: 'Delete',
                        }}
                        size="icon-sm"
                        variant="outline-danger"
                        aria-label={t('Delete')}
                        onClick={() => remove([item.title])}
                    >
                        <HugeiconsIcon icon={Delete02Icon} />
                    </ConfirmButton>
                </KeepLayout>
            </KeepLayout>
        </>
    );

    const linkInspector = (entry: Entry) => {
        const sharedLink = shared.find((one) => one.id === entry.key);
        const shortLink = short.find((one) => one.short === entry.key);
        const href = linkOf(entry.key);
        return (
            <>
                {artStage(entry.tool)}
                <KeepLayout kind="field-group">
                    <KeepHeading size="preview">{t(entry.title)}</KeepHeading>
                    <KeepText kind="muted-sm">
                        {sharedLink
                            ? t('{{a}} · shared {{b}}', {
                                  a: sharedLink.tool,
                                  b: sharedLink.created,
                              })
                            : t('Goes to {{a}} · made {{b}}', {
                                  a: shortLink?.site ?? '',
                                  b: shortLink?.created ?? '',
                              })}
                    </KeepText>
                </KeepLayout>
                <KeepField icon={Link01Icon} width="full">
                    <KeepText kind="grow">{href.replace(/^https?:\/\//, '')}</KeepText>
                </KeepField>
                {sharedLink ? (
                    <KeepStats
                        value="base"
                        items={[
                            { label: 'Views', value: String(sharedLink.views) },
                            {
                                label: 'Works',
                                value: sharedLink.ended ? 'Ended' : sharedLink.expiry,
                            },
                            { label: 'Access', value: sharedLink.password ? 'Password' : 'Link' },
                        ]}
                    />
                ) : shortLink ? (
                    <KeepStats
                        value="base"
                        columns={2}
                        items={[
                            { label: 'Clicks', value: shortLink.clicks },
                            { label: 'Works', value: shortLink.ended ? 'Ended' : shortLink.left },
                        ]}
                    />
                ) : null}
                <KeepLayout kind="library-actions">
                    {entry.ended ? null : (
                        <Button variant="primary" onClick={() => copyText(href)}>
                            <HugeiconsIcon icon={Copy01Icon} />
                            {t('Copy link')}
                        </Button>
                    )}
                    <KeepLayout kind="button-row">
                        <KeepLayout kind="grow-button">
                            <Button onClick={() => openLink(entry.key)}>
                                <HugeiconsIcon icon={LinkSquare02Icon} />
                                {view === 'shared' ? t('Open the page') : t('Open where it goes')}
                            </Button>
                        </KeepLayout>
                        {entry.ended ? (
                            <ConfirmButton
                                size="icon-sm"
                                variant="outline-danger"
                                aria-label={t('Delete')}
                                confirmation={{
                                    title: t('Delete “{{a}}” from the list?', { a: entry.title }),
                                    action: 'Delete',
                                }}
                                onClick={() => remove([entry.key])}
                            >
                                <HugeiconsIcon icon={Delete02Icon} />
                            </ConfirmButton>
                        ) : (
                            <ConfirmButton
                                size="sm"
                                variant="outline-danger"
                                confirmation={{
                                    title: t('Stop “{{a}}”?', { a: entry.title }),
                                    description: 'Anyone who opens the link is told it has ended.',
                                    action: view === 'shared' ? 'Stop sharing' : 'Stop the link',
                                }}
                                onClick={() => stop(entry.key)}
                            >
                                <HugeiconsIcon icon={Unlink01Icon} />
                                {view === 'shared' ? t('Stop sharing') : t('Stop')}
                            </ConfirmButton>
                        )}
                    </KeepLayout>
                </KeepLayout>
            </>
        );
    };

    const empty = EMPTY[view];

    return (
        <AppShell toolName="Library" page="Library">
            {(size) => {
                const phone = size === 'phone';
                const desktop = size === 'desktop';
                const selection =
                    checked ??
                    (sample && desktop ? SAVED_ITEMS.slice(0, 2).map((item) => item.title) : []);
                const picked = entries.filter((entry) => selection.includes(entry.key));
                const inspectedEntry = shown.find((entry) => entry.key === (focus ?? selection[0]));
                const inspectedItem = items.find((item) => item.title === inspectedEntry?.key);
                const toggle = (key: string, on: boolean) =>
                    setChecked(on ? [...selection, key] : selection.filter((one) => one !== key));
                const inspector =
                    !desktop || loading || !inspectedEntry
                        ? null
                        : linkView
                          ? linkInspector(inspectedEntry)
                          : inspectedItem
                            ? itemInspector(inspectedItem)
                            : null;
                const navGroup = (list: readonly (typeof VIEWS)[number][]) =>
                    list.map((one) => (
                        <KeepNavItem
                            key={one.id}
                            icon={one.icon}
                            label={one.label}
                            count={counts[one.id]}
                            current={one.id === view}
                            onSelect={() => pick(one.id)}
                        />
                    ));
                return (
                    <KeepLayout kind="row">
                        {phone ? null : (
                            <KeepLayout kind="library-nav">
                                <KeepSectionLabel inset="nav">{t('Your work')}</KeepSectionLabel>
                                {navGroup(VIEWS.slice(0, 2))}
                                <KeepSectionLabel inset="nav">{t('Shared')}</KeepSectionLabel>
                                {navGroup(VIEWS.slice(2))}
                            </KeepLayout>
                        )}
                        <KeepLayout kind="column">
                            <KeepLayout kind="library-head">
                                {phone ? (
                                    <ToggleGroup
                                        type="single"
                                        value={view}
                                        onValueChange={(value) => {
                                            const next = VIEWS.find((one) => one.id === value);
                                            if (next) pick(next.id);
                                        }}
                                    >
                                        {VIEWS.map((one) => (
                                            <ToggleGroupItem key={one.id} value={one.id}>
                                                {one.short}
                                            </ToggleGroupItem>
                                        ))}
                                    </ToggleGroup>
                                ) : (
                                    <KeepLayout kind="library-title">
                                        <KeepHeading size="title">{t(meta.label)}</KeepHeading>
                                        <KeepText kind="muted-sm">
                                            {loading ? '' : countText}
                                        </KeepText>
                                    </KeepLayout>
                                )}
                                <KeepLayout kind="library-tools">
                                    <KeepField
                                        icon={Search01Icon}
                                        width="library"
                                        label={t('Search {{a}}', { a: meta.label.toLowerCase() })}
                                        value={query}
                                        onValueChange={setQuery}
                                    >
                                        {linkView
                                            ? t('Search titles and links')
                                            : phone
                                              ? t('Search your Library')
                                              : t('Search titles, descriptions and content')}
                                    </KeepField>
                                    {phone ? null : (
                                        <>
                                            {view === 'short' ? null : (
                                                <KeepMenuField
                                                    label="Tool"
                                                    value={tool}
                                                    options={[ALL_TOOLS, ...tools]}
                                                    onValueChange={setTool}
                                                />
                                            )}
                                            <KeepMenuField
                                                label="Order"
                                                value={sort}
                                                options={SORTS}
                                                onValueChange={setSort}
                                            />
                                        </>
                                    )}
                                </KeepLayout>
                            </KeepLayout>
                            {loading ? (
                                <KeepLayout kind="library-skeletons">
                                    {[0, 1, 2, 3, 4].map((index) => (
                                        <KeepSkeleton key={index} width="100%" height={46} />
                                    ))}
                                </KeepLayout>
                            ) : entries.length === 0 ? (
                                <KeepEmpty
                                    icon={meta.icon}
                                    title={empty.title}
                                    action={
                                        <Button onClick={() => void navigate({ to: empty.to })}>
                                            {t(empty.action)}
                                        </Button>
                                    }
                                >
                                    {empty.text}
                                </KeepEmpty>
                            ) : shown.length === 0 ? (
                                <KeepEmpty
                                    icon={Search01Icon}
                                    title="No matches"
                                    action={
                                        <Button
                                            onClick={() => {
                                                setQuery('');
                                                setTool(ALL_TOOLS);
                                            }}
                                        >
                                            {t('Show everything')}
                                        </Button>
                                    }
                                >
                                    {t('Nothing in')} {meta.where}{' '}
                                    {t('matches that. Try fewer words')}
                                    {view === 'short' ? '.' : t(', or another tool.')}
                                </KeepEmpty>
                            ) : (
                                <>
                                    {picked.length > 0 && !phone ? (
                                        <KeepSelectionBar
                                            onClear={() => setChecked([])}
                                            label={t('{{a}} selected', { a: picked.length })}
                                        >
                                            {linkView ? (
                                                <Button
                                                    size="sm"
                                                    onClick={() =>
                                                        copyText(
                                                            picked
                                                                .map((entry) => linkOf(entry.key))
                                                                .join('\n'),
                                                        )
                                                    }
                                                >
                                                    <HugeiconsIcon icon={Copy01Icon} />
                                                    {t('Copy links')}
                                                </Button>
                                            ) : (
                                                <>
                                                    <Button
                                                        size="sm"
                                                        onClick={() =>
                                                            void navigate({ to: '/share' })
                                                        }
                                                    >
                                                        <HugeiconsIcon icon={Share08Icon} />
                                                        {t('Share')}
                                                    </Button>
                                                    <Button
                                                        size="sm"
                                                        onClick={() =>
                                                            downloadJson(
                                                                'library.json',
                                                                items
                                                                    .filter((item) =>
                                                                        selection.includes(
                                                                            item.title,
                                                                        ),
                                                                    )
                                                                    .map((item) => ({
                                                                        title: item.title,
                                                                        tool: item.tool,
                                                                        detail: item.detail,
                                                                        saved: item.time,
                                                                        content:
                                                                            item.preview.join('\n'),
                                                                    })),
                                                            )
                                                        }
                                                    >
                                                        <HugeiconsIcon icon={Download04Icon} />
                                                        {t('Export')}
                                                    </Button>
                                                </>
                                            )}
                                            <ConfirmButton
                                                confirmation={{
                                                    title: linkView
                                                        ? t(
                                                              'Delete {{a}} selected link{{b}}? They stop working.',
                                                              {
                                                                  a: picked.length,
                                                                  b: picked.length === 1 ? '' : 's',
                                                              },
                                                          )
                                                        : t(
                                                              'Delete {{a}} selected Library item{{b}}?',
                                                              {
                                                                  a: picked.length,
                                                                  b: picked.length === 1 ? '' : 's',
                                                              },
                                                          ),
                                                    action: 'Delete',
                                                }}
                                                size="sm"
                                                variant="outline-danger"
                                                onClick={() =>
                                                    remove(picked.map((entry) => entry.key))
                                                }
                                            >
                                                <HugeiconsIcon icon={Delete02Icon} />
                                                {t('Delete')}
                                            </ConfirmButton>
                                        </KeepSelectionBar>
                                    ) : null}
                                    <KeepLayout kind="scroll">
                                        <KeepLayout kind="library-list">
                                            {groups.map(({ group, rows }) => (
                                                <KeepLayout key={group} kind="library-group">
                                                    <KeepSectionLabel inset="rows">
                                                        {group}
                                                    </KeepSectionLabel>
                                                    {rows.map((entry) => (
                                                        <KeepListRow
                                                            key={entry.key}
                                                            selected={
                                                                desktop &&
                                                                entry.key === inspectedEntry?.key
                                                            }
                                                            faded={entry.ended}
                                                            onSelect={
                                                                desktop
                                                                    ? () => setFocus(entry.key)
                                                                    : undefined
                                                            }
                                                            onOpen={() =>
                                                                linkView
                                                                    ? openLink(entry.key)
                                                                    : openTool(
                                                                          entry.tool,
                                                                          entry.reopen,
                                                                      )
                                                            }
                                                            check={
                                                                phone ? undefined : (
                                                                    <Checkbox
                                                                        look="box"
                                                                        aria-label={t(
                                                                            'Select {{a}}',
                                                                            { a: entry.title },
                                                                        )}
                                                                        checked={selection.includes(
                                                                            entry.key,
                                                                        )}
                                                                        onCheckedChange={(on) =>
                                                                            toggle(
                                                                                entry.key,
                                                                                on === true,
                                                                            )
                                                                        }
                                                                    />
                                                                )
                                                            }
                                                            leading={
                                                                <KeepTileIcon
                                                                    size="lg"
                                                                    icon={iconFor(entry.tool)}
                                                                    hue={hueFor(entry.tool)}
                                                                />
                                                            }
                                                            title={entry.title}
                                                            badge={
                                                                entry.ended ? (
                                                                    <Badge size="xs">
                                                                        {t('Ended')}
                                                                    </Badge>
                                                                ) : entry.locked ? (
                                                                    <Badge size="xs" tone="warning">
                                                                        <HugeiconsIcon
                                                                            icon={SquareLock02Icon}
                                                                        />
                                                                        {t('Password')}
                                                                    </Badge>
                                                                ) : null
                                                            }
                                                            detail={entry.detail}
                                                            actions={rowActions(entry)}
                                                            trailing={entry.trailing}
                                                            note={phone ? undefined : entry.note}
                                                        />
                                                    ))}
                                                </KeepLayout>
                                            ))}
                                        </KeepLayout>
                                    </KeepLayout>
                                </>
                            )}
                        </KeepLayout>
                        {inspector ? (
                            <KeepLayout kind="library-inspector">
                                <KeepLayout kind="library-preview">{inspector}</KeepLayout>
                            </KeepLayout>
                        ) : null}
                    </KeepLayout>
                );
            }}
        </AppShell>
    );
}
