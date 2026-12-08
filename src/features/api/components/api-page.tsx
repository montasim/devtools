import {
    CodeIcon,
    File01Icon,
    Key01Icon,
    LinkSquare02Icon,
    Note01Icon,
    RefreshIcon,
    SentIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';

import { Button } from '@/components/ui/button';
import { FullScreenButton } from '@/components/ui/full-screen-button';
import { Segmented } from '@/components/ui/segmented';
import { DownloadButton } from '@/features/json/components/download-button';
import { CodeView } from '@/features/json/components/result/code-view';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import type { DownloadFormat } from '@/features/json/download/formats';
import { useDownload } from '@/features/json/download/use-download';
import type { Language } from '@/features/json/engine';
import { TASKS, type TaskId } from '@/features/json/tasks/registry';
import { sizeLabel } from '@/features/json/tasks/run-task';
import { ToolError } from '@/features/security/components/security-results';
import {
    BarSelect,
    Empty,
    Motion,
    Panel,
    SecretBox,
    SPLIT,
} from '@/features/security/components/security-ui';
import type { Operation, Report } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { useFullScreen } from '@/hooks/use-full-screen';
import { useHost } from '@/hooks/use-host';
import { cn } from '@/lib/utils';

import { type Endpoint, inputAbout } from '../endpoint';
import { API_ENDPOINTS } from '../endpoints';
import {
    API_EXAMPLE_LANGUAGES,
    apiRequestExample,
    type ApiExampleLanguage,
} from '../request-examples';
import { apiKeyError } from '@/lib/validate';
import { FieldError } from '@/features/utilities/components/kit';
const pretty = (v: unknown) => JSON.stringify(v, null, 2);
const LINK = 'font-medium text-brand-700 hover:underline dark:text-brand-300';
const muted = 'text-xs text-slate-500 dark:text-slate-400';

/* ---------------------------------------------------------------------------------------------- */
/* Reference, read from the endpoint's own definition */

/** One documented field: its name, type, whether it is required or its default, and what it is. */
interface Field {
    name: string;
    type: string;
    about?: string;
    required?: boolean;
    fallback?: unknown;
}

interface SchemaNode {
    type?: string | string[];
    enum?: unknown[];
    const?: unknown;
    anyOf?: SchemaNode[];
    description?: string;
    default?: unknown;
}
const typeOf = (p: SchemaNode): string =>
    p.anyOf
        ? p.anyOf.map(typeOf).join(' | ')
        : p.enum
          ? p.enum.map((v) => JSON.stringify(v)).join(' | ')
          : p.const !== undefined
            ? JSON.stringify(p.const)
            : Array.isArray(p.type)
              ? p.type.join(' | ')
              : (p.type ?? 'any');

/** The whole request body as a zod schema: input (or a and b) plus the options. */
function bodySchema(e: Endpoint) {
    const input = () => (e.input === 'text' ? z.string() : z.unknown());
    return z.object({
        ...(e.input === 'none'
            ? {}
            : e.pair
              ? {
                    a: input().describe(`The original: ${inputAbout(e)}`),
                    b: input().describe(`The changed version: ${inputAbout(e)}`),
                }
              : { input: input().describe(`What to work on: ${inputAbout(e)}`) }),
        options: e.options.optional(),
    });
}

function requestFields(e: Endpoint): Field[] {
    const type = e.input === 'text' ? 'string' : 'JSON | string';
    const fields: Field[] =
        e.input === 'none'
            ? []
            : e.pair
              ? [
                    { name: 'a', type, required: true, about: `The original: ${inputAbout(e)}` },
                    {
                        name: 'b',
                        type,
                        required: true,
                        about: `The changed version: ${inputAbout(e)}`,
                    },
                ]
              : [
                    {
                        name: 'input',
                        type,
                        required: true,
                        about: `What to work on: ${inputAbout(e)}`,
                    },
                ];
    const schema = z.toJSONSchema(e.options, { io: 'input', unrepresentable: 'any' }) as {
        properties?: Record<string, SchemaNode>;
    };
    for (const [name, p] of Object.entries(schema.properties ?? {}))
        fields.push({
            name: `options.${name}`,
            type: typeOf(p),
            about: p.description,
            fallback: p.default,
        });
    return fields;
}

const kindOf = (v: unknown) => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);

