import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    CancelCircleIcon,
    Link01Icon,
    GlobeIcon,
    Search01Icon,
    TextIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { usePreference } from '@/features/utilities/preferences';
import { TextBox } from '@/features/utilities/components/kit';
import { GroupBand } from '@/features/utilities/components/reference-page';
import { cn } from '@/lib/utils';

import { type CorsAsk, type CorsRow, judgeCors } from '../cors';
import { checkCors, METHODS } from '../network.functions';
import { statusTone } from './response-view';
import { urlError } from '@/lib/validate';
import { useHandedInput } from '@/features/library/paste-input';

type Method = (typeof METHODS)[number];
type Result = Awaited<ReturnType<typeof checkCors>>;
type Side = Result['preflight'];
const METHOD_OPTIONS = METHODS.filter((m) => m !== 'OPTIONS').map((m) => ({ value: m, label: m }));

const MARK = {
    good: {
        icon: CheckmarkCircle02Icon,
        tone: 'text-brand-600 dark:text-brand-400',
        label: 'Passes',
    },
    warn: { icon: AlertCircleIcon, tone: 'text-amber-600 dark:text-amber-400', label: 'Warning' },
    bad: { icon: CancelCircleIcon, tone: 'text-rose-600 dark:text-rose-400', label: 'Fails' },
};
const NOTE_TONE = {
    warn: 'text-amber-700 dark:text-amber-300',
    bad: 'text-rose-700 dark:text-rose-300',
};

