import {
    ArrowRight01Icon,
    Cancel01Icon,
    Link01Icon,
    LinkSquare01Icon,
    LinkSquare02Icon,
    RefreshIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import QRCode from 'qrcode';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { PaneClearButton, PaneButton, PaneDivider } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import { formatsFor } from '@/features/json/download/formats';
import { wordDocument } from '@/features/json/download/office';
import { ago, shareUrl, until } from '@/features/library/format';
import type { LinkStat } from '@/features/library/hooks/use-link-stats';
import type { OwnedLink } from '@/features/library/model';
import { SHORTENER_HISTORY, SHORTENER_PANES } from '@/features/security/components/layout';
import { ToolError } from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import {
    Bar,
    BarSelect,
    Card,
    Empty,
    Motion,
    SplitDownload,
} from '@/features/security/components/security-ui';
import { imageFormats } from '@/features/security/components/text-formats';
import { SHORT_EXPIRES as EXPIRES, safeDestination } from '@/features/share/destination';
import { linkState, matchesOwnedLink, useOwnLinks } from '@/features/share/components/own-links';
import { Band } from '@/features/share/components/shared-links';
import type { Expiry } from '@/features/share/schemas';
import { createShare } from '@/features/share/share.functions';
import { useHost } from '@/hooks/use-host';
import { useNow } from '@/hooks/use-now';
import { cn } from '@/lib/utils';
import { useLibraryStore } from '@/stores/library-store';

import { usePreference } from '../preferences';
import { TextBox } from './kit';

const WHEN: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };
const HOUR = 3_600_000;
const QR_OPTIONS = { margin: 4, width: 480, errorCorrectionLevel: 'M' } as const;

/** "developer.mozilla.org/en-US/docs/…" — the host and the path, without the scheme. */
const where = (url: string) => {
    try {
        const u = new URL(url);
        return `${u.host}${u.pathname === '/' ? '' : u.pathname}${u.search}`;
    } catch {
        return url;
    }
};

/** The link as a QR code drawn in the browser (only while the link works). */
function useQr(url: string, on: boolean) {
    const [image, setImage] = useState<{ url: string; qr: { png: string; svg: string } | null }>();
    useEffect(() => {
        if (!on) return;
        let live = true;
        Promise.all([
            QRCode.toDataURL(url, QR_OPTIONS),
            QRCode.toString(url, { ...QR_OPTIONS, type: 'svg' }),
        ]).then(
            ([png, svg]) => live && setImage({ url, qr: { png, svg } }),
            () => live && setImage({ url, qr: null }),
        );
        return () => {
            live = false;
        };
    }, [url, on]);
    return image?.url === url ? image.qr : undefined;
}

function linkDownloadFormats(
    code: string,
    url: string,
    destination: string,
    qr: { png: string; svg: string },
) {
    const base = `qr-${code}`;
    const title = 'Short link QR code';
    const png = async () => (await fetch(qr.png)).blob();
    const images = imageFormats({ svg: qr.svg, png, base, title });
    const value = { shortUrl: url, destination };
    const text = JSON.stringify(value, null, 2);
    const reports = formatsFor(
        {
            filename: `${base}.json`,
            mime: 'application/json',
            view: { kind: 'code', language: 'json', text },
            copy: text,
        },
        { taskLabel: title, value, inputKindJson: true },
    )
        .filter((format) => format.group !== 'Images')
        .map((format) => {
            if (format.id === 'docx') {
                return {
                    ...format,
                    hint: 'The short link and its QR code in a .docx',
                    build: async () => ({
                        data: await wordDocument({
                            title,
                            meta: url,
                            code: { text, language: 'json' },
                            png: { data: await (await png()).arrayBuffer(), size: 192 },
                        }),
                        mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    }),
                };
            }
            return (
                images.find((image) => image.id === format.id) ?? { ...format, isDefault: false }
            );
        });
    return [...images.filter((format) => format.group === 'Images'), ...reports];
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
    return (
        <div className="min-w-0 px-3 py-2.5">
            <dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt>
            <dd
                className={cn(
                    'mt-1 text-sm font-semibold break-words text-slate-900 tabular-nums dark:text-white',
                    tone,
                )}
            >
                {value}
            </dd>
        </div>
    );
}

