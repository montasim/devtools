import { Delete02Icon, RefreshIcon, SentIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { highlight } from '@/features/json/engine';
import { ago } from '@/features/library/format';
import { ResultActions } from '@/features/security/components/security-results';
import { Empty, Motion, Panel } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { usePreference } from '@/features/utilities/preferences';
import { Chips } from '@/features/utilities/components/kit';
import { cn } from '@/lib/utils';

import { toCurl } from '../curl';
import { emptyInbox, readInbox } from '../network.functions';
import { METHOD_TONE } from './curl-page';

type Captured = Awaited<ReturnType<typeof readInbox>>[number];
type Tab = 'body' | 'headers' | 'query';
// Same shape the server accepts (webhook-store.server INBOX_ID)
const VALID = /^[a-z0-9]{16}$/;
const newId = () =>
    Array.from(
        crypto.getRandomValues(new Uint8Array(16)),
        (b) => 'abcdefghijklmnopqrstuvwxyz0123456789'[b % 36],
    ).join('');
const bytes = (n: number) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`);
const typeName = (ct: string) => ct.split(';')[0].trim();
const tone = (method: string) => METHOD_TONE[method] ?? 'text-slate-700 dark:text-slate-200';

function prettyBody(r: Captured) {
    if (/json/i.test(r.contentType))
        try {
            const text = JSON.stringify(JSON.parse(r.body), null, 2);
            return { text, html: highlight(text, 'json') };
        } catch {
            /* not valid JSON after all: shown as text */
        }
    return {
        text: r.body,
        html: highlight(r.body, /xml|html/i.test(r.contentType) ? 'xml' : 'text'),
    };
}

/** Name: value pairs as a compact two-column table; names never wrap. */
function Pairs({ pairs }: { pairs: [string, string][] }) {
    return (
        <dl className="grid grid-cols-[minmax(0,max-content)_minmax(0,1fr)] font-mono text-xs">
            {pairs.map(([k, v], i) => (
                <div key={`${k}${i}`} className="sec-row contents">
                    <dt className="truncate border-b border-slate-100 py-2 pr-6 pl-4 text-slate-500 dark:border-white/5 dark:text-slate-400">
                        {k}
                    </dt>
                    <dd className="border-b border-slate-100 py-2 pr-4 break-all text-slate-900 dark:border-white/5 dark:text-white">
                        {v}
                    </dd>
                </div>
            ))}
        </dl>
    );
}

/** A request, opened: one summary line, then its body, headers or query one at a time. */
function Detail({ r, url }: { r: Captured; url: string }) {
    const [tab, setTab] = useState<Tab>(r.body ? 'body' : 'headers');
    const shown: Tab =
        tab === 'query' && !r.query.length
            ? 'headers'
            : tab === 'body' && !r.body
              ? 'headers'
              : tab;
    const target = `${url}${r.query.length ? `?${new URLSearchParams(r.query)}` : ''}`;
    const body = r.body ? prettyBody(r) : null;
    const curl = toCurl({
        method: r.method,
        url: target,
        headers: r.headers.filter(
            ([k]) => !/^(content-length|connection|accept-encoding)$/i.test(k),
        ),
        body: r.body || null,
    });
    const copyText =
        shown === 'body'
            ? (body?.text ?? '')
            : (shown === 'query' ? r.query : r.headers).map(([k, v]) => `${k}: ${v}`).join('\n');
    return (
        <>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-slate-200 px-4 py-2.5 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                <span className={cn('font-mono text-sm font-semibold', tone(r.method))}>
                    {r.method}
                </span>
                <span className="min-w-0 truncate font-mono text-slate-700 dark:text-slate-200">
                    {r.path.replace(/^\/api\/webhook\/[a-z0-9]+/, '') || '/'}
                    {r.query.length > 0 && `?${new URLSearchParams(r.query)}`}
                </span>
                <span className="tabular-nums">{new Date(r.at).toLocaleTimeString()}</span>
                {r.from && <span className="font-mono">from {r.from}</span>}
                <span className="tabular-nums">{bytes(r.size)}</span>
                <span className="ml-auto">
                    <CopyChip text={curl} what="cURL command" label="Copy as cURL" />
                </span>
            </div>
            <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2 dark:border-white/10">
                <Chips
                    label="Part"
                    value={shown}
                    onChange={setTab}
                    items={[
                        ...(r.body
                            ? [
                                  {
                                      value: 'body' as const,
                                      label: `Body · ${typeName(r.contentType) || 'text'}`,
                                  },
                              ]
                            : []),
                        { value: 'headers' as const, label: `Headers · ${r.headers.length}` },
                        ...(r.query.length
                            ? [{ value: 'query' as const, label: `Query · ${r.query.length}` }]
                            : []),
                    ]}
                />
                {r.truncated && shown === 'body' && (
                    <span className="text-xs text-amber-600">First 64 KB</span>
                )}
                <span className="ml-auto">
                    <CopyChip text={copyText} what={shown} iconOnly />
                </span>
            </div>
            <div key={shown} className="sec-swap min-h-0 flex-1 overflow-y-auto">
                {shown === 'body' && body ? (
                    <pre
                        className="p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all"
                        // highlight() escapes the text before colouring it
                        dangerouslySetInnerHTML={{ __html: body.html }}
                    />
                ) : (
                    <Pairs pairs={shown === 'query' ? r.query : r.headers} />
                )}
            </div>
        </>
    );
}

/** A private address that records every request sent to it; this page shows them as they arrive. */
export default function WebhookInbox({ operation }: { operation: Operation }) {
    const [saved, setSaved] = usePreference('webhook.id', '');
    const [fallback] = useState(newId);
    const id = VALID.test(saved) ? saved : fallback;
    const [requests, setRequests] = useState<Captured[] | null>(null);
    const [picked, setPicked] = useState('');
    const [, tick] = useState(0);
    const url = `${typeof location === 'undefined' ? '' : location.origin}/api/webhook/${id}`;

    // Keep the address across visits, so senders configured with it keep working
    useEffect(() => {
        if (saved !== id) setSaved(id);
    }, [id, saved, setSaved]);

    useEffect(() => {
        let stop = false;
        const poll = async () => {
            if (document.hidden) return;
            try {
                const list = await readInbox({ data: { id } });
                if (!stop) setRequests(list);
            } catch {
                /* the next poll tries again */
            }
            tick((n) => n + 1);
        };
        void poll();
        const t = setInterval(poll, 2000);
        return () => {
            stop = true;
            clearInterval(t);
        };
    }, [id]);

    const current = requests?.find((r) => r.id === picked) ?? requests?.[0];

    const { publish } = operation;
    useEffect(() => {
        publish(
            current
                ? {
                      cards: [
                          {
                              label: 'Request',
                              text: `${current.method} ${current.path}`,
                              detail: new Date(current.at).toISOString(),
                          },
                          {
                              label: 'Headers',
                              text: current.headers.map(([k, v]) => `${k}: ${v}`).join('\n'),
                          },
                          ...(current.body ? [{ label: 'Body', text: current.body }] : []),
                      ],
                      text:
                          current.body || current.headers.map(([k, v]) => `${k}: ${v}`).join('\n'),
                  }
                : undefined,
        );
    }, [current, publish]);

    const sendTest = async () => {
        await fetch(`${url}?source=devtools`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-Event': 'order.created' },
            body: JSON.stringify({
                event: 'order.created',
                order: { id: 1042, total: 59.9, currency: 'EUR' },
            }),
        });
        setPicked('');
        setRequests(await readInbox({ data: { id } }));
    };
    const clear = async () => {
        await emptyInbox({ data: { id } });
        setRequests([]);
    };
    const renew = () => {
        setSaved(newId());
        setRequests(null);
        setPicked('');
    };
    return (
        <div className="flex h-full min-h-[480px] flex-col gap-3">
            <div
                data-guide="webhook-address"
                className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-zinc-900"
            >
                <span className="text-xs text-slate-500 dark:text-slate-400">Your address</span>
                <code className="min-w-0 flex-1 basis-full truncate sm:basis-auto rounded-md bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900 dark:bg-white/5 dark:text-white">
                    {url}
                </code>
                <CopyChip text={url} what="webhook address" />
                <Button
                    data-guide="webhook-test"
                    variant="outline"
                    size="sm"
                    onClick={() => void sendTest()}
                >
                    <HugeiconsIcon icon={SentIcon} size={14} />
                    Send a test
                </Button>
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={renew}
                    title="A new address; the old one stops being shown here"
                >
                    <HugeiconsIcon icon={RefreshIcon} size={14} />
                    New address
                </Button>
            </div>
            <div
                data-enter-group
                className="grid min-h-0 flex-1 gap-3 max-lg:flex-none *:last:min-h-[360px] *:first:max-h-64 lg:grid-cols-[20rem_minmax(0,1fr)] lg:*:first:max-h-none"
            >
                <Panel
                    guide="webhook-requests"
                    fill
                    flush
                    title={`Requests${requests?.length ? ` · ${requests.length}` : ''}`}
                    actions={
                        <>
                            <span
                                className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
                                title="New requests appear within 2 seconds"
                            >
                                <span className="relative flex size-2">
                                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-brand-400 opacity-60 motion-reduce:hidden" />
                                    <span className="relative inline-flex size-2 rounded-full bg-brand-500" />
                                </span>
                                Listening
                            </span>
                            {!!requests?.length && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => void clear()}
                                    title="Delete every request in this inbox"
                                >
                                    <HugeiconsIcon icon={Delete02Icon} size={14} />
                                    Clear
                                </Button>
                            )}
                        </>
                    }
                >
                    <Motion
                        motionKey={requests === null ? 'busy' : requests.length ? 'list' : 'empty'}
                        className="min-h-0 flex-1 overflow-y-auto"
                    >
                        {requests === null ? (
                            <WorkSkeleton kind="inbox" label="Opening the inbox…" />
                        ) : !requests.length ? (
                            <p className="px-4 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                                No requests yet.
                            </p>
                        ) : (
                            <ul
                                className="divide-y divide-slate-100 dark:divide-white/5"
                                aria-label="Requests"
                            >
                                {requests.map((r) => (
                                    <li key={r.id}>
                                        <button
                                            type="button"
                                            onClick={() => setPicked(r.id)}
                                            aria-current={r.id === current?.id}
                                            className={cn(
                                                'sec-row grid w-full grid-cols-[3.5rem_minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-0.5 border-l-2 border-transparent px-4 py-2.5 text-left text-xs hover:bg-slate-50 dark:hover:bg-white/5',
                                                r.id === current?.id &&
                                                    'border-brand-500 bg-brand-50/70 dark:bg-brand-500/10',
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'font-mono font-semibold',
                                                    tone(r.method),
                                                )}
                                            >
                                                {r.method}
                                            </span>
                                            <span className="truncate font-mono text-slate-700 dark:text-slate-200">
                                                {r.query.length
                                                    ? `?${new URLSearchParams(r.query)}`
                                                    : '/'}
                                            </span>
                                            <span className="text-slate-400 tabular-nums">
                                                {ago(r.at)}
                                            </span>
                                            <span className="col-span-2 col-start-2 truncate text-slate-500 dark:text-slate-400">
                                                {[
                                                    typeName(r.contentType) || 'no body',
                                                    bytes(r.size),
                                                ].join(' · ')}
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Motion>
                </Panel>
                <Panel
                    guide="webhook-request"
                    fill
                    flush
                    title="Request"
                    actions={
                        current && (
                            <ResultActions operation={operation} filename="webhook-request.txt" />
                        )
                    }
                >
                    <Motion
                        motionKey={requests === null ? 'busy' : (current?.id ?? 'empty')}
                        className="flex min-h-0 flex-1 flex-col"
                    >
                        {current ? (
                            <Detail key={current.id} r={current} url={url} />
                        ) : requests === null ? (
                            <WorkSkeleton kind="http" label="Opening the inbox…" />
                        ) : (
                            <Empty
                                task="webhook-inbox"
                                title="Requests sent to your address will appear here"
                            >
                                Give the address to the service that sends webhooks, or call it with
                                curl. Any method works. Requests are kept 24 hours, the last 100.
                            </Empty>
                        )}
                    </Motion>
                </Panel>
            </div>
        </div>
    );
}