/** What the page asks for against what the server allows, one row each. */
function Comparison({ rows }: { rows: CorsRow[] }) {
    return (
        <div role="table" aria-label="Asked and allowed">
            <div
                role="row"
                className="hidden h-9 grid-cols-[8.5rem_minmax(0,1fr)_minmax(0,1.4fr)_1.25rem] items-center gap-4 border-b border-slate-200 bg-slate-50 px-4 text-xs font-semibold tracking-wide text-slate-500 uppercase sm:grid dark:border-white/10 dark:bg-zinc-800/60 dark:text-slate-400"
            >
                <span role="columnheader" />
                <span role="columnheader">Page asks</span>
                <span role="columnheader">Server allows</span>
                <span role="columnheader" className="sr-only">
                    Result
                </span>
            </div>
            <div className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                {rows.map((r) => {
                    const mark = r.level === 'info' ? null : MARK[r.level];
                    return (
                        <div
                            key={r.label}
                            role="row"
                            className="sec-row grid grid-cols-[minmax(0,1fr)_1.25rem] gap-x-4 gap-y-1 px-4 py-2.5 text-sm sm:grid-cols-[8.5rem_minmax(0,1fr)_minmax(0,1.4fr)_1.25rem] sm:items-center"
                        >
                            <span
                                role="rowheader"
                                className="col-start-1 row-start-1 font-medium text-slate-900 sm:col-start-auto sm:row-start-auto dark:text-white"
                            >
                                {r.label}
                            </span>
                            <span
                                role="cell"
                                className="order-last col-span-2 font-mono text-xs break-all text-slate-700 sm:order-none sm:col-span-1 dark:text-slate-200"
                            >
                                <span className="text-slate-400 sm:hidden">Asks </span>
                                {r.asked || <span className="text-slate-400">–</span>}
                            </span>
                            <span
                                role="cell"
                                className="order-last col-span-2 font-mono text-xs break-all text-slate-700 sm:order-none sm:col-span-1 dark:text-slate-200"
                            >
                                <span className="text-slate-400 sm:hidden">Allows </span>
                                {r.allowed}
                            </span>
                            <span
                                role="cell"
                                className="col-start-2 row-start-1 justify-self-end sm:col-start-auto sm:row-start-auto"
                            >
                                {mark && (
                                    <HugeiconsIcon
                                        icon={mark.icon}
                                        size={16}
                                        className={mark.tone}
                                        aria-label={mark.label}
                                    />
                                )}
                            </span>
                            {r.note && r.level !== 'info' && r.level !== 'good' && (
                                <p
                                    role="cell"
                                    className={cn(
                                        'order-last col-span-2 text-xs sm:col-span-2 sm:col-start-2',
                                        NOTE_TONE[r.level],
                                    )}
                                >
                                    {r.note}
                                </p>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

/** The CORS headers each answer carried, verbatim: what the comparison was read from. */
function RawHeaders({ sides }: { sides: { title: string; side: Side }[] }) {
    return (
        <section aria-label="CORS headers">
            <GroupBand title="CORS headers" count="as sent" />
            <div
                className={cn(
                    'grid divide-slate-200 dark:divide-white/10',
                    sides.length > 1 && 'sm:grid-cols-2 sm:divide-x',
                )}
            >
                {sides.map(({ title, side }) => (
                    <div key={title} className="min-w-0 px-4 py-3">
                        <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-medium text-slate-700 dark:text-slate-200">
                                {title}
                            </span>
                            {side.ok && ` · ${side.status} · ${side.time} ms`}
                        </p>
                        {!side.ok ? (
                            <p className="text-xs text-rose-600 dark:text-rose-400">{side.error}</p>
                        ) : (
                            <dl className="grid gap-1 font-mono text-xs">
                                {side.headers
                                    .filter(([k]) => /^access-control-|^vary$/i.test(k))
                                    .map(([k, v]) => (
                                        <div key={k} className="break-all">
                                            <dt className="inline text-slate-500 dark:text-slate-400">
                                                {k}:{' '}
                                            </dt>
                                            <dd className="inline text-slate-900 dark:text-white">
                                                {v}
                                            </dd>
                                        </div>
                                    ))}
                                {!side.headers.some(([k]) => /^access-control-/i.test(k)) && (
                                    <p className="font-sans text-slate-500 dark:text-slate-400">
                                        No CORS headers.
                                    </p>
                                )}
                            </dl>
                        )}
                    </div>
                ))}
            </div>
        </section>
    );
}

/** Asks a URL the way a browser would (preflight, then the request) and says whether a page could read it. */
export default function CorsChecker({ operation }: { operation: Operation }) {
    const check = useServerFn(checkCors);
    const [url, setUrl] = usePreference('cors.url', '');
    const [origin, setOrigin] = usePreference('cors.origin', '');
    const [method, setMethod] = usePreference<Method>('cors.method', 'GET');
    const [headers, setHeaders] = usePreference('cors.headers', '');
    const [credentials, setCredentials] = usePreference('cors.credentials', false);
    const [result, setResult] = useState<{ ask: CorsAsk; data: Result } | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const run = async (o = { url, origin, method, headers, credentials }) => {
        if (urlError(o.url)) return;
        const ask: CorsAsk = {
            origin: o.origin.trim() || location.origin,
            method: o.method,
            headers: o.headers
                .split(',')
                .map((h) => h.trim().toLowerCase())
                .filter(Boolean),
            credentials: o.credentials,
        };
        setBusy(true);
        setError('');
        try {
            const data = await check({
                data: {
                    url: o.url.trim(),
                    origin: ask.origin,
                    method: o.method,
                    headers: ask.headers.join(', '),
                    credentials: o.credentials,
                },
            });
            setResult({ ask, data });
        } catch (e) {
            setResult(null);
            setError((e as Error).message || 'The check failed');
        } finally {
            setBusy(false);
        }
    };

    const verdict = useMemo(() => {
        if (!result) return null;
        const { preflight, actual } = result.data;
        return judgeCors(
            result.ask,
            preflight.ok ? preflight.headers : null,
            actual.ok ? actual.headers : null,
        );
    }, [result]);

    useHandedInput(operation.initialInput, url, setUrl, () => void run());

    const { publish } = operation;
    useEffect(() => {
        publish(
            verdict && result
                ? {
                      cards: [
                          {
                              label: 'Verdict',
                              text: verdict.allowed ? 'Allowed' : 'Blocked',
                              detail: `${result.ask.method} from ${result.ask.origin}`,
                          },
                          ...verdict.rows.map((r) => ({
                              label: r.label,
                              text: r.allowed,
                              detail: [r.asked && `asks ${r.asked}`, r.note]
                                  .filter(Boolean)
                                  .join(' · '),
                              group: 'Asked and allowed',
                          })),
                      ],
                      text: verdict.rows
                          .map(
                              (r) =>
                                  `${r.label}\tasks: ${r.asked || '-'}\tallows: ${r.allowed}\t${r.level}${r.note ? `\t${r.note}` : ''}`,
                          )
                          .join('\n'),
                  }
                : undefined,
        );
    }, [publish, result, verdict]);

    return (
        <Card label="CORS checker">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        {verdict && (
                            <ResultActions operation={operation} filename="cors-check.txt" />
                        )}
                        <Button
                            data-guide="cors-check"
                            variant="primary"
                            size="sm"
                            className="px-3"
                            disabled={busy || !!urlError(url)}
                            title={urlError(url) || undefined}
                            onClick={() => void run()}
                        >
                            <HugeiconsIcon icon={Search01Icon} size={14} />
                            {busy ? 'Checking…' : 'Check'}
                        </Button>
                    </>
                }
            >
                <div
                    data-guide="cors-url"
                    className="flex min-w-0 flex-1 basis-full sm:max-w-md sm:basis-auto"
                >
                    <TextBox
                        label="URL"
                        icon={Link01Icon}
                        invalid={url.trim() ? urlError(url) || undefined : undefined}
                        value={url}
                        onChange={setUrl}
                        onEnter={() => void run()}
                        placeholder="https://api.example.com/v1/items"
                        mono
                        type="url"
                    />
                </div>
                <div
                    data-guide="cors-origin"
                    className="flex min-w-0 flex-1 basis-full sm:max-w-56 sm:basis-auto"
                >
                    <TextBox
                        label="Origin"
                        icon={GlobeIcon}
                        value={origin}
                        onChange={setOrigin}
                        onEnter={() => void run()}
                        placeholder="Origin (this site if empty)"
                        mono
                    />
                </div>
                <div data-guide="cors-method">
                    <BarSelect
                        label="Method"
                        value={method}
                        onChange={setMethod}
                        options={METHOD_OPTIONS}
                    />
                </div>
                <TextBox
                    label="Request headers"
                    icon={TextIcon}
                    value={headers}
                    onChange={setHeaders}
                    onEnter={() => void run()}
                    placeholder="Headers: Authorization, X-Id"
                    mono
                    className="sm:max-w-56"
                />
                <label
                    data-guide="cors-credentials"
                    className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300"
                >
                    <Checkbox
                        checked={credentials}
                        onCheckedChange={(v) => setCredentials(v === true)}
                    />
                    With credentials
                </label>
            </Bar>
            <div data-guide="cors-result" className="flex min-h-0 flex-1 flex-col">
                <Motion
                    motionKey={
                        busy
                            ? 'busy'
                            : error
                              ? 'error'
                              : result
                                ? JSON.stringify(result.ask) + result.data.actual.ok
                                : 'empty'
                    }
                    className="min-h-0 flex-1 overflow-y-auto"
                >
                    {busy ? (
                        <WorkSkeleton kind="cors" label="Sending the preflight and the request…" />
                    ) : error || verdict?.failure ? (
                        <div className="p-4">
                            <ToolError
                                message={
                                    error ||
                                    (result && !result.data.actual.ok
                                        ? result.data.actual.error
                                        : result && !result.data.preflight.ok
                                          ? `The preflight failed: ${result.data.preflight.error}`
                                          : (verdict?.failure ?? ''))
                                }
                            />
                        </div>
                    ) : !result || !verdict ? (
                        <Empty
                            task="cors-check"
                            title="Whether a page could read it will appear here"
                        >
                            Type an API URL and the origin of the page that calls it. The check
                            sends the OPTIONS preflight and the request with that Origin, as a
                            browser would.
                        </Empty>
                    ) : (
                        <>
                            <div
                                className={cn(
                                    'flex items-center gap-3 px-4 py-3',
                                    verdict.allowed
                                        ? 'bg-brand-50 dark:bg-brand-500/10'
                                        : 'bg-rose-50 dark:bg-rose-500/10',
                                )}
                            >
                                <HugeiconsIcon
                                    icon={
                                        verdict.allowed ? CheckmarkCircle02Icon : CancelCircleIcon
                                    }
                                    size={22}
                                    className={
                                        verdict.allowed
                                            ? 'text-brand-600 dark:text-brand-400'
                                            : 'text-rose-600 dark:text-rose-400'
                                    }
                                />
                                <div className="min-w-0">
                                    <p className="font-semibold text-slate-900 dark:text-white">
                                        {verdict.allowed ? 'Allowed' : 'Blocked'}:{' '}
                                        {result.ask.method} from{' '}
                                        <span className="font-mono">{result.ask.origin}</span>
                                    </p>
                                    <p className="text-xs text-slate-600 dark:text-slate-300">
                                        {verdict.allowed
                                            ? 'A page on that origin can read the response.'
                                            : `${verdict.rows.filter((r) => r.level === 'bad').length} rule${verdict.rows.filter((r) => r.level === 'bad').length === 1 ? '' : 's'} below stop the browser from handing it over.`}{' '}
                                        {verdict.preflighted
                                            ? 'It sends a preflight first.'
                                            : 'A simple request: no preflight.'}
                                    </p>
                                </div>
                                {result.data.actual.ok && (
                                    <span
                                        className={cn(
                                            'ml-auto rounded-md px-2 py-0.5 font-mono text-xs ring-1 ring-inset',
                                            statusTone(result.data.actual.status),
                                        )}
                                    >
                                        {result.data.actual.status}
                                    </span>
                                )}
                            </div>
                            <Comparison rows={verdict.rows} />
                            <RawHeaders
                                sides={[
                                    ...(verdict.preflighted
                                        ? [
                                              {
                                                  title: 'Preflight (OPTIONS)',
                                                  side: result.data.preflight,
                                              },
                                          ]
                                        : []),
                                    {
                                        title: `Response (${result.ask.method === 'HEAD' ? 'HEAD' : 'GET'})`,
                                        side: result.data.actual,
                                    },
                                ]}
                            />
                        </>
                    )}
                </Motion>
            </div>
        </Card>
    );
}