/** The JSON reply's shape, as JSON Schema, from the endpoint's documented example. */
const responseSchema = (e: Endpoint) => ({
    type: 'object',
    required: ['task', 'result'],
    properties: {
        task: { type: 'string', const: e.slug },
        result: {
            type: 'object',
            properties: Object.fromEntries(
                Object.entries(e.example.result).map(([k, v]) => [k, { type: kindOf(v) }]),
            ),
        },
    },
});

/** The language an endpoint's `result.output` is in, for the body that was sent. */
function outputLanguage(e: Endpoint, body: string): Language {
    if (typeof e.output !== 'function') return e.output ?? 'text';
    try {
        const sent = JSON.parse(body) as { options?: unknown };
        const o = e.options.safeParse(sent.options ?? {});
        return o.success ? e.output(o.data as Record<string, unknown>) : 'text';
    } catch {
        return 'text';
    }
}
/** File extension and type for each output language. */
const FILE: Partial<Record<Language, [string, string]>> = {
    json: ['json', 'application/json'],
    yaml: ['yaml', 'application/yaml'],
    toml: ['toml', 'application/toml'],
    env: ['env', 'text/plain'],
    typescript: ['ts', 'text/typescript'],
    csv: ['csv', 'text/csv'],
    xml: ['xml', 'application/xml'],
    toon: ['toon', 'text/plain'],
    sql: ['sql', 'application/sql'],
    html: ['html', 'text/html'],
    markdown: ['md', 'text/markdown'],
    css: ['css', 'text/css'],
};
const fileOf = (language: Language) => FILE[language] ?? ['txt', 'text/plain'];

const languageOfMime = (mime: string): Language =>
    /json/.test(mime)
        ? 'json'
        : /yaml/.test(mime)
          ? 'yaml'
          : /typescript/.test(mime)
            ? 'typescript'
            : /xml/.test(mime)
              ? 'xml'
              : /csv/.test(mime)
                ? 'csv'
                : /markdown/.test(mime)
                  ? 'markdown'
                  : /sql/.test(mime)
                    ? 'sql'
                    : /html/.test(mime)
                      ? 'html'
                      : 'text';

/** What Save / Share would keep. The key the person typed (and a secret reply) is never part of it. */
function report(e: Endpoint, url: string, response: string): Report {
    const cards = [
        { label: 'Endpoint', text: `POST ${url}`, detail: e.description },
        { label: 'cURL', text: apiRequestExample('curl', url, e.example.body) },
        { label: 'JavaScript', text: apiRequestExample('javascript', url, e.example.body) },
        // A reply with new passwords or a private key is never kept
        ...(response && !e.secretReply ? [{ label: 'Last response', text: response }] : []),
    ];
    return {
        cards,
        text: cards
            .map(({ label, text, detail }) => [label, ...(detail ? [detail] : []), text].join('\n'))
            .join('\n\n'),
    };
}

/* ---------------------------------------------------------------------------------------------- */
/* Parts */

const STATUS: Record<number, string> = {
    200: 'OK',
    400: 'Bad request',
    401: 'Unauthorized',
    404: 'Not found',
    413: 'Too large',
    422: 'Unprocessable',
    429: 'Too many requests',
    500: 'Server error',
    503: 'Unavailable',
};

function StatusPill({ status }: { status: number }) {
    const tone =
        status < 300
            ? 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30'
            : status < 500
              ? 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30'
              : 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30';
    return (
        <span
            className={cn(
                'sec-pop inline-flex h-6 shrink-0 items-center gap-1.5 rounded-md px-2 font-mono text-xs font-semibold whitespace-nowrap ring-1 ring-inset',
                tone,
            )}
        >
            <span aria-hidden className="size-1.5 rounded-full bg-current" />
            {status} {STATUS[status] ?? ''}
        </span>
    );
}

/** The strip under a card's header: its tabs on the left, the tab's own controls on the right. */
function TabBar<T extends string>({
    label,
    value,
    onChange,
    tabs,
    children,
    guide,
}: {
    label: string;
    value: T;
    onChange: (tab: T) => void;
    tabs: { value: T; label: string }[];
    children?: ReactNode;
    guide?: string;
}) {
    return (
        <div
            data-guide={guide}
            className="flex min-h-11 shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/60 px-4 py-1.5 dark:border-white/10 dark:bg-white/[0.02]"
        >
            <Segmented
                variant="options"
                ariaLabel={label}
                value={value}
                onChange={onChange}
                items={tabs}
            />
            {children && <div className="ml-auto flex min-w-0 items-center gap-2">{children}</div>}
        </div>
    );
}

