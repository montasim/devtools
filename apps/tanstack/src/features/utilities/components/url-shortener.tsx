import {
    Cancel01Icon,
    Link01Icon,
    LinkSquare01Icon,
    LinkSquare02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { PaneButton } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { safeDestination } from '@/features/share/destination';
import type { Expiry } from '@/features/share/schemas';
import { createShare, revokeShare } from '@/features/share/share.functions';
import { ToolError } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Empty, Motion } from '@/features/security/components/security-ui';
import { useLibraryStore } from '@/stores/library-store';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import { TextBox } from './kit';

const EXPIRES = [
    { value: '1d', label: '1 day' },
    { value: '7d', label: '7 days' },
    { value: '30d', label: '30 days' },
    { value: 'never', label: 'Never' },
] as const;
const SAMPLE = 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status';
const WHEN: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };

/**
 * URL shortener: paste a link, get /<code>. The short links live with your shared links (My
 * library), so they can be copied, opened or stopped here and there. Visiting one redirects.
 */
export default function UrlShortener() {
    const create = useServerFn(createShare);
    const revoke = useServerFn(revokeShare);
    const links = useLibraryStore((s) => s.links);
    const addLink = useLibraryStore((s) => s.addLink);
    const setLinks = useLibraryStore((s) => s.setLinks);
    const mine = links.filter((l) => l.task === 'url-shorten');
    const [url, setUrl] = useState('');
    const [expiry, setExpiry] = usePreference<Expiry>('url.expiry', '30d');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const origin = typeof window === 'undefined' ? '' : window.location.origin;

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
                title: checked.url.slice(0, 80),
                task: 'url-shorten',
                createdAt: Date.now(),
                expiresAt: res.expiresAt ? Date.parse(res.expiresAt) : null,
                protected: false,
                ownerToken: res.ownerToken,
            });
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

    const stop = async (code: string, ownerToken: string) => {
        try {
            await revoke({ data: { code, ownerToken } });
            setLinks((ls) => ls.map((l) => (l.code === code ? { ...l, revoked: true } : l)));
            toast.success('That short link no longer opens');
        } catch (e) {
            toast.error((e as Error).message || 'Could not stop the link');
        }
    };

    const live = (l: (typeof mine)[number]) =>
        !l.revoked && (l.expiresAt == null || l.expiresAt > Date.now());
    return (
        <Card label="URL shortener">
            <Bar
                className="gap-x-3"
                actions={
                    <Button
                        variant="primary"
                        size="sm"
                        className="px-3"
                        disabled={busy || !url.trim()}
                        onClick={() => void shorten()}
                    >
                        <HugeiconsIcon icon={LinkSquare01Icon} size={14} />
                        {busy ? 'Shortening…' : 'Shorten'}
                    </Button>
                }
            >
                <TextBox
                    label="Link to shorten"
                    icon={Link01Icon}
                    type="url"
                    value={url}
                    onChange={(v) => {
                        setUrl(v);
                        setError('');
                    }}
                    onEnter={() => void shorten()}
                    placeholder="https://example.com/a/very/long/link?with=parameters"
                    className="sm:max-w-2xl"
                />
                <BarSelect
                    label="Works for"
                    value={expiry}
                    onChange={setExpiry}
                    options={EXPIRES}
                />
            </Bar>
            {error && (
                <div className="border-b border-slate-200 p-4 dark:border-white/10">
                    <ToolError message={error} />
                </div>
            )}
            <Motion
                motionKey={mine.length ? 'list' : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {mine.length ? (
                    <ul className="sec-cascade divide-y divide-slate-200 dark:divide-white/10">
                        {mine.map((l) => {
                            const short = `${origin}/${l.code}`;
                            const ok = live(l);
                            return (
                                <li
                                    key={l.code}
                                    className="sec-row flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                                >
                                    <div className="min-w-0 flex-1">
                                        <p
                                            className={cn(
                                                'truncate font-mono text-sm',
                                                ok
                                                    ? 'text-slate-900 dark:text-white'
                                                    : 'text-slate-400 line-through',
                                            )}
                                        >
                                            {short}
                                        </p>
                                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                                            → {l.title} ·{' '}
                                            {ok
                                                ? l.expiresAt
                                                    ? `works until ${new Date(l.expiresAt).toLocaleString(undefined, WHEN)}`
                                                    : 'never expires'
                                                : l.revoked
                                                  ? 'stopped'
                                                  : 'expired'}
                                        </p>
                                    </div>
                                    {ok && (
                                        <span className="flex items-center gap-2">
                                            <CopyChip text={short} what="short link" />
                                            <Button
                                                asChild
                                                variant="primary"
                                                size="sm"
                                                className="px-3"
                                            >
                                                <a
                                                    href={short}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                >
                                                    <HugeiconsIcon
                                                        icon={LinkSquare02Icon}
                                                        size={14}
                                                    />
                                                    Open
                                                </a>
                                            </Button>
                                            <PaneButton
                                                danger
                                                onClick={() => void stop(l.code, l.ownerToken)}
                                            >
                                                <HugeiconsIcon icon={Cancel01Icon} size={14} />
                                                Stop
                                            </PaneButton>
                                        </span>
                                    )}
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <Empty
                        task="url-shorten"
                        title="Your short links will appear here"
                        onSample={() => void shorten(SAMPLE)}
                    >
                        Paste a long link in the bar above and press Shorten. The short link is
                        copied for you, and it’s listed here and in My library.
                    </Empty>
                )}
            </Motion>
        </Card>
    );
}
