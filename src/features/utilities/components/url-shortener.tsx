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
import { Segmented } from '@/components/ui/segmented';
import { PaneClearButton, PaneButton, PaneDivider } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import { formatsFor } from '@/features/json/download/formats';
import { wordDocument } from '@/features/json/download/office';
import { ago, shareUrl, until } from '@/features/library/format';
import type { LinkStat } from '@/features/library/hooks/use-link-stats';
import type { OwnedLink } from '@/features/library/model';
import { ToolError } from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import { BarSelect, Card, Motion, SplitDownload } from '@/features/security/components/security-ui';
import { imageFormats } from '@/features/security/components/text-formats';
import { SHORT_EXPIRES as EXPIRES, safeDestination } from '@/features/share/destination';
import { linkState, matchesOwnedLink, useOwnLinks } from '@/features/share/components/own-links';
import type { Expiry } from '@/features/share/schemas';
import { previewDestination } from '@/features/network/network.functions';
import { createShare } from '@/features/share/share.functions';
import { Spark } from '@/components/ui/spark';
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
                            <SiteIcon address={link.title} />
                            <span className="truncate">
                                {link.page?.title ? (
                                    <>
                                        <span className="font-medium text-ink">
                                            {link.page.title}
                                        </span>
                                        {' · '}
                                        {link.page.site}
                                    </>
                                ) : (
                                    where(link.title)
                                )}
                            </span>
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
                {stat?.days && stat.days.some((n) => n > 0) && (
                    <div className="mt-3 rounded-xl border border-line px-3 pt-2 pb-1">
                        <p className="flex justify-between text-xs text-subtle">
                            <span>Clicks, last 7 days</span>
                            <span className="tabular-nums">
                                {stat.days.reduce((a, b) => a + b, 0)}
                            </span>
                        </p>
                        <Spark values={stat.days} label="Clicks on each of the last 7 days" />
                    </div>
                )}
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

/** One link in Your links: the short address, where it goes, clicks and time left; ended ones quieter. */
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
    const now = useNow();
    const live = linkState(link, stat) === 'live';
    const url = shareUrl(link.code);
    return (
        <li
            className={cn(
                'sec-row grid grid-cols-[minmax(0,9rem)_minmax(0,1fr)_auto] items-center gap-x-4 border-b border-line px-4 last:border-b-0 hover:bg-surface-2 @xl/short-link:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_4.5rem_6rem_auto]',
                on && 'bg-brand-soft hover:bg-brand-soft',
                !live && 'opacity-70',
            )}
        >
            <button
                type="button"
                onClick={onPick}
                aria-current={on}
                className="truncate py-2.5 text-left font-mono text-[13px] font-medium text-ink focus-visible:outline-2 focus-visible:outline-brand"
            >
                /{link.code}
            </button>
            <button
                type="button"
                onClick={onPick}
                tabIndex={-1}
                className="flex min-w-0 items-center gap-2 py-2.5 text-left text-[13px] text-subtle"
                title={link.title ?? ''}
            >
                <SiteIcon address={link.title ?? ''} />
                <span className="truncate">
                    {link.page?.title ? (
                        <>
                            <span className="text-ink">{link.page.title}</span> · {link.page.site}
                        </>
                    ) : (
                        where(link.title ?? '')
                    )}
                </span>
            </button>
            <span className="text-xs text-subtle tabular-nums max-@xl/short-link:hidden">
                {stat?.views ?? '…'} click{stat?.views === 1 ? '' : 's'}
            </span>
            <span className="text-xs text-subtle tabular-nums max-@xl/short-link:hidden">
                {!live
                    ? 'Ended'
                    : link.expiresAt == null
                      ? 'No expiry'
                      : (until(link.expiresAt, now)?.replace(/^in /, '') ?? '—')}
            </span>
            {live ? <CopyChip text={url} what="Short link copied" label="Copy link" /> : <span />}
        </li>
    );
}

type Page = { title: string; site: string };

/**
 * The page a link goes to (its title and site), read on the server once the address has been
 * still for a moment. undefined while reading; null when the page couldn't be read.
 */