/** A tab's scrolling area; its content crossfades when the tab (or what it shows) changes. */
function TabBody({ motionKey, children }: { motionKey: string; children: ReactNode }) {
    return (
        <div className="panel-scroll relative flex min-h-72 flex-1 flex-col overflow-auto xl:min-h-0">
            <Motion motionKey={motionKey} className="flex min-h-full flex-1 flex-col">
                {children}
            </Motion>
        </div>
    );
}

function Code({ text, language }: { text: string; language: Language }) {
    return (
        <div className="min-w-0 flex-1 overflow-x-auto">
            <CodeView text={text} language={language} wrap={false} />
        </div>
    );
}

function Fields({ fields }: { fields: Field[] }) {
    return (
        <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
            {fields.map((f) => (
                <li key={f.name} className="grid gap-1 px-4 py-3">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <code className="text-[13px] font-semibold text-slate-900 dark:text-white">
                            {f.name}
                        </code>
                        <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300">
                            {f.type}
                        </span>
                        {f.required && (
                            <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                                required
                            </span>
                        )}
                        {f.fallback !== undefined && (
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                                default <code>{JSON.stringify(f.fallback)}</code>
                            </span>
                        )}
                    </div>
                    {f.about && <p className={muted}>{f.about}</p>}
                </li>
            ))}
        </ul>
    );
}

/* ---------------------------------------------------------------------------------------------- */

interface Reply {
    id: number;
    /** The request that was sent (Raw re-sends it with ?raw=). */
    path: string;
    body: string;
    key: string;
    status: number;
    ms: number;
    text: string;
    data: unknown;
    left: string | null;
}
interface RawReply {
    id: string;
    status: number;
    text: string;
    language: Language;
}

type RequestTab = 'body' | 'params' | 'schema';
type ResponseTab = 'response' | 'output' | 'raw' | 'schema';
type ApiPane = 'example' | 'request' | 'response';

const NO_ENDPOINTS: Endpoint[] = [];
const fullScreenPane = 'fixed inset-0 z-40 flex flex-col bg-white dark:bg-zinc-900';

