import {
    Download04Icon,
    Link01Icon,
    Search01Icon,
    HierarchyIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { NoMatches } from '@/features/json/components/result/states';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    BarSelect,
    Card,
    Empty,
    Motion,
    Panel,
    TextPane,
} from '@/features/security/components/security-ui';
import { EVEN_SPLIT } from '@/features/security/components/layout';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { TextBox } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';
import { cn } from '@/lib/utils';
import { urlError } from '@/lib/validate';

import { checkSitemap, fetchRobots } from '../network.functions';
import { parseRobots, robotsStatusMeaning, testRobots } from '../robots';
import { Band, Fact, Muted, Tag } from './facts';
import { useHandedInput } from '@/features/library/paste-input';

const CRAWLERS = [
    '*',
    'Googlebot',
    'Googlebot-Image',
    'Bingbot',
    'DuckDuckBot',
    'Applebot',
    'GPTBot',
    'ClaudeBot',
    'CCBot',
];

/** Paste or fetch robots.txt on the left; test a URL for a crawler on the right. */
function RobotsCheck({ operation }: { operation: Operation }) {
    const fetchIt = useServerFn(fetchRobots);
    const [text, setText] = usePreference('robots.text', '');
    const [site, setSite] = usePreference('robots.site', '');
    const [path, setPath] = usePreference('robots.path', '/');
    const [agent, setAgent] = usePreference('robots.agent', 'Googlebot');
    const [status, setStatus] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const siteError = urlError(/^[a-z]+:\/\//i.test(site.trim()) ? site : `https://${site.trim()}`);

    const fetchFromSite = async () => {
        if (!site.trim() || siteError) return;
        setBusy(true);
        setError('');
        try {
            const r = await fetchIt({ data: { url: site.trim() } });
            setText(r.text);
            setStatus(robotsStatusMeaning(r.status));
        } catch (e) {
            setError((e as Error).message || 'robots.txt couldn’t be fetched');
        } finally {
            setBusy(false);
        }
    };

    const file = useMemo(() => parseRobots(text), [text]);
    const agents = [
        ...new Set([
            ...file.groups.flatMap((g) => g.agents).filter((a) => a !== '*'),
            ...CRAWLERS.map((c) => c.toLowerCase()),
        ]),
    ];
    const options = agents.map((a) => ({
        value: a,
        label: CRAWLERS.find((c) => c.toLowerCase() === a) ?? a,
    }));
    const crawler = agent.toLowerCase();
    const verdict = text.trim() ? testRobots(file, crawler, path) : null;

    useHandedInput(operation.initialInput, site, setSite, () => void fetchFromSite());

    const { publish } = operation;
    useEffect(() => {
        publish(
            verdict
                ? {
                      cards: [],
                      text: [
                          `${verdict.path} for ${crawler}: ${verdict.allowed ? 'allowed' : 'blocked'}${verdict.rule ? ` (line ${verdict.rule.line}: ${verdict.rule.allow ? 'Allow' : 'Disallow'}: ${verdict.rule.path})` : ' (no rule matches)'}`,
                          '',
                          text,
                      ].join('\n'),
                      title: `robots.txt · ${verdict.path}`,
                  }
                : undefined,
        );
        // verdict is derived from these
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [publish, text, crawler, path]);

    return (
        <div data-enter-group className={EVEN_SPLIT}>
            <TextPane
                title="robots.txt"
                text={text}
                setText={(v) => {
                    setText(v);
                    setStatus('');
                }}
                placeholder={
                    'Paste robots.txt or use Fetch in the header\n\nUser-agent: *\nDisallow: /private'
                }
                settings={
                    <div className="flex min-w-0 flex-1 flex-wrap items-start gap-2">
                        <TextBox
                            label="Site"
                            icon={Link01Icon}
                            value={site}
                            onChange={setSite}
                            onEnter={() => void fetchFromSite()}
                            invalid={site.trim() ? siteError || undefined : undefined}
                            placeholder="example.com"
                            className="min-w-36 basis-auto sm:max-w-none"
                            mono
                        />
                        <Button
                            variant="outline"
                            size="sm"
                            className="px-3"
                            disabled={busy || !site.trim() || !!siteError}
                            title={site.trim() ? siteError || undefined : 'Type a site first'}
                            onClick={() => void fetchFromSite()}
                        >
                            <HugeiconsIcon
                                icon={Download04Icon}
                                size={14}
                                className="nudge nudge-down"
                            />
                            {busy ? 'Fetching…' : 'Fetch'}
                        </Button>
                    </div>
                }
                footer={
                    (status || error) && (
                        <p
                            className={cn(
                                'px-4 py-2 text-xs',
                                error
                                    ? 'text-rose-700 dark:text-rose-300'
                                    : 'text-amber-700 dark:text-amber-300',
                            )}
                        >
                            {error || status}
                        </p>
                    )
                }
            />
            <Panel
                fill
                title="Test"
                actions={
                    verdict && (
                        <ResultActions
                            operation={operation}
                            copyLabel="result"
                            filename="robots-test.txt"
                        />
                    )
                }
                settings={
                    <>
                        <TextBox
                            className="min-w-36 basis-auto sm:max-w-none"
                            label="URL or path"
                            icon={Search01Icon}
                            value={path}
                            onChange={setPath}
                            placeholder="/a/page?x=1"
                            mono
                        />
                        <BarSelect
                            label="Crawler"
                            value={crawler}
                            onChange={setAgent}
                            options={options}
                        />
                    </>
                }
            >
                <Motion
                    motionKey={verdict ? `${verdict.allowed}${verdict.rule?.line}` : 'empty'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {!verdict ? (
                        <Empty
                            task="robots-check"
                            title="Whether a crawler may fetch the URL will appear here"
                        >
                            Paste robots.txt on the left, or type a site and press Fetch. Then type
                            a path and pick a crawler.
                        </Empty>
                    ) : (
                        <div className="sec-cascade">
                            <Fact label="Result" level={verdict.allowed ? 'good' : 'bad'}>
                                <p className="text-sm font-medium break-all">
                                    {verdict.allowed ? 'Allowed' : 'Blocked'}: {verdict.path} for{' '}
                                    {options.find((o) => o.value === crawler)?.label ?? crawler}
                                </p>
                                <Muted>
                                    {verdict.rule
                                        ? `Line ${verdict.rule.line}: ${verdict.rule.allow ? 'Allow' : 'Disallow'}: ${verdict.rule.path} (the longest matching rule wins)`
                                        : verdict.path === '/robots.txt'
                                          ? 'robots.txt itself may always be fetched.'
                                          : verdict.groups.length
                                            ? 'No rule matches this path, so it may be crawled.'
                                            : 'No group applies to this crawler, so everything may be crawled.'}
                                </Muted>
                                {verdict.groups.length > 0 && (
                                    <Muted>
                                        Rules from the group{verdict.groups.length === 1 ? '' : 's'}{' '}
                                        for {verdict.groups.flatMap((g) => g.agents).join(', ')}{' '}
                                        (line {verdict.groups.map((g) => g.line).join(', ')})
                                    </Muted>
                                )}
                            </Fact>
                            <Band>Groups · {file.groups.length}</Band>
                            {file.groups.map((g) => (
                                <div
                                    key={g.line}
                                    className="sec-row border-b border-slate-100 px-4 py-2 dark:border-white/5"
                                >
                                    <div className="flex flex-wrap gap-1.5">
                                        {g.agents.map((a) => (
                                            <Tag key={a}>{a}</Tag>
                                        ))}
                                    </div>
                                    <Muted>
                                        Line {g.line} · {g.rules.filter((r) => !r.allow).length}{' '}
                                        Disallow · {g.rules.filter((r) => r.allow).length} Allow
                                    </Muted>
                                </div>
                            ))}
                            {file.sitemaps.length > 0 && (
                                <>
                                    <Band>Sitemaps · {file.sitemaps.length}</Band>
                                    {file.sitemaps.map((s) => (
                                        <p
                                            key={s}
                                            className="sec-row border-b border-slate-100 px-4 py-2 font-mono text-xs break-all dark:border-white/5"
                                        >
                                            {s}
                                        </p>
                                    ))}
                                </>
                            )}
                            {file.problems.length > 0 && (
                                <>
                                    <Band>Problems · {file.problems.length}</Band>
                                    {file.problems.map((p) => (
                                        <p
                                            key={p.line}
                                            className="sec-row border-b border-slate-100 px-4 py-2 text-xs text-amber-800 dark:border-white/5 dark:text-amber-200"
                                        >
                                            Line {p.line}: {p.message}
                                        </p>
                                    ))}
                                </>
                            )}
                        </div>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

type Crawl = Awaited<ReturnType<typeof checkSitemap>>;

/** Fetch a sitemap (following an index one level down), list its URLs and what's wrong with them. */
function SitemapCheck({ operation }: { operation: Operation }) {
    const check = useServerFn(checkSitemap);
    const [url, setUrl] = usePreference('sitemap.url', '');
    const [filter, setFilter] = useState('');
    const [result, setResult] = useState<Crawl | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const invalid = urlError(url);

    const run = async () => {
        if (invalid) return;
        setBusy(true);
        setError('');
        try {
            setResult(await check({ data: { url: url.trim() } }));
            setFilter('');
        } catch (e) {
            setResult(null);
            setError((e as Error).message || 'The sitemap couldn’t be read');
        } finally {
            setBusy(false);
        }
    };

    useHandedInput(operation.initialInput, url, setUrl, () => void run());

    const { publish } = operation;
    useEffect(() => {
        publish(
            result
                ? {
                      cards: [],
                      text: [
                          `${result.url}: ${result.urls.length} URLs in ${result.files.length} file${result.files.length === 1 ? '' : 's'}, ${result.issues.length} issue${result.issues.length === 1 ? '' : 's'}`,
                          ...result.files.flatMap((file) =>
                              file.kind === 'error'
                                  ? [`! Could not read ${file.url}: ${file.error}`]
                                  : [],
                          ),
                          ...result.issues.map((i) => `! ${i.at}: ${i.message}`),
                          '',
                          ...result.urls.map((u) => `${u.loc}${u.lastmod ? `\t${u.lastmod}` : ''}`),
                      ].join('\n'),
                      title: `Sitemap · ${result.urls.length} URLs`,
                  }
                : undefined,
        );
    }, [publish, result]);

    const q = filter.trim().toLowerCase();
    const shown = result
        ? (q ? result.urls.filter((u) => u.loc.toLowerCase().includes(q)) : result.urls).slice(
              0,
              500,
          )
        : [];
    const matching = result
        ? q
            ? result.urls.filter((u) => u.loc.toLowerCase().includes(q)).length
            : result.urls.length
        : 0;
    const failed = result?.files.filter((f) => f.kind === 'error') ?? [];

    return (
        <Card label="Sitemap check">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        {result && (
                            <ResultActions operation={operation} filename="sitemap-report.txt" />
                        )}
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            disabled={busy || !!invalid}
                            title={invalid || undefined}
                            onClick={() => void run()}
                        >
                            <HugeiconsIcon icon={Search01Icon} size={14} />
                            {busy ? 'Checking…' : 'Check'}
                        </Button>
                    </>
                }
            >
                <TextBox
                    label="Sitemap"
                    icon={HierarchyIcon}
                    type="url"
                    invalid={url.trim() ? invalid || undefined : undefined}
                    value={url}
                    onChange={setUrl}
                    onEnter={() => void run()}
                    placeholder="https://example.com/sitemap.xml"
                    mono
                    className="sm:max-w-xl"
                />
            </Bar>
            <Motion
                motionKey={
                    busy
                        ? 'busy'
                        : error
                          ? 'error'
                          : result
                            ? `${result.url}${result.urls.length}`
                            : 'empty'
                }
                className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden"
            >
                {busy ? (
                    <WorkSkeleton kind="lookup" label="Reading the sitemap…" />
                ) : error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : !result ? (
                    <Empty
                        task="sitemap-check"
                        title="The sitemap’s URLs and problems will appear here"
                    >
                        Type a sitemap’s address and press Check. A sitemap index is followed one
                        level down, up to 25 files.
                    </Empty>
                ) : (
                    <div className="grid lg:min-h-0 lg:flex-1 lg:grid-cols-[22rem_minmax(0,1fr)]">
                        <aside
                            aria-label="Files and issues"
                            className="sec-cascade border-b border-slate-200 lg:overflow-y-auto lg:border-r lg:border-b-0 dark:border-white/10"
                        >
                            <Fact
                                label="Summary"
                                level={result.issues.length || failed.length ? 'warn' : 'good'}
                            >
                                <p className="text-sm font-medium">
                                    {result.urls.length.toLocaleString('en')} URL
                                    {result.urls.length === 1 ? '' : 's'} in {result.files.length}{' '}
                                    file
                                    {result.files.length === 1 ? '' : 's'}
                                </p>
                                <Muted>
                                    {failed.length > 0 &&
                                        `${failed.length} file${failed.length === 1 ? '' : 's'} could not be read`}
                                    {failed.length > 0 && result.issues.length > 0 && ' · '}
                                    {result.issues.length > 0 &&
                                        `${result.issues.length} issue${result.issues.length === 1 ? '' : 's'}`}
                                    {!result.issues.length && !failed.length && 'No issues found'}
                                    {result.skipped
                                        ? ` · ${result.skipped} more sitemaps not read`
                                        : ''}
                                </Muted>
                            </Fact>
                            <Band>Files · {result.files.length}</Band>
                            {result.files.map((f) => (
                                <div
                                    key={f.url}
                                    className="sec-row border-b border-slate-100 px-4 py-2 dark:border-white/5"
                                >
                                    <p className="font-mono text-xs break-all">{f.url}</p>
                                    <Muted>
                                        {f.kind === 'error'
                                            ? f.error
                                            : `${f.kind === 'index' ? 'Index of' : ''} ${f.count.toLocaleString('en')} ${f.kind === 'index' ? 'sitemaps' : 'URLs'} · ${(f.bytes / 1024).toFixed(1)} KB`}
                                    </Muted>
                                </div>
                            ))}
                            {result.issues.length > 0 && (
                                <>
                                    <Band>Issues · {result.issues.length}</Band>
                                    {result.issues.slice(0, 200).map((i, n) => (
                                        <div
                                            key={n}
                                            className="sec-row border-b border-slate-100 px-4 py-2 dark:border-white/5"
                                        >
                                            <p className="font-mono text-xs break-all">{i.at}</p>
                                            <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-200">
                                                {i.message}
                                            </p>
                                        </div>
                                    ))}
                                </>
                            )}
                        </aside>
                        <div className="flex min-w-0 flex-col lg:min-h-0">
                            {result.urls.length > 0 && (
                                <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 px-4 py-2 dark:border-white/10">
                                    <TextBox
                                        label="Filter"
                                        icon={Search01Icon}
                                        value={filter}
                                        onChange={setFilter}
                                        placeholder="Filter the URLs"
                                        className="sm:max-w-sm"
                                    />
                                    <span className="ml-auto text-xs text-slate-500 tabular-nums">
                                        {matching > shown.length
                                            ? `First ${shown.length} of ${matching.toLocaleString('en')}`
                                            : matching.toLocaleString('en')}
                                    </span>
                                </div>
                            )}
                            {!result.urls.length ? (
                                <p className="grid flex-1 place-items-center p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                                    {failed.length
                                        ? 'Check the file errors and try a reachable sitemap address.'
                                        : 'The sitemap lists no URLs.'}
                                </p>
                            ) : !shown.length ? (
                                <NoMatches title={`No URLs contain “${filter.trim()}”`}>
                                    Try part of a path, like /blog.
                                </NoMatches>
                            ) : (
                                <ul
                                    key={q}
                                    className="sec-cascade min-h-0 flex-1 divide-y divide-slate-100 lg:overflow-y-auto dark:divide-white/5"
                                >
                                    {shown.map((u, i) => (
                                        <li
                                            key={i}
                                            className="sec-row grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-1.5"
                                        >
                                            <span className="font-mono text-xs break-all">
                                                {u.loc}
                                            </span>
                                            <span className="text-xs text-slate-400 tabular-nums">
                                                {u.lastmod.slice(0, 10)}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    </div>
                )}
            </Motion>
        </Card>
    );
}

export default function RobotsPage({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'sitemap-check' ? (
        <SitemapCheck operation={operation} />
    ) : (
        <RobotsCheck operation={operation} />
    );
}
