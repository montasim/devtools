import {
    Cancel01Icon,
    Download01Icon,
    Link01Icon,
    LinkSquare01Icon,
    LinkSquare02Icon,
    RefreshIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { PaneButton, PaneDivider } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ago, shareUrl, until } from '@/features/library/format';
import type { LinkStat } from '@/features/library/hooks/use-link-stats';
import type { OwnedLink } from '@/features/library/model';
import { ToolError } from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import { Bar, BarSelect, Card, Empty, Motion } from '@/features/security/components/security-ui';
import { SHORT_EXPIRES as EXPIRES, safeDestination } from '@/features/share/destination';
import { linkState, useOwnLinks } from '@/features/share/components/own-links';
import { Band } from '@/features/share/components/shared-links';
import type { Expiry } from '@/features/share/schemas';
import { createShare } from '@/features/share/share.functions';
import { useNow } from '@/hooks/use-now';
import { saveFile } from '@/lib/download';
import { cn } from '@/lib/utils';
import { useLibraryStore } from '@/stores/library-store';

import { usePreference } from '../preferences';
import { TextBox } from './kit';

const WHEN: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };
const HOUR = 3_600_000;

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
    const [png, setPng] = useState('');
    useEffect(() => {
        if (!on) return;
        let live = true;
        QRCode.toDataURL(url, { margin: 1, width: 480, errorCorrectionLevel: 'M' }).then(
            (data) => live && setPng(data),
            () => live && setPng(''),
        );
        return () => {
            live = false;
        };
    }, [url, on]);
    return on ? png : '';
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
    return (
        <div className="min-w-0">
            <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
            <p
                className={cn(
                    'truncate text-lg font-semibold text-slate-900 tabular-nums dark:text-white',
                    tone,
                )}
            >
                {value}
            </p>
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
    const png = useQr(url, live);
    const left = link.expiresAt == null ? null : link.expiresAt - now;
    return (
        <div className="grid gap-6 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:p-6">
            <div className="min-w-0">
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
                <p
                    className={cn(
                        'font-mono text-2xl font-semibold break-all',
                        live ? 'text-slate-900 dark:text-white' : 'text-slate-400',
                    )}
                >
                    {url.replace(/^https?:\/\//, '')}
                </p>
                <p className="mt-1 flex min-w-0 items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
                    <span aria-hidden>→</span>
                    <a
                        href={link.title ?? '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="truncate hover:text-slate-900 hover:underline dark:hover:text-white"
                        title={link.title ?? ''}
                    >
                        {where(link.title ?? '')}
                    </a>
                </p>
                <div className="mt-5 grid max-w-md grid-cols-3 gap-4 border-y border-slate-100 py-3 dark:border-white/5">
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
                    <Stat label="Made" value={ago(link.createdAt, now)} />
                </div>
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Made {new Date(link.createdAt).toLocaleString(undefined, WHEN)}
                    {link.expiresAt != null &&
                        ` · ${live ? 'works until' : 'was due to end'} ${new Date(link.expiresAt).toLocaleString(undefined, WHEN)}`}
                </p>
                {live && (
                    <div className="mt-5 flex flex-wrap items-center gap-2">
                        <CopyChip text={url} what="short link" label="Copy link" />
                        <Button asChild variant="outline" size="sm">
                            <a href={url} target="_blank" rel="noopener noreferrer">
                                <HugeiconsIcon icon={LinkSquare02Icon} size={14} />
                                Open
                            </a>
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={!png}
                            onClick={() =>
                                void fetch(png)
                                    .then((r) => r.blob())
                                    .then((b) => saveFile(b, `qr-${link.code}.png`, 'image/png'))
                            }
                        >
                            <HugeiconsIcon icon={Download01Icon} size={14} />
                            QR code (PNG)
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
            {live &&
                (png ? (
                    <img
                        src={png}
                        alt={`QR code for ${url}`}
                        className="size-44 justify-self-center rounded-xl border border-slate-200 bg-white p-2 sm:justify-self-end dark:border-white/10"
                    />
                ) : (
                    <span className="sk size-44 justify-self-center rounded-xl sm:justify-self-end" />
                ))}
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
                    'sec-row grid w-full grid-cols-[minmax(0,1fr)_auto] gap-x-3 border-l-2 border-transparent px-4 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-white/5',
                    on && 'border-brand-500 bg-brand-50/70 dark:bg-brand-500/10',
                )}
            >
                <span
                    className={cn(
                        'truncate font-mono font-medium',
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

/**
 * URL shortener: paste a link, get /<code>. The chosen link fills the page (its numbers, QR code and
 * actions); every link you made is listed beside it, live ones first. They also live in Library.
 */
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
    const [url, setUrl] = useState('');
    const [expiry, setExpiry] = usePreference<Expiry>('url.expiry', '30d');
    const [picked, setPicked] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    // Checked as you type: Shorten waits for a real web address
    const typed = url.trim() ? safeDestination(url) : null;
    const notALink = typed && 'error' in typed ? typed.error : '';
    const canShorten = !busy && !!typed && !notALink;

    const live = links.filter((l) => linkState(l, stats?.get(l.code)) === 'live');
    const ended = links.filter((l) => linkState(l, stats?.get(l.code)) !== 'live');
    const current = links.find((l) => l.code === picked) ?? live[0] ?? ended[0];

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
            void navigator.clipboard.writeText(res.url).then(
                () => toast.success('Short link made and copied'),
                () => toast.success('Short link made'),
            );
        } catch (e) {
            setError((e as Error).message || 'Could not shorten that link');
        } finally {
            setBusy(false);
        }
    };

    const rows = (list: OwnedLink[]) => (
        <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
            {list.map((l) => (
                <Row
                    key={l.code}
                    link={l}
                    stat={stats?.get(l.code)}
                    on={l.code === current?.code}
                    onPick={() => setPicked(l.code)}
                />
            ))}
        </ul>
    );

    return (
        <Card label="URL shortener">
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
                    placeholder="https://example.com/a/very/long/link?with=parameters"
                />
                {/* How long it works, then Shorten at the right edge, on one row (phones too) */}
                {/* Level with the middle of the two-line link field (54px), with or without an error under it */}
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
                <Empty task="url-shorten" title="Your short links will appear here">
                    Paste a long link in the bar above and press Shorten. The short link is copied
                    for you, gets a QR code, and counts its clicks.
                </Empty>
            ) : (
                <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_20rem]">
                    <Motion
                        motionKey={current.code}
                        className="min-h-0 overflow-y-auto border-b border-slate-200 lg:border-b-0 dark:border-white/10"
                    >
                        <Focus
                            link={current}
                            stat={stats?.get(current.code)}
                            busy={busy}
                            onStop={() => void stop(current)}
                            onAgain={() => void shorten(current.title ?? '')}
                        />
                    </Motion>
                    <aside
                        aria-label="Your short links"
                        className="min-h-0 overflow-y-auto border-slate-200 lg:border-l dark:border-white/10"
                    >
                        <Band title="Live" count={live.length} />
                        {live.length ? (
                            rows(live)
                        ) : (
                            <p className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                                No live links. Paste one above to make one.
                            </p>
                        )}
                        {ended.length > 0 && (
                            <>
                                <Band
                                    title="Ended"
                                    count={ended.length}
                                    action={
                                        <button
                                            type="button"
                                            onClick={() => {
                                                clearEnded();
                                                setPicked('');
                                            }}
                                            title="Remove ended links from this list and from Library"
                                            className="rounded-md px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
                                        >
                                            Clear
                                        </button>
                                    }
                                />
                                {rows(ended)}
                            </>
                        )}
                    </aside>
                </div>
            )}
        </Card>
    );
}