/** A tool's API tab: a Request card (body, parameters, schema, code) and a Response card. */
export default function ApiPage({ task, operation }: { task: TaskId; operation: Operation }) {
    const host = useHost();
    const origin = host ? window.location.origin : 'http://localhost:3100';
    const tool = TASKS[task].tool;
    const endpoints = API_ENDPOINTS[tool] ?? NO_ENDPOINTS;
    const [slug, setSlug] = useState(endpoints[0]?.slug ?? '');
    const endpoint = endpoints.find((e) => e.slug === slug) ?? endpoints[0];
    const path = `/api/v1/tools/${tool}/${endpoint.slug}`;
    const url = `${origin}${path}`;
    const [requestTab, setRequestTab] = useState<RequestTab>('body');
    const [responseTab, setResponseTab] = useState<ResponseTab>('response');
    const [language, setLanguage] = useState<ApiExampleLanguage>('curl');
    const [activePane, setActivePane] = useState<ApiPane>('example');
    const { full, toggle } = useFullScreen();
    const isFull = (pane: ApiPane) => full && activePane === pane;
    const togglePane = (pane: ApiPane) => {
        if (!full || activePane === pane) toggle();
        setActivePane(pane);
    };
    // Kept in memory only: never saved, shared or put in a URL
    const [key, setKey] = useState('');
    const example = pretty(endpoint.example.body);
    const [body, setBody] = useState(example);
    const [reply, setReply] = useState<Reply | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [rawKind, setRawKind] = useState('1');
    const [raw, setRaw] = useState<RawReply | null>(null);
    const [rawBusy, setRawBusy] = useState(false);
    const rawAsked = useRef('');
    const { publish } = operation;
    useEffect(() => {
        publish(report(endpoint, url, reply?.text ?? ''));
    }, [endpoint, url, reply, publish]);

    const pick = (next: string) => {
        const e = endpoints.find((x) => x.slug === next);
        if (!e) return;
        setSlug(next);
        setBody(pretty(e.example.body));
        setReply(null);
        setRaw(null);
        setRawKind('1');
        setError('');
    };
    const fields = useMemo(() => requestFields(endpoint), [endpoint]);
    const requestSchemaText = useMemo(
        () => pretty(z.toJSONSchema(bodySchema(endpoint), { io: 'input', unrepresentable: 'any' })),
        [endpoint],
    );
    const responseSchemaText = useMemo(() => pretty(responseSchema(endpoint)), [endpoint]);
    const snippet = apiRequestExample(language, url, endpoint.example.body);
    const snippetLanguage =
        language === 'javascript' || language === 'typescript' ? language : 'text';
    const rawKinds = ['1', ...Object.keys(endpoint.raws ?? {})];
    const valid = useMemo(() => {
        try {
            JSON.parse(body);
            return true;
        } catch {
            return false;
        }
    }, [body]);
    const ready = !apiKeyError(key) && valid && !busy;

    const run = async () => {
        if (!ready) return;
        setReply(null);
        setRaw(null);
        rawAsked.current = '';
        setError('');
        setBusy(true);
        const started = performance.now();
        try {
            const res = await fetch(path, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${key.trim()}`,
                    'Content-Type': 'application/json',
                },
                body,
            });
            const text = await res.text();
            let data: unknown = null;
            try {
                data = JSON.parse(text);
            } catch {
                // a plain-text error from a proxy: shown as it came
            }
            setReply({
                id: started,
                path,
                body,
                key: key.trim(),
                status: res.status,
                ms: Math.round(performance.now() - started),
                text: data === null ? text : pretty(data),
                data,
                left: res.headers.get('x-ratelimit-remaining'),
            });
            if (responseTab === 'schema') setResponseTab('response');
        } catch {
            setError('The request could not be completed. Check your connection and try again.');
        } finally {
            setBusy(false);
        }
    };

    // Raw: the same request again with ?raw=…, only when the Raw tab is open
    const rawId = reply ? `${reply.id}:${rawKind}` : '';
    useEffect(() => {
        if (responseTab !== 'raw' || !reply || reply.status !== 200) return;
        if (rawAsked.current === rawId) return;
        rawAsked.current = rawId;
        setRawBusy(true);
        void fetch(`${reply.path}?raw=${rawKind}`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${reply.key}`, 'Content-Type': 'application/json' },
            body: reply.body,
        })
            .then(async (res) => {
                const text = await res.text();
                const mime = res.headers.get('content-type') ?? '';
                const isJson = /json/.test(mime);
                let shown = text;
                if (isJson)
                    try {
                        shown = pretty(JSON.parse(text));
                    } catch {
                        // keep as sent
                    }
                setRaw({
                    id: rawId,
                    status: res.status,
                    text: shown,
                    language: res.ok ? languageOfMime(mime) : 'json',
                });
            })
            .catch(() =>
                setRaw({
                    id: rawId,
                    status: 0,
                    text: 'The request could not be completed.',
                    language: 'text',
                }),
            )
            .finally(() => setRawBusy(false));
    }, [responseTab, reply, rawKind, rawId]);

    // What the reply says, read once for the Output tab and the error notice
    const data = reply?.data as {
        result?: Record<string, unknown>;
        error?: { message?: string; hint?: string; line?: number; col?: number };
    } | null;
    const output =
        data?.result === undefined
            ? null
            : typeof data.result.output === 'string'
              ? { text: data.result.output, language: outputLanguage(endpoint, reply?.body ?? '') }
              : { text: pretty(data.result), language: 'json' as Language };
    const apiError = data?.error
        ? [
              data.error.message,
              data.error.line ? `Line ${data.error.line}, column ${data.error.col}.` : '',
              data.error.hint ?? '',
          ]
              .filter(Boolean)
              .join(' ')
        : reply && reply.status >= 400
          ? `The API answered ${reply.status}.`
          : '';

    const copyText =
        responseTab === 'schema'
            ? responseSchemaText
            : responseTab === 'raw'
              ? raw?.id === rawId
                  ? raw.text
                  : ''
              : responseTab === 'output'
                ? (output?.text ?? '')
                : (reply?.text ?? '');

    // Download: the reply, its output, the raw output (once fetched), the schema, and the whole call as a page
    const download = useDownload();
    const formats: DownloadFormat[] = [];
    const add = (id: string, label: string, hint: string, text: string, language: Language) => {
        const [ext, mime] = fileOf(language);
        formats.push({
            id,
            group: 'Data',
            label,
            hint,
            icon: id === 'report' ? Note01Icon : language === 'json' ? CodeIcon : File01Icon,
            file: `${slug}-${id}.${ext}`,
            build: async () => ({ data: text, mime: `${mime};charset=utf-8` }),
        });
    };
    if (reply?.text)
        add('response', 'Response', 'The reply exactly as the API sent it', reply.text, 'json');
    if (output)
        add('output', 'Output', 'Only the result, in its own format', output.text, output.language);
    if (raw && raw.id === rawId && raw.status === 200)
        add('raw', 'Raw output', `What ?raw=${rawKind} returns`, raw.text, raw.language);
    add('schema', 'Response schema', 'The JSON Schema of the reply', responseSchemaText, 'json');
    add(
        'report',
        'Call reference',
        'Endpoint, cURL, JavaScript and the last reply (never your key)',
        operation.text,
        'text',
    );
    // The tab on screen downloads first
    const first = formats.findIndex((f) => f.id === responseTab);
    if (first > 0) formats.unshift(...formats.splice(first, 1));

    const waiting = (
        <Empty task={task} title="The response will appear here">
            {key.trim() ? (
                'Send the request to see what the API returns.'
            ) : (
                <>
                    Paste your API key in the Request card to send it.{' '}
                    <Link to="/api-keys" className={LINK}>
                        Get one
                    </Link>
                </>
            )}
        </Empty>
    );

    let responseBody: ReactNode;
    if (responseTab === 'schema') responseBody = <Code text={responseSchemaText} language="json" />;
    else if (busy) responseBody = <WorkSkeleton kind="response" label="Sending the request…" />;
    else if (error)
        responseBody = (
            <div className="p-4">
                <ToolError message={error} />
            </div>
        );
    else if (!reply) responseBody = waiting;
    else if (responseTab === 'response') responseBody = <Code text={reply.text} language="json" />;
    else if (responseTab === 'output')
        responseBody = output ? (
            <Code text={output.text} language={output.language} />
        ) : (
            <div className="p-4">
                <ToolError message={apiError || 'This reply has no output.'} />
            </div>
        );
    else if (reply.status !== 200)
        responseBody = (
            <div className="p-4">
                <ToolError message={`No raw output: ${apiError}`} />
            </div>
        );
    else if (rawBusy || raw?.id !== rawId)
        responseBody = <WorkSkeleton kind="response" label="Asking for the raw output…" />;
    else
        responseBody =
            raw.status === 200 ? (
                <Code text={raw.text} language={raw.language} />
            ) : (
                <div className="grid content-start gap-3 p-4">
                    <ToolError message="This endpoint has no raw output: use the JSON reply." />
                </div>
            );

    return (
        // Phones: each card as tall as its content, the page scrolls
        <div data-enter-group className={cn(SPLIT, '@max-[70rem]/workspace:h-auto')}>
            {/* Request: what to send, documented and editable, then the key and Send */}
            <Panel
                fill
                flush
                title="Request"
                actions={
                    <>
                        <span data-guide="japi-task" className="[&_[role=combobox]]:w-48">
                            <BarSelect
                                label="Task"
                                hideLabel
                                value={slug}
                                onChange={pick}
                                options={endpoints.map((e) => ({
                                    value: e.slug,
                                    label: e.summary,
                                }))}
                            />
                        </span>
                        <CopyChip text={url} what="endpoint" />
                    </>
                }
            >
                <div className="grid shrink-0 gap-3 border-b border-slate-200 p-4 dark:border-white/10">
                    <Motion motionKey={slug} className="grid gap-3">
                        <div className="flex h-10 min-w-0 items-center gap-2.5 rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-1.5 dark:border-white/10 dark:bg-white/[0.03]">
                            <span className="rounded-md bg-brand-50 px-2 py-1 font-mono text-[11px] font-bold tracking-wide text-brand-700 ring-1 ring-brand-200 ring-inset dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30">
                                POST
                            </span>
                            <code className="min-w-0 truncate text-[13px]">
                                <span className="text-slate-400 dark:text-slate-500">{origin}</span>
                                <span className="text-slate-600 dark:text-slate-300">{path}</span>
                            </code>
                        </div>
                    </Motion>
                    <form
                        data-guide="japi-try"
                        className="grid gap-2"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void run();
                        }}
                    >
                        <div className="flex flex-wrap items-center gap-2">
                            <SecretBox
                                label="API key"
                                value={key}
                                onChange={setKey}
                                placeholder="Your API key (dtk_…)"
                                className="min-w-0 basis-0 sm:max-w-none"
                            />
                            <Button
                                type="submit"
                                variant="primary"
                                size="sm"
                                disabled={!ready}
                                title={
                                    apiKeyError(key) ||
                                    (valid
                                        ? undefined
                                        : 'Fix the request body: it isn’t valid JSON')
                                }
                                className="btn-accent"
                            >
                                <HugeiconsIcon
                                    icon={SentIcon}
                                    size={14}
                                    className="nudge nudge-send"
                                />
                                {busy ? 'Sending…' : 'Send'}
                            </Button>
                        </div>
                        <FieldError
                            message={key.trim() ? apiKeyError(key) || undefined : undefined}
                        />
                        <p className={cn(muted, 'flex flex-wrap items-center gap-x-3 gap-y-1')}>
                            <span>
                                The key is used for this request only, never saved or shared.
                            </span>
                            <Link
                                to="/api-keys"
                                className={cn(LINK, 'inline-flex items-center gap-1')}
                            >
                                <HugeiconsIcon icon={Key01Icon} size={12} />
                                Get an API key
                            </Link>
                            <a
                                href="/api/v1/openapi.json"
                                target="_blank"
                                rel="noreferrer"
                                className={cn(LINK, 'inline-flex items-center gap-1')}
                            >
                                <HugeiconsIcon icon={LinkSquare02Icon} size={12} />
                                OpenAPI spec
                            </a>
                        </p>
                    </form>
                </div>

                <div
                    data-guide="japi-example"
                    className={
                        isFull('example')
                            ? fullScreenPane
                            : 'shrink-0 border-b border-slate-200 dark:border-white/10'
                    }
                >
                    <div className="flex min-h-11 shrink-0 flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50/60 px-4 py-1.5 dark:border-white/10 dark:bg-white/[0.02]">
                        <BarSelect
                            label="Example language"
                            value={language}
                            onChange={setLanguage}
                            options={API_EXAMPLE_LANGUAGES}
                        />
                        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
                            <span
                                className={cn(muted, 'hidden truncate sm:inline')}
                                title={'Add ?raw=' + rawKinds.join('|') + ' for the output alone'}
                            >
                                Add{' '}
                                <code className="rounded bg-slate-100 px-1 py-0.5 dark:bg-white/10">
                                    ?raw={rawKinds.join('|')}
                                </code>{' '}
                                for the output alone
                            </span>
                            <FullScreenButton
                                label="Request example"
                                full={isFull('example')}
                                onToggle={() => togglePane('example')}
                            />
                            <CopyChip text={snippet} what="example call" iconOnly />
                        </div>
                    </div>
                    <div
                        className={cn(
                            'overflow-auto',
                            isFull('example') ? 'min-h-0 flex-1' : 'h-36',
                        )}
                    >
                        <Motion motionKey={`${slug}:${language}`}>
                            <CodeView text={snippet} language={snippetLanguage} wrap={false} />
                        </Motion>
                    </div>
                </div>

                <div
                    className={cn(
                        'flex min-h-0 flex-1 flex-col',
                        isFull('request') && fullScreenPane,
                    )}
                >
                    <TabBar
                        label="Request"
                        guide="japi-tabs"
                        value={requestTab}
                        onChange={setRequestTab}
                        tabs={[
                            { value: 'body', label: 'Body' },
                            { value: 'params', label: 'Parameters' },
                            { value: 'schema', label: 'Schema' },
                        ]}
                    >
                        {requestTab === 'body' && (
                            <>
                                <span
                                    key={String(valid)}
                                    className={cn(
                                        'sec-swap inline-flex items-center gap-1.5 text-xs whitespace-nowrap',
                                        valid
                                            ? 'text-emerald-700 dark:text-emerald-400'
                                            : 'text-rose-600 dark:text-rose-400',
                                    )}
                                >
                                    <span
                                        aria-hidden
                                        className="size-1.5 rounded-full bg-current"
                                    />
                                    {valid ? (
                                        <>
                                            <span className="max-sm:sr-only">Valid </span>JSON
                                        </>
                                    ) : (
                                        'Not valid JSON'
                                    )}
                                </span>
                                {body !== example && (
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => setBody(example)}
                                        disabled={busy}
                                        title="Put the example body back"
                                        className="max-sm:w-8 max-sm:px-0"
                                    >
                                        <HugeiconsIcon
                                            icon={RefreshIcon}
                                            size={14}
                                            className="nudge nudge-spin"
                                        />
                                        <span className="max-sm:sr-only">Reset</span>
                                    </Button>
                                )}
                            </>
                        )}
                        <FullScreenButton
                            label="Request body and schema"
                            full={isFull('request')}
                            onToggle={() => togglePane('request')}
                        />
                        {requestTab === 'body' && (
                            <CopyChip text={body} what="request body" iconOnly />
                        )}
                        {requestTab === 'schema' && (
                            <CopyChip text={requestSchemaText} what="request schema" iconOnly />
                        )}
                    </TabBar>

                    <TabBody motionKey={`${slug}:${requestTab}`}>
                        {requestTab === 'body' && (
                            <textarea
                                aria-label="Request body"
                                value={body}
                                onChange={(e) => setBody(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                                        e.preventDefault();
                                        void run();
                                    }
                                }}
                                disabled={busy}
                                spellCheck={false}
                                aria-invalid={!valid}
                                className="min-h-72 w-full flex-1 resize-none bg-transparent px-4 py-3 font-mono text-[13px] leading-6 outline-none focus:bg-brand-50/30 aria-invalid:bg-rose-50/40 dark:focus:bg-white/[0.02] dark:aria-invalid:bg-rose-500/5"
                            />
                        )}
                        {requestTab === 'params' && <Fields fields={fields} />}
                        {requestTab === 'schema' && (
                            <Code text={requestSchemaText} language="json" />
                        )}
                    </TabBody>
                </div>
            </Panel>

            {/* Response: the reply, its output, the raw output, and the reply's schema */}
            <Panel
                fill
                flush
                title="Response"
                guide="japi-response"
                fullScreen={isFull('response')}
                settings={
                    <>
                        <Segmented
                            variant="options"
                            ariaLabel="Response view"
                            value={responseTab}
                            onChange={setResponseTab}
                            items={[
                                { value: 'response', label: 'Response' },
                                { value: 'output', label: 'Output' },
                                { value: 'raw', label: 'Raw' },
                                { value: 'schema', label: 'Schema' },
                            ]}
                        />
                        {responseTab === 'raw' && rawKinds.length > 1 && (
                            <Segmented
                                variant="options"
                                ariaLabel="Raw output"
                                value={rawKind}
                                onChange={setRawKind}
                                items={rawKinds.map((k) => ({
                                    value: k,
                                    label: k === '1' ? 'Output' : k[0].toUpperCase() + k.slice(1),
                                }))}
                            />
                        )}
                        {reply && responseTab !== 'schema' && (
                            <div className="flex flex-wrap items-center justify-end gap-2">
                                <StatusPill status={reply.status} />
                                <span className={cn(muted, 'hidden whitespace-nowrap sm:inline')}>
                                    {reply.ms} ms · {sizeLabel(reply.text)}
                                    {reply.left !== null && ` · ${reply.left} calls left`}
                                </span>
                            </div>
                        )}
                    </>
                }
                actions={
                    <div className="flex shrink-0 items-center gap-2">
                        <FullScreenButton
                            label="Response"
                            full={isFull('response')}
                            onToggle={() => togglePane('response')}
                        />
                        {copyText && <CopyChip text={copyText} what="response" />}
                        <DownloadButton formats={formats} disabled={busy} onPick={download.start} />
                        <FileNameDialog
                            request={download.pending}
                            onCancel={download.cancel}
                            onConfirm={download.confirm}
                        />
                    </div>
                }
            >
                <TabBody
                    motionKey={`${responseTab}:${busy ? 'busy' : (reply?.id ?? (error || 'none'))}:${raw?.id ?? ''}`}
                >
                    <div aria-live="polite" className="grid min-h-full flex-1">
                        {responseBody}
                    </div>
                </TabBody>
            </Panel>
        </div>
    );
}