function usePreview(address: string | null) {
    const read = useServerFn(previewDestination);
    const [page, setPage] = useState<{ address: string; page: Page | null }>();
    useEffect(() => {
        if (!address) return;
        let live = true;
        const timer = setTimeout(() => {
            read({ data: { url: address } })
                .then(
                    (r) =>
                        live &&
                        setPage({ address, page: r.ok ? { title: r.title, site: r.site } : null }),
                )
                .catch(() => live && setPage({ address, page: null }));
        }, 600);
        return () => {
            live = false;
            clearTimeout(timer);
        };
    }, [address, read]);
    return address && page?.address === address ? page.page : undefined;
}

/** The site's own icon (its /favicon.ico), or its first letter when it has none. */
function SiteIcon({ address, className }: { address: string; className?: string }) {
    const [failed, setFailed] = useState('');
    let origin = '';
    let letter = '?';
    try {
        const u = new URL(address);
        origin = u.origin;
        letter = u.hostname.replace(/^www\./, '')[0]?.toUpperCase() ?? '?';
    } catch {
        // not an address: the letter
    }
    const box = cn(
        'grid size-4 shrink-0 place-items-center overflow-hidden rounded-[4px]',
        className,
    );
    return origin && failed !== origin ? (
        <img
            src={`${origin}/favicon.ico`}
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            onError={() => setFailed(origin)}
            className={box}
        />
    ) : (
        <span aria-hidden className={cn(box, 'bg-surface-2 text-[10px] font-semibold text-subtle')}>
            {letter}
        </span>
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
    const checkedUrl = typed && 'url' in typed ? typed.url : null;
    const preview = usePreview(checkedUrl);

    const live = links.filter((l) => linkState(l, stats?.get(l.code)) === 'live');
    const ended = links.filter((l) => linkState(l, stats?.get(l.code)) !== 'live');
    const current = links.find((l) => l.code === picked) ?? live[0] ?? ended[0];
    const query = search.trim();
    const matches = (link: OwnedLink) => matchesOwnedLink(link, query, host);
    const visibleLive = live.filter(matches);
    const visibleEnded = ended.filter(matches);

    // A link pasted anywhere on the page (outside a field) fills the box
    useEffect(() => {
        const paste = (event: ClipboardEvent) => {
            const target = event.target as HTMLElement | null;
            if (target?.closest('input, textarea, [contenteditable="true"]')) return;
            const text = event.clipboardData?.getData('text/plain')?.trim();
            if (!text) return;
            event.preventDefault();
            setUrl(text);
            setError('');
        };
        window.addEventListener('paste', paste);
        return () => window.removeEventListener('paste', paste);
    }, []);
    const [listView, setListView] = useState<'live' | 'ended'>('live');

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
                ...(preview?.title && checkedUrl === checked.url ? { page: preview } : {}),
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

    const box = (
        <div className="flex w-full flex-wrap items-start gap-2">
            <div className="min-w-0 flex-1 basis-64">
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
                    placeholder="Paste a long link"
                />
            </div>
            <div className="flex items-center gap-2 sm:mt-[11px]">
                <BarSelect
                    label="Works for"
                    value={expiry}
                    onChange={setExpiry}
                    options={EXPIRES}
                />
                <Button
                    variant="primary"
                    size="sm"
                    className={cn('px-3', canShorten && 'btn-accent')}
                    disabled={!canShorten}
                    title={notALink || undefined}
                    onClick={() => void shorten()}
                >
                    <HugeiconsIcon icon={LinkSquare01Icon} size={14} className="nudge nudge-send" />
                    {busy ? 'Shortening…' : 'Shorten'}
                </Button>
            </div>
            {checkedUrl && (
                <p
                    aria-live="polite"
                    className="flex min-w-0 basis-full items-center gap-2 text-left text-[13px] text-subtle"
                >
                    <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        size={14}
                        className="shrink-0"
                        aria-hidden
                    />
                    {preview === undefined ? (
                        <span className="sk h-3.5 w-56 rounded" />
                    ) : (
                        <>
                            <SiteIcon address={checkedUrl} />
                            <span className="truncate">
                                {preview?.title ? (
                                    <>
                                        <span className="font-medium text-ink">
                                            {preview.title}
                                        </span>
                                        {' · '}
                                        {preview.site}
                                    </>
                                ) : (
                                    <>
                                        {hostOf(checkedUrl)}
                                        {preview
                                            ? ''
                                            : ' · couldn’t read the page; the link still works'}
                                    </>
                                )}
                            </span>
                        </>
                    )}
                </p>
            )}
        </div>
    );
    const shown = listView === 'live' ? visibleLive : visibleEnded;

    // First visit: one box in the middle, like a link shortener's home page
    if (!links.length)
        return (
            <Card label="URL shortener">
                <div className="grid flex-1 place-items-center p-6">
                    <div className="grid w-full max-w-[640px] justify-items-center gap-4 text-center">
                        <h2 className="text-2xl font-semibold tracking-tight text-ink">
                            Make a long link short
                        </h2>
                        {box}
                        {error && <ToolError message={error} />}
                        <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-[13px] text-subtle">
                            <li>Copied for you</li>
                            <li>A QR code to scan</li>
                            <li>Click counts</li>
                        </ul>
                    </div>
                </div>
            </Card>
        );

    return (
        <Card label="URL shortener">
            <div className="@container/short-link min-h-0 flex-1 overflow-y-auto">
                <div className="border-b border-line p-3 sm:px-6">{box}</div>
                {error && (
                    <div className="border-b border-line p-4">
                        <ToolError message={error} />
                    </div>
                )}
                {current && (
                    <>
                        <h2 ref={detailHeading} className="sr-only">
                            Short link
                        </h2>
                        <Motion motionKey={current.code}>
                            <Focus
                                link={current}
                                stat={stats?.get(current.code)}
                                busy={busy}
                                onStop={() => void stop(current)}
                                onAgain={() => void shorten(current.title ?? '')}
                            />
                        </Motion>
                    </>
                )}
                <section aria-labelledby="short-link-history" className="border-t border-line">
                    <header className="flex flex-wrap items-center gap-2 px-4 py-2.5 sm:px-6">
                        <h2 id="short-link-history" className="text-sm font-semibold text-ink">
                            Your links
                        </h2>
                        <Segmented
                            ariaLabel="Live or ended links"
                            value={listView}
                            onChange={setListView}
                            items={[
                                { value: 'live', label: `Live ${live.length}` },
                                { value: 'ended', label: `Ended ${ended.length}` },
                            ]}
                        />
                        {listView === 'ended' && ended.length > 0 && !query && (
                            <PaneClearButton
                                label="Clear ended links"
                                title="Remove ended links from this list and from Library"
                                onClick={() => {
                                    clearEnded();
                                    setPicked('');
                                }}
                            />
                        )}
                        <div className="ml-auto w-full sm:w-64">
                            <TextBox
                                label="Search short links"
                                icon={Search01Icon}
                                type="search"
                                value={search}
                                onChange={searchHistory}
                                placeholder="Search links or where they go"
                            />
                        </div>
                    </header>
                    <div ref={historyList}>
                        {query && !shown.length ? (
                            <NoMatches title="No matching links">
                                Try a different address or short code.
                            </NoMatches>
                        ) : !shown.length ? (
                            <p className="px-6 pb-4 text-[13px] text-subtle">
                                {listView === 'live' ? 'No live links.' : 'No ended links.'}
                            </p>
                        ) : (
                            <ul className="sec-cascade border-t border-line">
                                {shown.map((l) => (
                                    <Row
                                        key={l.code}
                                        link={l}
                                        stat={stats?.get(l.code)}
                                        on={l.code === current?.code}
                                        onPick={() => {
                                            setPicked(l.code);
                                            detailHeading.current?.scrollIntoView({
                                                block: 'nearest',
                                            });
                                        }}
                                    />
                                ))}
                            </ul>
                        )}
                    </div>
                </section>
            </div>
        </Card>
    );
}
