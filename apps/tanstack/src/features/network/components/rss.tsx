import {
    CancelCircleIcon,
    CheckmarkCircle02Icon,
    Link01Icon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import type { TaskId } from '@/features/json/tasks/registry';
import { ago } from '@/features/library/format';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    Card,
    Empty,
    Motion,
    Panel,
    SPLIT,
    TextPane,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { usePreference } from '@/features/utilities/preferences';
import { TextBox } from '@/features/utilities/components/kit';
import { GroupBand } from '@/features/utilities/components/reference-page';
import { cn } from '@/lib/utils';

import { activity, cadence, type Feed, feedChecks, parseFeed } from '../feed';
import { sendRequest } from '../network.functions';

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Devtools changelog</title>
    <link>https://example.com/changelog</link>
    <description>What changed in the tools, week by week.</description>
    <language>en</language>
    <item>
      <title>Web &amp; network tools</title>
      <link>https://example.com/changelog/web-network</link>
      <pubDate>Tue, 01 Dec 2026 09:00:00 GMT</pubDate>
      <dc:creator>Devtools team</dc:creator>
      <category>Release</category>
      <description>&lt;p&gt;An API builder, a CORS checker, DNS lookup and a webhook inbox.&lt;/p&gt;</description>
      <guid>web-network</guid>
    </item>
    <item>
      <title>Email checker</title>
      <link>https://example.com/changelog/email</link>
      <pubDate>Tue, 24 Nov 2026 09:00:00 GMT</pubDate>
      <category>Release</category>
      <description>Spot disposable addresses and spam words before you send.</description>
      <guid>email</guid>
    </item>
    <item>
      <title>SVG optimizer</title>
      <link>https://example.com/changelog/svg</link>
      <pubDate>Tue, 17 Nov 2026 09:00:00 GMT</pubDate>
      <description>Smaller SVGs, with a before and after view.</description>
    </item>
  </channel>
</rss>`;
const SAMPLE_URL = 'https://feeds.bbci.co.uk/news/rss.xml';

/** Feeds carry any URL: only web links become links. */
const safeHref = (url: string) => (/^https?:\/\//i.test(url) ? url : undefined);
const day = (d: Date | null) =>
    d ? d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '';

function useReport(feed: Feed | null, operation: Operation) {
    const { publish } = operation;
    useEffect(() => {
        publish(
            feed
                ? {
                      cards: [
                          {
                              label: 'Feed',
                              text: feed.title || 'Untitled',
                              detail: `${feed.format} · ${feed.items.length} items`,
                          },
                          ...feed.items.map((i) => ({
                              label: day(i.date) || 'No date',
                              text: i.title || i.link,
                              detail: i.link,
                              group: 'Items',
                          })),
                      ],
                      text: feed.items
                          .map((i) => `${i.date?.toISOString() ?? ''}\t${i.title}\t${i.link}`)
                          .join('\n'),
                  }
                : undefined,
        );
    }, [feed, publish]);
}

const span = (ms: number) =>
    ms < 3_600_000
        ? `${Math.max(1, Math.round(ms / 60_000))} min`
        : ms < 86_400_000
          ? `${Math.round(ms / 3_600_000)} h`
          : `${Math.round(ms / 86_400_000)} days`;
const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
function dayTitle(d: Date) {
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    if (dayKey(d) === dayKey(today)) return 'Today';
    if (dayKey(d) === dayKey(yesterday)) return 'Yesterday';
    return d.toLocaleDateString(undefined, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        ...(d.getFullYear() !== today.getFullYear() && { year: 'numeric' }),
    });
}

/** Posts per day for the last two weeks of the feed, as bars. */
function Activity({ feed }: { feed: Feed }) {
    const days = activity(feed.items);
    const max = Math.max(1, ...days.map((d) => d.count));
    return (
        <section aria-label="Posts per day" className="min-w-0 px-4 py-3">
            <h3 className="mb-2 flex items-baseline gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                Posts per day
                <span className="font-normal tracking-normal normal-case">last 14 days</span>
            </h3>
            {days.length ? (
                <>
                    <div
                        className="flex h-16 items-end gap-1"
                        role="img"
                        aria-label="Posts per day"
                    >
                        {days.map((d) => (
                            <span
                                key={d.day.toISOString()}
                                title={`${dayTitle(d.day)}: ${d.count} post${d.count === 1 ? '' : 's'}`}
                                className={cn(
                                    'flex-1 rounded-t-sm',
                                    d.count ? 'bg-brand-500' : 'bg-slate-100 dark:bg-white/10',
                                )}
                                style={{
                                    height: d.count ? `${Math.max(8, (d.count / max) * 100)}%` : 3,
                                }}
                            />
                        ))}
                    </div>
                    <p className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
                        <span>{dayTitle(days[0].day)}</span>
                        <span>busiest: {max}</span>
                        <span>{dayTitle(days[days.length - 1].day)}</span>
                    </p>
                </>
            ) : (
                <p className="text-xs text-slate-500">No dated items.</p>
            )}
        </section>
    );
}

/** What feed readers rely on, as small pass / fail tiles. */
function Checks({ feed }: { feed: Feed }) {
    const checks = feedChecks(feed);
    const passed = checks.filter((c) => c.ok).length;
    return (
        <section aria-label="Feed health" className="min-w-0 px-4 py-3">
            <h3 className="mb-2 flex items-baseline gap-2 text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                Feed health
                <span className="font-normal tracking-normal normal-case">
                    {passed} of {checks.length} pass
                </span>
            </h3>
            <ul className="grid grid-cols-2 gap-x-3 gap-y-1 sm:grid-cols-3">
                {checks.map((c) => (
                    <li
                        key={c.label}
                        title={c.detail}
                        className="flex min-w-0 items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200"
                    >
                        <HugeiconsIcon
                            icon={c.ok ? CheckmarkCircle02Icon : CancelCircleIcon}
                            size={14}
                            className={cn(
                                'shrink-0',
                                c.ok
                                    ? 'text-brand-600 dark:text-brand-400'
                                    : 'text-amber-600 dark:text-amber-400',
                            )}
                        />
                        <span className="truncate">{c.label}</span>
                    </li>
                ))}
            </ul>
            {checks
                .filter((c) => !c.ok)
                .slice(0, 3)
                .map((c) => (
                    <p
                        key={c.label}
                        className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-300"
                    >
                        {c.label}: {c.detail}
                    </p>
                ))}
        </section>
    );
}

/** The feed, read: who publishes it, how often, how healthy it is, and its items by day. */
function FeedView({ feed }: { feed: Feed }) {
    const pace = cadence(feed.items);
    const dated = feed.items.map((i) => i.date).filter((d): d is Date => !!d);
    const newest = dated.length ? Math.max(...dated.map((d) => d.getTime())) : 0;
    const lastWeek = dated.filter((d) => newest - d.getTime() < 7 * 86_400_000).length;
    const tiles = [
        ['Items', String(feed.items.length)],
        ['Last 7 days', newest ? `${lastWeek} post${lastWeek === 1 ? '' : 's'}` : '–'],
        ['Typical gap', pace ? span(pace.gapDays * 86_400_000) : '–'],
        ['Newest', newest ? ago(newest) : '–'],
    ];
    const days = new Map<string, { title: string; items: Feed['items'] }>();
    for (const i of feed.items.slice(0, 200)) {
        const key = i.date ? dayKey(i.date) : 'none';
        if (!days.has(key))
            days.set(key, { title: i.date ? dayTitle(i.date) : 'No date', items: [] });
        days.get(key)!.items.push(i);
    }
    return (
        <div className="@container min-h-0 flex-1 overflow-y-auto">
            <header className="flex items-start gap-3 px-4 py-3">
                {safeHref(feed.image) && (
                    <img
                        src={feed.image}
                        alt=""
                        className="size-10 shrink-0 rounded-md object-contain"
                        referrerPolicy="no-referrer"
                    />
                )}
                <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-white">
                        {safeHref(feed.link) ? (
                            <a
                                href={feed.link}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:underline"
                            >
                                {feed.title || 'Untitled feed'}
                            </a>
                        ) : (
                            feed.title || 'Untitled feed'
                        )}
                    </p>
                    {feed.description && (
                        <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                            {feed.description}
                        </p>
                    )}
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {feed.format}
                        {feed.language && ` · ${feed.language}`}
                        {feed.updated && ` · updated ${day(feed.updated)}`}
                    </p>
                </div>
            </header>
            <div className="grid grid-cols-2 gap-px border-y border-slate-200 bg-slate-200 sm:grid-cols-4 dark:border-white/10 dark:bg-white/10">
                {tiles.map(([k, v]) => (
                    <div key={k} className="bg-white px-4 py-2.5 dark:bg-zinc-900">
                        <p className="text-xs text-slate-500">{k}</p>
                        <p className="text-base font-semibold tabular-nums">{v}</p>
                    </div>
                ))}
            </div>
            <div className="grid divide-slate-200 border-b border-slate-200 @2xl:grid-cols-2 @2xl:divide-x dark:divide-white/10 dark:border-white/10">
                <Activity feed={feed} />
                <Checks feed={feed} />
            </div>
            {[...days.values()].map((d) => (
                <section key={d.title} aria-label={d.title}>
                    <GroupBand title={d.title} count={String(d.items.length)} />
                    <ol className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                        {d.items.map((i, n) => (
                            <li
                                key={i.id || i.link || n}
                                className="sec-row grid grid-cols-[4.25rem_minmax(0,1fr)] gap-x-3 px-4 py-2.5"
                            >
                                <span className="pt-0.5 text-xs text-slate-400 tabular-nums">
                                    {i.date
                                        ? i.date.toLocaleTimeString(undefined, {
                                              hour: '2-digit',
                                              minute: '2-digit',
                                          })
                                        : ''}
                                </span>
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                                        {safeHref(i.link) ? (
                                            <a
                                                href={i.link}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="hover:underline"
                                            >
                                                {i.title || i.link}
                                            </a>
                                        ) : (
                                            i.title || '(untitled)'
                                        )}
                                    </p>
                                    {i.summary && (
                                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                                            {i.summary}
                                        </p>
                                    )}
                                    {(i.author || i.categories.length > 0 || i.media) && (
                                        <p className="mt-1 flex flex-wrap gap-1.5 text-[11px] text-slate-500">
                                            {i.author && <span>{i.author}</span>}
                                            {i.categories.map((c) => (
                                                <span
                                                    key={c}
                                                    className="rounded-md bg-slate-100 px-1.5 py-0.5 dark:bg-white/10"
                                                >
                                                    {c}
                                                </span>
                                            ))}
                                            {i.media && (
                                                <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
                                                    {i.media.type || 'media'}
                                                </span>
                                            )}
                                        </p>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ol>
                </section>
            ))}
        </div>
    );
}

function read(xml: string): { feed: Feed | null; error: string } {
    try {
        return { feed: parseFeed(xml), error: '' };
    } catch (e) {
        return { feed: null, error: (e as Error).message };
    }
}

function Analyze({ operation }: { operation: Operation }) {
    const [text, setText] = usePreference('rss.text', '');
    const input = useDeferredValue(text);
    const parsed = useMemo(() => (input.trim() ? read(input) : null), [input]);
    useReport(parsed?.feed ?? null, operation);
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Feed XML"
                text={text}
                setText={setText}
                placeholder='<rss version="2.0">…'
                sample={() => setText(SAMPLE)}
            />
            <Panel
                fill
                flush
                title="Feed"
                actions={
                    parsed?.feed && (
                        <ResultActions operation={operation} filename="feed-items.txt" />
                    )
                }
            >
                <Motion
                    motionKey={!parsed ? 'empty' : parsed.error ? 'error' : 'feed'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {!parsed ? (
                        <Empty
                            task="rss-analyze"
                            title="The feed, read, will appear here"
                            onSample={() => setText(SAMPLE)}
                        >
                            Paste RSS 2.0, RSS 1.0 or Atom XML, or drop the file. You get the items,
                            how often it posts and what readers may stumble on.
                        </Empty>
                    ) : parsed.error || !parsed.feed ? (
                        <div className="p-4">
                            <ToolError message={parsed.error} />
                        </div>
                    ) : (
                        <FeedView feed={parsed.feed} />
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

function FromUrl({ operation }: { operation: Operation }) {
    const send = useServerFn(sendRequest);
    const [url, setUrl] = usePreference('rss.url', '');
    const [feed, setFeed] = useState<Feed | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    useReport(feed, operation);

    const run = async (target = url) => {
        if (!target.trim()) return;
        setBusy(true);
        setError('');
        try {
            const res = await send({
                data: {
                    method: 'GET',
                    url: target.trim(),
                    headers: [
                        [
                            'Accept',
                            'application/rss+xml, application/atom+xml, application/xml;q=0.9, */*;q=0.5',
                        ],
                    ],
                },
            });
            if (!res.ok) throw new Error(res.error);
            if (res.response.status >= 400)
                throw new Error(
                    `The server answered ${res.response.status} ${res.response.statusText}`,
                );
            const r = read(res.response.body);
            if (!r.feed) throw new Error(r.error);
            setFeed(r.feed);
        } catch (e) {
            setFeed(null);
            setError((e as Error).message || 'The feed couldn’t be fetched');
        } finally {
            setBusy(false);
        }
    };
    const sample = () => {
        setUrl(SAMPLE_URL);
        void run(SAMPLE_URL);
    };
    return (
        <Card label="Feed from URL">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        {feed && <ResultActions operation={operation} filename="feed-items.txt" />}
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            disabled={busy || !url.trim()}
                            onClick={() => void run()}
                        >
                            <HugeiconsIcon icon={Search01Icon} size={14} />
                            {busy ? 'Fetching…' : 'Fetch'}
                        </Button>
                    </>
                }
            >
                <TextBox
                    label="Feed URL"
                    icon={Link01Icon}
                    value={url}
                    onChange={setUrl}
                    onEnter={() => void run()}
                    placeholder="https://example.com/feed.xml"
                    mono
                    type="url"
                    className="sm:max-w-lg"
                />
            </Bar>
            <Motion
                motionKey={
                    busy
                        ? 'busy'
                        : error
                          ? 'error'
                          : feed
                            ? `${feed.title}${feed.items.length}`
                            : 'empty'
                }
                className="flex min-h-0 flex-1 flex-col"
            >
                {busy ? (
                    <WorkSkeleton kind="feed" label="Fetching the feed…" />
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : feed ? (
                    <FeedView feed={feed} />
                ) : (
                    <Empty task="rss-url" title="The feed will appear here" onSample={sample}>
                        Type the address of an RSS or Atom feed. It’s fetched by this site’s server
                        (public addresses only), so CORS doesn’t matter.
                    </Empty>
                )}
            </Motion>
        </Card>
    );
}

export default function RssPage({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'rss-url' ? (
        <FromUrl operation={operation} />
    ) : (
        <Analyze operation={operation} />
    );
}
