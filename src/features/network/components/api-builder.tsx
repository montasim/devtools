import { Link01Icon, PlayIcon, SentIcon, StopIcon, UserIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { Checkbox } from '@/components/ui/checkbox';
import { CopyChip } from '@/features/json/components/result/cards-view';
import type { TaskId } from '@/features/json/tasks/registry';
import { EVEN_SPLIT } from '@/features/security/components/layout';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import {
    BarSelect,
    Empty,
    Motion,
    Panel,
    SecretField,
    SPLIT,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { usePreference } from '@/features/utilities/preferences';
import { Chips, NumberField, TextBox } from '@/features/utilities/components/kit';
import { GroupBand } from '@/features/utilities/components/reference-page';
import { cn } from '@/lib/utils';

import { toCurl } from '../curl';
import {
    BODY_TYPES,
    type BodyType,
    jsonBodyError,
    sendsBody as sendsBodyFor,
    withContentType,
    withParams,
} from '../request';
import { METHODS, sendRequest } from '../network.functions';
import { activePairs, emptyPair, type Pair, PairEditor } from './kv-editor';
import { type ResponseData, ResponseView, statusTone } from './response-view';
import { urlError } from '@/lib/validate';
import { InspectorSection, ModeLayout, StatusSpacer } from '@/components/workspace/mode';
import { useVariables, VariablesSection } from './api-variables';
import { StatusNote } from '@/features/security/components/split-mode';

/** Requests sent in this tab, newest first: History in the inspector (never saved). */
type Sent = { method: string; url: string; status: number; at: number };

type Method = (typeof METHODS)[number];
const METHOD_OPTIONS = METHODS.map((m) => ({ value: m, label: m }));
const COMMON_METHODS: readonly Method[] = ['GET', 'POST', 'PUT', 'DELETE'];
const MORE = 'More' as Method;
const MORE_OPTIONS = [
    { value: MORE, label: 'More' },
    ...METHOD_OPTIONS.filter(({ value }) => !COMMON_METHODS.includes(value)),
];

/** Build a request; send it from the server (no CORS, public only) or from this browser (CORS applies). */
function Request({ operation }: { operation: Operation }) {
    const send = useServerFn(sendRequest);
    const [method, setMethod] = usePreference<Method>('api.method', 'GET');
    const [url, setUrl] = usePreference('api.url', '');
    const [params, setParams] = usePreference<Pair[]>('api.params', [emptyPair()]);
    const [headers, setHeaders] = usePreference<Pair[]>('api.headers', [
        { on: true, key: 'Accept', value: 'application/json' },
    ]);
    const [bodyType, setBodyType] = usePreference<BodyType>('api.bodyType', 'json');
    const [body, setBody] = usePreference('api.body', '');
    const [via, setVia] = usePreference<'server' | 'browser'>('api.via', 'server');
    const [section, setSection] = useState<'params' | 'headers' | 'body' | 'auth'>('params');
    // Credentials stay in memory only: never saved, never in Save or Share
    const [auth, setAuth] = useState<'none' | 'bearer' | 'basic'>('none');
    const [token, setToken] = useState('');
    const [user, setUser] = useState('');
    const [password, setPassword] = useState('');
    const [response, setResponse] = useState<ResponseData | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [history, setHistory] = useState<Sent[]>([]);
    const vars = useVariables();
    const remember = (status: number) =>
        setHistory((list) =>
            [{ method, url: url.trim(), status, at: Date.now() }, ...list].slice(0, 12),
        );

    const fullUrl = withParams(url.trim(), activePairs(params));
    const allHeaders = useMemo(() => {
        const h = activePairs(headers);
        if (auth === 'bearer' && token) h.push(['Authorization', `Bearer ${token}`]);
        if (auth === 'basic' && (user || password))
            h.push([
                'Authorization',
                `Basic ${btoa(String.fromCharCode(...new TextEncoder().encode(`${user}:${password}`)))}`,
            ]);
        return withContentType(h, method, body, bodyType);
    }, [auth, body, bodyType, headers, method, password, token, user]);
    const sendsBody = sendsBodyFor(method, body);
    const jsonError = useMemo(
        () => jsonBodyError(method, body, bodyType),
        [body, bodyType, method],
    );

    const run = async (
        // {{variables}} are filled in only here, for the request that goes out
        req = {
            method,
            url: vars.fill(fullUrl),
            headers: allHeaders.map(([k, v]) => [vars.fill(k), vars.fill(v)] as [string, string]),
            body: sendsBody ? vars.fill(body) : undefined,
        },
    ) => {
        if (!req.url) return;
        setBusy(true);
        setError('');
        try {
            if (via === 'server') {
                const res = await send({
                    data: req,
                });
                if (res.ok) {
                    setResponse(res.response);
                    remember(res.response.status);
                } else {
                    setResponse(null);
                    setError(res.error);
                }
            } else {
                const start = performance.now();
                const res = await fetch(req.url, req);
                const text = await res.text();
                setResponse({
                    status: res.status,
                    statusText: res.statusText,
                    headers: [...res.headers.entries()],
                    body: text,
                    size: new TextEncoder().encode(text).length,
                    time: Math.round(performance.now() - start),
                });
                remember(res.status);
            }
        } catch (e) {
            setResponse(null);
            setError(
                via === 'browser'
                    ? 'The browser blocked or couldn’t reach it. Usually CORS: the server doesn’t allow this site. Try Send via: Server.'
                    : (e as Error).message || 'The request failed',
            );
        } finally {
            setBusy(false);
        }
    };

    // Save / Share: the request (credentials left out) and the response
    const { publish } = operation;
    useEffect(() => {
        const safe = {
            method,
            url: fullUrl,
            headers: activePairs(headers),
            body: sendsBody ? body : null,
        };
        publish(
            response
                ? {
                      cards: [
                          { label: 'Request', text: toCurl(safe) },
                          {
                              label: 'Status',
                              text: `${response.status} ${response.statusText}`,
                              detail: `${response.time} ms`,
                          },
                          { label: 'Response body', text: response.body },
                      ],
                      text: response.body,
                  }
                : undefined,
        );
    }, [body, fullUrl, headers, method, publish, response, sendsBody]);

    const count = (p: Pair[]) => activePairs(p).length;
    const requestBar = (
        <>
            <div data-guide="address" className="flex min-w-0 flex-1 items-center gap-2">
                {/* Phones: one menu; wider: the common four as a switch, the rest under More */}
                <span className="sm:hidden">
                    <BarSelect
                        label="Method"
                        hideLabel
                        value={method}
                        onChange={setMethod}
                        options={METHOD_OPTIONS}
                    />
                </span>
                <Segmented
                    variant="spec"
                    ariaLabel="Method"
                    className="hidden shrink-0 sm:inline-flex"
                    value={method}
                    onChange={setMethod}
                    items={COMMON_METHODS.map((m) => ({ value: m, label: m }))}
                />
                <span className="hidden sm:inline-flex">
                    <BarSelect
                        label="More methods"
                        hideLabel
                        value={COMMON_METHODS.includes(method) ? MORE : method}
                        onChange={(value) => value !== MORE && setMethod(value)}
                        options={MORE_OPTIONS}
                    />
                </span>
                <TextBox
                    label="URL"
                    icon={Link01Icon}
                    invalid={url.trim() ? urlError(vars.fill(url)) || undefined : undefined}
                    value={url}
                    onChange={setUrl}
                    onEnter={() => !urlError(vars.fill(url)) && !jsonError && void run()}
                    placeholder="https://api.example.com/v1/items"
                    mono
                    type="url"
                    className="min-w-36 flex-1 basis-auto sm:max-w-none"
                />
            </div>
            <div data-guide="via">
                <BarSelect
                    label="Send via"
                    value={via}
                    onChange={setVia}
                    options={[
                        { value: 'server', label: 'Server' },
                        { value: 'browser', label: 'This browser' },
                    ]}
                />
            </div>
            {url.trim() && (
                <CopyChip
                    text={toCurl({
                        method,
                        url: fullUrl,
                        headers: allHeaders,
                        body: sendsBody ? body : null,
                    })}
                    what="cURL command"
                />
            )}
            <Button
                data-guide="send"
                variant="primary"
                size="sm"
                className="px-3"
                disabled={busy || !!urlError(vars.fill(url)) || !!jsonError}
                title={urlError(vars.fill(url)) || jsonError || undefined}
                onClick={() => void run()}
            >
                <HugeiconsIcon icon={SentIcon} size={14} />
                {busy ? 'Sending…' : 'Send'}
            </Button>
        </>
    );
    const last = history[0];
    return (
        <div data-enter-group className="flex h-full min-h-[420px] flex-col">
            <ModeLayout
                sheet="History and variables"
                options={requestBar}
                inspector={
                    <>
                        <InspectorSection title="History">
                            {history.length ? (
                                <ul className="grid">
                                    {history.map((h) => (
                                        <li key={h.at}>
                                            <button
                                                type="button"
                                                title="Open this request again"
                                                onClick={() => {
                                                    setMethod(h.method as Method);
                                                    setUrl(h.url);
                                                }}
                                                className="flex w-full items-center gap-2 rounded-md px-1.5 py-1 text-left hover:bg-surface-2"
                                            >
                                                <span className="w-12 shrink-0 font-mono text-[11px] font-semibold">
                                                    {h.method}
                                                </span>
                                                <span className="min-w-0 flex-1 truncate font-mono text-[11px]">
                                                    {h.url.replace(/^https?:\/\/[^/]+/, '') || '/'}
                                                </span>
                                                <span
                                                    className={cn(
                                                        'shrink-0 font-mono text-[11px]',
                                                        statusTone(h.status),
                                                    )}
                                                >
                                                    {h.status}
                                                </span>
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="m-0 text-subtle">
                                    Requests you send appear here; select one to open it again. Kept
                                    in this tab only, never saved.
                                </p>
                            )}
                        </InspectorSection>
                        <VariablesSection vars={vars} />
                    </>
                }
                status={
                    <>
                        {busy ? (
                            <StatusNote>Sending…</StatusNote>
                        ) : error ? (
                            <StatusNote tone="err">The request failed</StatusNote>
                        ) : response ? (
                            <StatusNote tone={response.status < 400 ? 'ok' : 'err'}>
                                {response.status} {response.statusText}
                            </StatusNote>
                        ) : (
                            <StatusNote>Type a URL and press Send</StatusNote>
                        )}
                        {response && !busy && <span>{response.time} ms</span>}
                        {last && (
                            <span>
                                Last sent{' '}
                                {new Date(last.at).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                })}
                            </span>
                        )}
                        <StatusSpacer />
                        <span>Copy as cURL from the bar</span>
                    </>
                }
            >
                <div className={cn(SPLIT, 'h-auto min-h-0 flex-1')}>
                    <Panel fill title="Request">
                        <div
                            data-guide="parts"
                            className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 dark:border-white/10"
                        >
                            <Chips
                                label="Part"
                                value={section}
                                onChange={setSection}
                                items={[
                                    {
                                        value: 'params',
                                        label: `Params${count(params) ? ` · ${count(params)}` : ''}`,
                                    },
                                    {
                                        value: 'headers',
                                        label: `Headers${count(headers) ? ` · ${count(headers)}` : ''}`,
                                    },
                                    { value: 'body', label: `Body${sendsBody ? ' ·' : ''}` },
                                    { value: 'auth', label: `Auth${auth !== 'none' ? ' ·' : ''}` },
                                ]}
                            />
                        </div>
                        <div key={section} className="sec-swap flex min-h-0 flex-1 flex-col">
                            {section === 'params' && (
                                <PairEditor
                                    pairs={params}
                                    onChange={setParams}
                                    keyLabel="Name"
                                    valueLabel="Value"
                                />
                            )}
                            {section === 'headers' && (
                                <PairEditor
                                    pairs={headers}
                                    onChange={setHeaders}
                                    keyLabel="Header"
                                    valueLabel="Value"
                                />
                            )}
                            {section === 'body' && (
                                <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
                                    <div className="flex items-center gap-2">
                                        <BarSelect
                                            label="Type"
                                            value={bodyType}
                                            onChange={setBodyType}
                                            options={BODY_TYPES}
                                        />
                                        {['GET', 'HEAD'].includes(method) && (
                                            <span className="text-xs text-slate-500">
                                                {method} requests don’t send a body
                                            </span>
                                        )}
                                    </div>
                                    <textarea
                                        value={body}
                                        onChange={(e) => setBody(e.target.value)}
                                        spellCheck={false}
                                        aria-label="Body"
                                        placeholder={
                                            bodyType === 'json'
                                                ? '{ "name": "Ada" }'
                                                : bodyType === 'form'
                                                  ? 'name=Ada&role=admin'
                                                  : 'Plain text'
                                        }
                                        className="min-h-40 flex-1 resize-none rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs outline-none focus:border-brand-400 focus:bg-white dark:border-white/10 dark:bg-white/5"
                                    />
                                    {jsonError && (
                                        <ToolError message={`Not valid JSON: ${jsonError}`} />
                                    )}
                                </div>
                            )}
                            {section === 'auth' && (
                                <div className="grid gap-3 p-3">
                                    <Chips
                                        label="Authentication"
                                        value={auth}
                                        onChange={setAuth}
                                        items={[
                                            { value: 'none', label: 'None' },
                                            { value: 'bearer', label: 'Bearer token' },
                                            { value: 'basic', label: 'Basic' },
                                        ]}
                                    />
                                    {auth === 'bearer' && (
                                        <SecretField
                                            label="Token"
                                            value={token}
                                            onChange={setToken}
                                        />
                                    )}
                                    {auth === 'basic' && (
                                        <>
                                            <TextBox
                                                label="Username"
                                                icon={UserIcon}
                                                value={user}
                                                onChange={setUser}
                                                placeholder="Username"
                                                className="sm:max-w-none"
                                            />
                                            <SecretField
                                                label="Password"
                                                value={password}
                                                onChange={setPassword}
                                            />
                                        </>
                                    )}
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Kept in this tab only: never saved, shared or put in Save.
                                    </p>
                                </div>
                            )}
                        </div>
                    </Panel>
                    <Panel
                        fill
                        flush
                        guide="response"
                        title="Response"
                        actions={
                            response && (
                                <ResultActions operation={operation} filename="response.txt" />
                            )
                        }
                    >
                        <Motion
                            motionKey={
                                busy
                                    ? 'busy'
                                    : error
                                      ? 'error'
                                      : response
                                        ? `${response.time}${response.size}`
                                        : 'empty'
                            }
                            className="flex min-h-0 flex-1 flex-col"
                        >
                            {busy ? (
                                <WorkSkeleton kind="http" label="Sending the request…" />
                            ) : error ? (
                                <div className="p-4">
                                    <ToolError message={error} />
                                </div>
                            ) : response ? (
                                <ResponseView response={response} />
                            ) : (
                                <Empty task="api-request" title="The response will appear here">
                                    Pick a method, type the URL, add params, headers or a body, and
                                    press Send.
                                </Empty>
                            )}
                        </Motion>
                    </Panel>
                </div>
            </ModeLayout>
        </div>
    );
}

/* ---------------------------------------------------------------------------------------------- */

interface Target {
    url: string;
    weight: number;
}
interface Hit {
    target: number;
    status: number;
    ms: number;
    ok: boolean;
    at: number;
}
const ALGORITHMS = [
    { value: 'round-robin', label: 'Round robin' },
    { value: 'weighted', label: 'Weighted' },
    { value: 'random', label: 'Random' },
    { value: 'fastest', label: 'Fastest so far' },
] as const;
type Algorithm = (typeof ALGORITHMS)[number]['value'];
const pct = (sorted: number[], p: number) =>
    sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : 0;

/** Many requests from this browser, spread over targets by an algorithm, timed. Capped so it stays a test. */
function LoadTest({ operation }: { operation: Operation }) {
    const [targets, setTargets] = usePreference<Target[]>('load.targets', [{ url: '', weight: 1 }]);
    const [method, setMethod] = usePreference<'GET' | 'HEAD'>('load.method', 'GET');
    const [total, setTotal] = usePreference('load.total', 50);
    const [concurrency, setConcurrency] = usePreference('load.concurrency', 5);
    const [algorithm, setAlgorithm] = usePreference<Algorithm>('load.algorithm', 'round-robin');
    const [readable, setReadable] = usePreference('load.cors', false);
    const [hits, setHits] = useState<Hit[]>([]);
    const [running, setRunning] = useState(false);
    const stop = useRef(false);
    const live = targets.filter((t) => /^https?:\/\//i.test(t.url.trim()));
    const n = Math.max(1, Math.min(1000, Math.round(total)));
    const c = Math.max(1, Math.min(20, Math.round(concurrency)));

    const run = async (cfg = { live, algorithm, n, c }) => {
        const { live, algorithm, n, c } = cfg;
        if (!live.length) return;
        stop.current = false;
        setHits([]);
        setRunning(true);
        let next = 0;
        let rr = 0;
        const done: Hit[] = [];
        const avg = (i: number) => {
            const own = done.filter((h) => h.target === i);
            return own.length ? own.reduce((s, h) => s + h.ms, 0) / own.length : 0;
        };
        const pick = () => {
            if (algorithm === 'random') return Math.floor(Math.random() * live.length);
            if (algorithm === 'fastest')
                return live.map((_, i) => i).sort((a, b) => avg(a) - avg(b))[0];
            if (algorithm === 'weighted') {
                const w = live.map((t) => Math.max(0, t.weight || 0));
                // All weights zero: spread evenly
                if (!w.some(Boolean)) w.fill(1);
                let r = Math.random() * w.reduce((a, b) => a + b, 0);
                for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i;
                return w.length - 1;
            }
            return rr++ % live.length;
        };
        const worker = async () => {
            while (!stop.current && next < n) {
                next++;
                const target = pick();
                const start = performance.now();
                let status = 0;
                try {
                    const res = await fetch(live[target].url.trim(), {
                        method,
                        mode: readable ? 'cors' : 'no-cors',
                        cache: 'no-store',
                    });
                    status = res.type === 'opaque' ? -1 : res.status;
                } catch {
                    status = 0;
                }
                const hit = {
                    target,
                    status,
                    ms: Math.round(performance.now() - start),
                    ok: status === -1 || (status >= 200 && status < 400),
                    at: Date.now(),
                };
                done.push(hit);
                setHits([...done]);
            }
        };
        await Promise.all(Array.from({ length: c }, worker));
        setRunning(false);
    };

    const stats = useMemo(() => {
        if (!hits.length) return null;
        const ms = hits.map((h) => h.ms).sort((a, b) => a - b);
        const span = (hits[hits.length - 1].at - hits[0].at) / 1000 || 1;
        return {
            ok: hits.filter((h) => h.ok).length,
            avg: Math.round(ms.reduce((a, b) => a + b, 0) / ms.length),
            p50: pct(ms, 50),
            p95: pct(ms, 95),
            rps: hits.length / span,
            per: live.map((t, i) => {
                const own = hits.filter((h) => h.target === i);
                return {
                    url: t.url,
                    count: own.length,
                    ok: own.filter((h) => h.ok).length,
                    avg: own.length
                        ? Math.round(own.reduce((s, h) => s + h.ms, 0) / own.length)
                        : 0,
                };
            }),
        };
    }, [hits, live]);

    const { publish } = operation;
    useEffect(() => {
        publish(
            stats && !running
                ? {
                      cards: [
                          {
                              label: 'Requests',
                              text: `${hits.length} (${stats.ok} answered)`,
                              detail: `${c} at a time, ${algorithm}`,
                          },
                          {
                              label: 'Latency',
                              text: `avg ${stats.avg} ms · p50 ${stats.p50} ms · p95 ${stats.p95} ms`,
                          },
                          ...stats.per.map((p) => ({
                              label: p.url,
                              text: `${p.count} requests · avg ${p.avg} ms`,
                              group: 'Targets',
                          })),
                      ],
                      text: stats.per.map((p) => `${p.url}\t${p.count}\t${p.avg} ms`).join('\n'),
                  }
                : undefined,
        );
    }, [algorithm, c, hits.length, publish, running, stats]);

    return (
        <div data-enter-group className={EVEN_SPLIT}>
            <Panel
                fill
                flush
                title="Targets"
                actions={
                    running ? (
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            onClick={() => (stop.current = true)}
                        >
                            <HugeiconsIcon icon={StopIcon} size={14} />
                            Stop
                        </Button>
                    ) : (
                        <Button
                            data-guide="run"
                            variant="primary"
                            size="sm"
                            className="px-3"
                            disabled={!live.length}
                            onClick={() => void run()}
                        >
                            <HugeiconsIcon icon={PlayIcon} size={14} />
                            Run
                        </Button>
                    )
                }
            >
                <div className="min-h-0 flex-1 overflow-y-auto">
                    <div data-guide="targets" className="grid gap-2 p-3">
                        {targets.map((t, i) => (
                            <div
                                key={i}
                                className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2"
                            >
                                <TextBox
                                    label={`Target ${i + 1}`}
                                    icon={Link01Icon}
                                    value={t.url}
                                    onChange={(v) =>
                                        setTargets(
                                            targets.map((x, j) => (j === i ? { ...x, url: v } : x)),
                                        )
                                    }
                                    placeholder="https://server-1.example.com/health"
                                    mono
                                    type="url"
                                    className="sm:max-w-none"
                                />
                                <NumberField
                                    label="Weight"
                                    value={t.weight}
                                    onChange={(v) =>
                                        setTargets(
                                            targets.map((x, j) =>
                                                j === i ? { ...x, weight: v } : x,
                                            ),
                                        )
                                    }
                                    min={0}
                                    width="w-16"
                                />
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    // The only target stays; keep its slot so the row does not shift.
                                    className={targets.length === 1 ? 'invisible' : undefined}
                                    disabled={targets.length === 1}
                                    onClick={() => setTargets(targets.filter((_, j) => j !== i))}
                                    aria-label="Remove target"
                                >
                                    ✕
                                </Button>
                            </div>
                        ))}
                        <Button
                            variant="ghost"
                            size="sm"
                            className="justify-self-start"
                            onClick={() => setTargets([...targets, { url: '', weight: 1 }])}
                        >
                            Add target
                        </Button>
                    </div>
                    <GroupBand title="Settings" count="" />
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 p-3">
                        <div
                            data-guide="routing"
                            className="flex flex-wrap items-center gap-x-4 gap-y-3"
                        >
                            <BarSelect
                                label="Method"
                                value={method}
                                onChange={setMethod}
                                options={[
                                    { value: 'GET', label: 'GET' },
                                    { value: 'HEAD', label: 'HEAD' },
                                ]}
                            />
                            <BarSelect
                                label="Routing"
                                value={algorithm}
                                onChange={setAlgorithm}
                                options={ALGORITHMS}
                            />
                        </div>
                        <div
                            data-guide="volume"
                            className="flex flex-wrap items-center gap-x-4 gap-y-3"
                        >
                            <NumberField
                                label="Requests"
                                value={total}
                                onChange={setTotal}
                                min={1}
                                width="w-20"
                            />
                            <NumberField
                                label="At a time"
                                value={concurrency}
                                onChange={setConcurrency}
                                min={1}
                                width="w-16"
                            />
                        </div>
                        <label
                            data-guide="status"
                            className="flex cursor-pointer items-center gap-1.5 text-xs"
                            title="Read status codes (the servers must allow this site with CORS)"
                        >
                            <Checkbox
                                checked={readable}
                                onCheckedChange={(v) => setReadable(v === true)}
                            />
                            Read status codes
                        </label>
                    </div>
                    <p className="px-3 pb-3 text-xs text-slate-500 dark:text-slate-400">
                        Sent from this browser, up to 1,000 requests and 20 at a time. Only test
                        servers you run.
                        {!readable && ' Without CORS the status is hidden; timings still count.'}
                    </p>
                </div>
            </Panel>
            <Panel
                fill
                flush
                guide="results"
                title="Results"
                actions={
                    stats &&
                    !running && <ResultActions operation={operation} filename="load-test.txt" />
                }
            >
                <Motion
                    motionKey={hits.length ? 'run' : 'empty'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {!hits.length ? (
                        <Empty task="api-load" title="Latency and spread will appear here">
                            Add the servers to spread requests over, pick a routing rule, and press
                            Run.
                        </Empty>
                    ) : (
                        <>
                            <div className="grid gap-2 px-4 py-3">
                                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                                    <span className="tabular-nums">
                                        {hits.length} of {n} {running ? 'sent…' : 'done'}
                                    </span>
                                    {stats && (
                                        <span className="tabular-nums">
                                            {stats.rps.toFixed(1)} req/s
                                        </span>
                                    )}
                                </div>
                                <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                                    <span
                                        className="block h-full rounded-full bg-brand-500 transition-[width]"
                                        style={{ width: `${(hits.length / n) * 100}%` }}
                                    />
                                </div>
                            </div>
                            {stats && (
                                <div className="grid grid-cols-4 gap-px border-y border-slate-200 bg-slate-200 dark:border-white/10 dark:bg-white/10">
                                    {[
                                        [
                                            'Answered',
                                            `${Math.round((stats.ok / hits.length) * 100)}%`,
                                        ],
                                        ['Average', `${stats.avg} ms`],
                                        ['p50', `${stats.p50} ms`],
                                        ['p95', `${stats.p95} ms`],
                                    ].map(([k, v]) => (
                                        <div
                                            key={k}
                                            className="bg-white px-4 py-2.5 dark:bg-zinc-900"
                                        >
                                            <p className="text-xs text-slate-500">{k}</p>
                                            <p className="text-base font-semibold tabular-nums">
                                                {v}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {stats && (
                                <ul className="divide-y divide-slate-100 dark:divide-white/5">
                                    {stats.per.map((p) => (
                                        <li
                                            key={p.url}
                                            className="grid grid-cols-[minmax(0,1fr)_8rem_4.5rem] items-center gap-3 px-4 py-2 text-xs"
                                        >
                                            <span className="truncate font-mono">{p.url}</span>
                                            <span className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                                                <span
                                                    className="block h-full rounded-full bg-sky-500"
                                                    style={{
                                                        width: `${(p.count / hits.length) * 100}%`,
                                                    }}
                                                />
                                            </span>
                                            <span className="text-right text-slate-500 tabular-nums">
                                                {p.count} · {p.avg} ms
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <GroupBand title="Requests" count={String(hits.length)} />
                            <ol className="min-h-0 flex-1 overflow-y-auto font-mono text-xs">
                                {hits
                                    .slice(-200)
                                    .reverse()
                                    .map((h, i) => (
                                        <li
                                            key={hits.length - i}
                                            className="flex items-center gap-3 border-b border-slate-100 px-4 py-1.5 dark:border-white/5"
                                        >
                                            <span className="w-8 text-slate-400 tabular-nums">
                                                #{hits.length - i}
                                            </span>
                                            <span
                                                className={cn(
                                                    'rounded px-1.5 ring-1 ring-inset',
                                                    statusTone(h.status < 0 ? 200 : h.status),
                                                )}
                                            >
                                                {h.status < 0 ? 'sent' : h.status || 'failed'}
                                            </span>
                                            <span className="min-w-0 flex-1 truncate text-slate-600 dark:text-slate-300">
                                                {live[h.target]?.url}
                                            </span>
                                            <span className="text-slate-500 tabular-nums">
                                                {h.ms} ms
                                            </span>
                                        </li>
                                    ))}
                            </ol>
                        </>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

export default function ApiBuilder({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'api-load' ? (
        <LoadTest operation={operation} />
    ) : (
        <Request operation={operation} />
    );
}
