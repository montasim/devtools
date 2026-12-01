import { Link01Icon, PlayIcon, SentIcon, StopIcon, UserIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CopyChip } from '@/features/json/components/result/cards-view';
import type { TaskId } from '@/features/json/tasks/registry';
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
import { METHODS, sendRequest } from '../network.functions';
import { activePairs, emptyPair, type Pair, PairEditor } from './kv-editor';
import { type ResponseData, ResponseView, statusTone } from './response-view';

type Method = (typeof METHODS)[number];
const METHOD_OPTIONS = METHODS.map((m) => ({ value: m, label: m }));
const BODY_TYPES = [
    { value: 'json', label: 'JSON' },
    { value: 'text', label: 'Text' },
    { value: 'form', label: 'Form (urlencoded)' },
] as const;
type BodyType = (typeof BODY_TYPES)[number]['value'];

/** The URL with the enabled params added to its query. */
function withParams(url: string, params: [string, string][]) {
    if (!params.length) return url;
    const q = params.map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
    return `${url}${url.includes('?') ? '&' : '?'}${q}`;
}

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

    const fullUrl = withParams(url.trim(), activePairs(params));
    const allHeaders = useMemo(() => {
        const h = activePairs(headers);
        const has = (n: string) => h.some(([k]) => k.toLowerCase() === n);
        if (auth === 'bearer' && token) h.push(['Authorization', `Bearer ${token}`]);
        if (auth === 'basic' && (user || password))
            h.push([
                'Authorization',
                `Basic ${btoa(String.fromCharCode(...new TextEncoder().encode(`${user}:${password}`)))}`,
            ]);
        if (body && !['GET', 'HEAD'].includes(method) && !has('content-type'))
            h.push([
                'Content-Type',
                bodyType === 'json'
                    ? 'application/json'
                    : bodyType === 'form'
                      ? 'application/x-www-form-urlencoded'
                      : 'text/plain',
            ]);
        return h;
    }, [auth, body, bodyType, headers, method, password, token, user]);
    const sendsBody = !!body && !['GET', 'HEAD'].includes(method);
    const jsonError = useMemo(() => {
        if (!sendsBody || bodyType !== 'json') return '';
        try {
            JSON.parse(body);
            return '';
        } catch (e) {
            return (e as Error).message;
        }
    }, [body, bodyType, sendsBody]);

    const run = async (
        req = { method, url: fullUrl, headers: allHeaders, body: sendsBody ? body : undefined },
    ) => {
        if (!req.url) return;
        setBusy(true);
        setError('');
        try {
            if (via === 'server') {
                const res = await send({
                    data: req,
                });
                if (res.ok) setResponse(res.response);
                else {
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

    const sample = () => {
        const target = 'https://httpbin.org/anything';
        setMethod('POST');
        setUrl(target);
        setParams([{ on: true, key: 'source', value: 'devtools' }, emptyPair()]);
        setBodyType('json');
        const json = '{\n  "name": "Ada",\n  "roles": ["admin", "editor"]\n}';
        setBody(json);
        setSection('body');
        void run({
            method: 'POST',
            url: `${target}?source=devtools`,
            headers: [...activePairs(headers), ['Content-Type', 'application/json']],
            body: json,
        });
    };
    const count = (p: Pair[]) => activePairs(p).length;
    return (
        <div data-enter-group className={SPLIT}>
            <Panel
                fill
                title="Request"
                actions={
                    url.trim() && (
                        <CopyChip
                            text={toCurl({
                                method,
                                url: fullUrl,
                                headers: allHeaders,
                                body: sendsBody ? body : null,
                            })}
                            what="cURL command"
                        />
                    )
                }
            >
                <div className="grid gap-2 border-b border-slate-200 p-3 dark:border-white/10">
                    <div className="flex flex-wrap items-center gap-2">
                        <BarSelect
                            label="Method"
                            value={method}
                            onChange={setMethod}
                            options={METHOD_OPTIONS}
                        />
                        <TextBox
                            label="URL"
                            icon={Link01Icon}
                            value={url}
                            onChange={setUrl}
                            onEnter={() => void run()}
                            placeholder="https://api.example.com/v1/items"
                            mono
                            type="url"
                            className="min-w-48 flex-1 sm:max-w-none"
                        />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <BarSelect
                            label="Send via"
                            value={via}
                            onChange={setVia}
                            options={[
                                { value: 'server', label: 'Server (no CORS, public only)' },
                                {
                                    value: 'browser',
                                    label: 'This browser (CORS, can reach localhost)',
                                },
                            ]}
                        />
                        <Button
                            variant="primary"
                            size="sm"
                            className="ml-auto px-3"
                            disabled={busy || !url.trim() || !!jsonError}
                            onClick={() => void run()}
                        >
                            <HugeiconsIcon icon={SentIcon} size={14} />
                            {busy ? 'Sending…' : 'Send'}
                        </Button>
                    </div>
                </div>
                <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 dark:border-white/10">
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
                            {jsonError && <ToolError message={`Not valid JSON: ${jsonError}`} />}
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
                                <SecretField label="Token" value={token} onChange={setToken} />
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
                title="Response"
                actions={
                    response && <ResultActions operation={operation} filename="response.txt" />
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
                        <Empty
                            task="api-request"
                            title="The response will appear here"
                            onSample={sample}
                        >
                            Pick a method, type the URL, add params, headers or a body, and press
                            Send.
                        </Empty>
                    )}
                </Motion>
            </Panel>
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

    const sample = () => {
        const list = [
            { url: 'https://httpbin.org/get', weight: 3 },
            { url: 'https://postman-echo.com/get', weight: 1 },
        ];
        setTargets(list);
        setAlgorithm('weighted');
        setTotal(40);
        setConcurrency(4);
        void run({ live: list, algorithm: 'weighted', n: 40, c: 4 });
    };
    return (
        <div data-enter-group className={SPLIT}>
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
                    <div className="grid gap-2 p-3">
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
                        <label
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
                        <Empty
                            task="api-load"
                            title="Latency and spread will appear here"
                            onSample={sample}
                        >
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