/** The chosen link, large: where it goes, its numbers, its QR code and what to do with it. */
function Focus({
    link,
    stat,
    busy,
    onStop,
    onAgain,
}: {
    link: OwnedLink;
    stat?: LinkStat;
    busy: boolean;
    onStop: () => void;
    onAgain: () => void;
}) {
    const now = useNow();
    const state = linkState(link, stat);
    const live = state === 'live';
    const url = shareUrl(link.code);
    const qr = useQr(url, live);
    const left = link.expiresAt == null ? null : link.expiresAt - now;
    return (
        <div className="mx-auto grid max-w-4xl gap-4 p-4 sm:p-6 @lg/short-link:grid-cols-[minmax(0,1fr)_11rem]">
            <div className={cn('min-w-0', !live && 'col-span-full')}>
                {!live && (
                    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-600 dark:bg-white/5 dark:text-slate-300">
                        <span>
                            {state === 'stopped'
                                ? `You stopped this link${link.endedAt ? ` ${ago(link.endedAt, now)}` : ''}: it no longer opens.`
                                : 'This link has expired: it no longer opens.'}
                        </span>
                        <Button
                            variant="outline"
                            size="sm"
                            className="ml-auto"
                            disabled={busy}
                            onClick={onAgain}
                        >
                            <HugeiconsIcon icon={RefreshIcon} size={14} />
                            Shorten again
                        </Button>
                    </div>
                )}
                <div className="rounded-xl border border-brand-100 bg-brand-50/60 p-4 dark:border-brand-500/20 dark:bg-brand-500/5">
                    <p
                        className={cn(
                            'font-mono text-base font-semibold wrap-anywhere',
                            live
                                ? 'text-slate-900 dark:text-white'
                                : 'text-slate-500 dark:text-slate-400',
                        )}
                    >
                        {url.replace(/^https?:\/\//, '')}
                    </p>
                    {link.title && (
                        <a
                            href={link.title}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 flex min-w-0 max-w-fit items-center gap-1.5 text-sm text-slate-600 hover:underline dark:text-slate-300"
                            title={link.title}
                        >
                            <HugeiconsIcon
                                icon={ArrowRight01Icon}
                                size={14}
                                className="shrink-0"
                                aria-hidden
                            />
                            <span className="truncate">{where(link.title)}</span>
                        </a>
                    )}
                    {live && (
                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            <CopyChip
                                text={url}
                                what="Short link copied"
                                label="Copy link"
                                iconOnly={false}
                            />
                            <Button asChild variant="outline" size="sm">
                                <a href={url} target="_blank" rel="noopener noreferrer">
                                    <HugeiconsIcon icon={LinkSquare02Icon} size={14} />
                                    Open
                                </a>
                            </Button>
                            <PaneDivider />
                            <PaneButton
                                danger
                                onClick={onStop}
                                title="Stop the link: it no longer opens"
                            >
                                <HugeiconsIcon icon={Cancel01Icon} size={14} />
                                Stop
                            </PaneButton>
                        </div>
                    )}
                </div>
                <dl className="mt-4 grid grid-cols-3 divide-x divide-slate-200 rounded-xl border border-slate-200 dark:divide-white/10 dark:border-white/10">
                    <Stat label="Clicks" value={stat ? String(stat.views) : '…'} />
                    <Stat
                        label={live ? 'Time left' : 'Status'}
                        value={
                            !live
                                ? state === 'stopped'
                                    ? 'Stopped'
                                    : 'Expired'
                                : link.expiresAt == null
                                  ? 'No expiry'
                                  : (until(link.expiresAt, now)?.replace(/^in /, '') ?? '—')
                        }
                        tone={
                            live && left != null && left < HOUR
                                ? 'text-amber-600 dark:text-amber-400'
                                : undefined
                        }
                    />
                    <Stat label="Created" value={ago(link.createdAt, now)} />
                </dl>
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Created {new Date(link.createdAt).toLocaleString(undefined, WHEN)}
                    {link.expiresAt != null &&
                        ` · ${live ? 'works until' : 'was due to end'} ${new Date(link.expiresAt).toLocaleString(undefined, WHEN)}`}
                </p>
            </div>
            {live && (
                <figure className="grid w-full max-w-44 justify-self-center self-start rounded-xl border border-slate-200 dark:border-white/10">
                    {qr ? (
                        <img
                            src={qr.png}
                            alt={`QR code for ${url}`}
                            className="aspect-square w-full rounded-t-xl bg-white"
                        />
                    ) : qr === undefined ? (
                        <span className="sk aspect-square w-full rounded-t-xl" />
                    ) : (
                        <p className="grid aspect-square place-items-center p-3 text-center text-xs text-slate-500 dark:text-slate-400">
                            QR code unavailable
                        </p>
                    )}
                    <figcaption className="flex items-center justify-between gap-2 border-t border-slate-200 py-1 pr-1 pl-3 text-xs font-medium dark:border-white/10">
                        QR code
                        <SplitDownload
                            formats={
                                qr ? linkDownloadFormats(link.code, url, link.title ?? '', qr) : []
                            }
                            disabled={!qr}
                        />
                    </figcaption>
                </figure>
            )}
        </div>
    );
}

/** One link in the sidebar: its code, where it goes and its clicks; ended ones quieter. */
function Row({
    link,
    stat,
    on,
    onPick,
}: {
    link: OwnedLink;
    stat?: LinkStat;
    on: boolean;
    onPick: () => void;
}) {
    const live = linkState(link, stat) === 'live';
    return (
        <li>
            <button
                type="button"
                onClick={onPick}
                aria-current={on}
                className={cn(
                    'sec-row grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 rounded-lg border border-transparent px-3 py-2.5 text-left text-xs hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500 dark:hover:bg-white/5',
                    on &&
                        'border-brand-200 bg-brand-50 hover:bg-brand-50 dark:border-brand-500/30 dark:bg-brand-500/10 dark:hover:bg-brand-500/10',
                )}
            >
                <span
                    className={cn(
                        'truncate font-mono text-sm font-medium',
                        live
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-500 dark:text-slate-400',
                    )}
                >
                    /{link.code}
                </span>
                <span className="text-slate-500 tabular-nums dark:text-slate-400">
                    {stat?.views ?? '…'} click{stat?.views === 1 ? '' : 's'}
                </span>
                <span className="col-span-2 truncate text-slate-500 dark:text-slate-400">
                    {where(link.title ?? '')}
                </span>
            </button>
        </li>
    );
}

/** The address's host, for a short title ("Short link to example.com"). */
const hostOf = (url: string) => {
    try {
        return new URL(url).host;
    } catch {
        return url.slice(0, 40);
    }
};

export default function UrlShortener({ operation }: { operation: Operation }) {
    const create = useServerFn(createShare);
    const addLink = useLibraryStore((s) => s.addLink);
    const { links, stats, stop, clearEnded } = useOwnLinks('url-shorten');
    const [url, setUrl] = useState(operation.initialInput ?? '');
    const [search, setSearch] = useState('');
    const [expiry, setExpiry] = usePreference<Expiry>('url.expiry', '30d');
    const [picked, setPicked] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const detailHeading = useRef<HTMLHeadingElement>(null);
    const historyList = useRef<HTMLDivElement>(null);
    const host = useHost();
    // Checked as you type: Shorten waits for a real web address
    const typed = url.trim() ? safeDestination(url) : null;
    const notALink = typed && 'error' in typed ? typed.error : '';
    const canShorten = !busy && !!typed && !notALink;

    const live = links.filter((l) => linkState(l, stats?.get(l.code)) === 'live');
    const ended = links.filter((l) => linkState(l, stats?.get(l.code)) !== 'live');
    const current = links.find((l) => l.code === picked) ?? live[0] ?? ended[0];
    const query = search.trim();
    const matches = (link: OwnedLink) => matchesOwnedLink(link, query, host);
    const visibleLive = live.filter(matches);
    const visibleEnded = ended.filter(matches);
    const matchCount = visibleLive.length + visibleEnded.length;

    const searchHistory = (value: string) => {
        setSearch(value);
        if (historyList.current) historyList.current.scrollTop = 0;
    };

    // Save and Share keep the link on show: where it goes, until when, and its clicks so far
    const { publish } = operation;
    const code = current?.code;
    const dest = current?.title ?? '';
    const expiresAt = current?.expiresAt ?? null;
    const state = current ? linkState(current, stats?.get(current.code)) : null;
    const clicks = code ? stats?.get(code)?.views : undefined;
    useEffect(() => {
        if (!code) {
            publish(undefined);
            return;
        }
        const short = shareUrl(code);
        const ends = expiresAt
            ? new Date(expiresAt).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
              })
            : 'Never';
        const cards = [
            { label: 'Short link', text: short },
            { label: 'Goes to', text: dest },
            {
                label: state === 'live' ? 'Expires' : 'Status',
                text: state === 'live' ? ends : 'Ended',
            },
            ...(clicks != null ? [{ label: 'Clicks', text: String(clicks) }] : []),
        ];
        const text = cards.map((c) => `${c.label}: ${c.text}`).join('\n');
        publish({ title: `Short link to ${hostOf(dest)}`, cards, text, shareText: text });
    }, [code, dest, expiresAt, state, clicks, publish]);

    const shorten = async (value = url) => {
        if (busy) return;
        const checked = safeDestination(value);
        if ('error' in checked) {
            setError(checked.error);
            return;
        }
        setBusy(true);
        setError('');
        try {
            const res = await create({
                data: {
                    task: 'url-shorten',
                    title: checked.url.slice(0, 80),
                    content: checked.url,
                    options: {},
                    expiry,
                },
            });
            addLink({
                code: res.code,
                // The full address stays in this browser: the page shows where a link goes
                title: checked.url.slice(0, 2000),
                task: 'url-shorten',
                createdAt: Date.now(),
                expiresAt: res.expiresAt ? Date.parse(res.expiresAt) : null,
                protected: false,
                ownerToken: res.ownerToken,
            });
            setPicked(res.code);
            setUrl('');
            searchHistory('');
            try {
                await navigator.clipboard.writeText(res.url);
                toast.success('Short link made and copied');
            } catch {
                toast.success('Short link made');
            }
        } catch (e) {
            setError((e as Error).message || 'Could not shorten that link');
        } finally {
            setBusy(false);
        }
    };

    const rows = (list: OwnedLink[]) => (
        <ul className="sec-cascade space-y-1 p-2">
            {list.map((l) => (
                <Row
                    key={l.code}
                    link={l}
                    stat={stats?.get(l.code)}
                    on={l.code === current?.code}
                    onPick={() => {
                        setPicked(l.code);
                        detailHeading.current?.scrollIntoView({ block: 'nearest' });
                    }}
                />
            ))}
        </ul>
    );

    return (
        <Card label="URL shortener">
            <div className={SHORTENER_PANES}>
                <section
                    aria-label="Short link workspace"
                    className="@container/short-link flex min-h-0 min-w-0 flex-col"
                >
                    <Bar className="gap-x-3">
                        <TextBox
                            label="Link to shorten"
                            icon={Link01Icon}
                            multiline
                            value={url}
                            onChange={(v) => {
                                setUrl(v);
                                setError('');
                            }}
                            onEnter={() => void shorten()}
                            invalid={notALink || undefined}
                            placeholder="Paste a URL to shorten"
                        />
                        {/* Keep the controls aligned with the URL field when an error appears below it. */}
                        <div className="flex grow items-center gap-2 sm:mt-[11px] sm:grow-0 sm:self-start">
                            <BarSelect
                                label="Works for"
                                value={expiry}
                                onChange={setExpiry}
                                options={EXPIRES}
                            />
                            <Button
                                variant="primary"
                                size="sm"
                                // Green like the API tab's Send once there is a link to shorten
                                className={cn('ml-auto px-3', canShorten && 'btn-accent')}
                                disabled={!canShorten}
                                title={notALink || undefined}
                                onClick={() => void shorten()}
                            >
                                <HugeiconsIcon
                                    icon={LinkSquare01Icon}
                                    size={14}
                                    className="nudge nudge-send"
                                />
                                {busy ? 'Shortening…' : 'Shorten'}
                            </Button>
                        </div>
                    </Bar>
                    {error && (
                        <div className="border-b border-slate-200 p-4 dark:border-white/10">
                            <ToolError message={error} />
                        </div>
                    )}
                    {!current ? (
                        <Empty task="url-shorten" title="Shorten a link">
                            Paste a URL above and select Shorten to get a link and QR code.
                        </Empty>
                    ) : (
                        <div className="min-h-0 @min-[58rem]/workspace:flex-1 @min-[58rem]/workspace:overflow-y-auto">
                            <header className="flex h-11 items-center border-b border-slate-200 px-4 sm:px-6 dark:border-white/10">
                                <h2 ref={detailHeading} className="text-sm font-semibold">
                                    Short link
                                </h2>
                            </header>
                            <Motion motionKey={current.code}>
                                <Focus
                                    link={current}
                                    stat={stats?.get(current.code)}
                                    busy={busy}
                                    onStop={() => void stop(current)}
                                    onAgain={() => void shorten(current.title ?? '')}
                                />
                            </Motion>
                        </div>
                    )}
                </section>
                <aside aria-labelledby="short-link-history" className={SHORTENER_HISTORY}>
                    <header className="flex h-11 shrink-0 items-center gap-2 border-b border-slate-200 px-4 dark:border-white/10">
                        <h2 id="short-link-history" className="text-sm font-semibold">
                            Your short links
                        </h2>
                        <span
                            aria-live="polite"
                            className="text-xs text-slate-500 tabular-nums dark:text-slate-400"
                        >
                            {query ? `${matchCount} of ${links.length}` : links.length}
                        </span>
                    </header>
                    {links.length > 0 && (
                        <div className="shrink-0 border-b border-slate-200 p-2 dark:border-white/10">
                            <TextBox
                                label="Search short links"
                                icon={Search01Icon}
                                type="search"
                                value={search}
                                onChange={searchHistory}
                                placeholder="Search URLs or codes"
                            />
                        </div>
                    )}
                    <div
                        ref={historyList}
                        className="min-h-0 @min-[58rem]/workspace:flex-1 @min-[58rem]/workspace:overflow-y-auto"
                    >
                        {query && !matchCount && (
                            <NoMatches title="No matching links">
                                Try a different destination URL or short code.
                            </NoMatches>
                        )}
                        {visibleLive.length > 0 && rows(visibleLive)}
                        {!query && !visibleLive.length && (
                            <p className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                                {links.length ? 'No live links.' : 'No links yet.'}
                            </p>
                        )}
                        {visibleEnded.length > 0 && (
                            <>
                                <Band
                                    title="Ended"
                                    count={visibleEnded.length}
                                    action={
                                        !query && (
                                            <PaneClearButton
                                                label="Clear ended links"
                                                title="Remove ended links from this list and from Library"
                                                onClick={() => {
                                                    clearEnded();
                                                    setPicked('');
                                                }}
                                            />
                                        )
                                    }
                                />
                                {rows(visibleEnded)}
                            </>
                        )}
                    </div>
                </aside>
            </div>
        </Card>
    );
}
