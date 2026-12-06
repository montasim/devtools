import { Database02Icon, Link01Icon, Search01Icon, SentIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { CodeView } from '@/features/json/components/result/code-view';
import { NoMatches } from '@/features/json/components/result/states';
import type { TaskId } from '@/features/json/tasks/registry';
import {
    activePairs,
    emptyPair,
    type Pair,
    PairEditor,
} from '@/features/network/components/kv-editor';
import { Band, Fact, Muted } from '@/features/network/components/facts';
import { sendRequest } from '@/features/network/network.functions';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import {
    Empty,
    Motion,
    Panel,
    reportKey,
    SPLIT,
    TextPane,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { Chips, TextBox } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';
import { cn } from '@/lib/utils';
import { urlError } from '@/lib/validate';

import {
    formatGraphql,
    type GqlType,
    type GqlValidation,
    introspectionQuery,
    minifyGraphql,
    readIntrospection,
    validateGraphql,
} from './graphql';

const QUERY_HINT = 'query {\n  user(id: 1) {\n    name\n  }\n}';
const dropFile = (set: (v: string) => void) => (file: File) => {
    if (file.size > 5 * 1024 * 1024) return toast.error('Choose a file smaller than 5 MB');
    void file.text().then(set, () => toast.error('Could not read the file'));
};

/** Format or Minify: the query on the left, the result on the right as you type. */
function Rewrite({ minify, operation }: { minify: boolean; operation: Operation }) {
    const [query, setQuery] = usePreference('graphql.query', '');
    const { run, clear, result, error } = operation;
    useEffect(() => {
        if (!query.trim()) return clear();
        const timer = window.setTimeout(
            () =>
                run(async () => {
                    const r = await (minify ? minifyGraphql(query) : formatGraphql(query));
                    const ops = r.summary.operations.length + r.summary.fragments.length;
                    return {
                        cards: [{ label: minify ? 'Minified' : 'Formatted', text: r.output }],
                        text: r.output,
                        file: 'query.graphql',
                        summary: minify
                            ? `${query.length.toLocaleString('en')} → ${r.output.length.toLocaleString('en')} characters`
                            : `${ops} definition${ops === 1 ? '' : 's'}`,
                    };
                }),
            250,
        );
        return () => window.clearTimeout(timer);
    }, [clear, minify, query, run]);
    const out = result?.cards[0]?.text;
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Query"
                text={query}
                setText={setQuery}
                placeholder={QUERY_HINT}
                colour="graphql"
                onFileDrop={dropFile(setQuery)}
            />
            <Panel
                fill
                flush
                title={result?.snapshot ? 'Saved result' : minify ? 'Minified' : 'Formatted'}
                actions={
                    result && (
                        <>
                            {result.summary && (
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                    {result.summary}
                                </span>
                            )}
                            <ResultActions
                                operation={operation}
                                copyLabel="query"
                                filename="query.graphql"
                            />
                        </>
                    )
                }
            >
                <Motion
                    motionKey={error ? 'error' : reportKey(result)}
                    className="panel-scroll flex min-h-0 flex-1 flex-col overflow-auto"
                >
                    {error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : out !== undefined ? (
                        <CodeView text={out} language="graphql" wrap={minify} />
                    ) : (
                        <Empty
                            task={minify ? 'graphql-minify' : 'graphql-format'}
                            title={`The ${minify ? 'minified' : 'formatted'} query will appear here`}
                        >
                            Paste or drop a GraphQL query, mutation or schema on the left. It is{' '}
                            {minify ? 'squeezed onto one line' : 'laid out the standard way'} as you
                            type.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

function Problems({ v }: { v: GqlValidation }) {
    return (
        <div className="sec-cascade">
            <Fact
                label={v.against === 'schema' ? 'Against the schema' : 'Syntax'}
                level={v.valid ? 'good' : 'bad'}
            >
                <p className="text-sm font-medium">
                    {v.valid
                        ? v.against === 'schema'
                            ? 'Valid: every field, argument and variable checks out.'
                            : 'The syntax is right. Add a schema to check the fields too.'
                        : `${v.problems.length} problem${v.problems.length === 1 ? '' : 's'}`}
                </p>
                {v.summary && (
                    <Muted>
                        {[
                            ...v.summary.operations.map((o) => `${o.kind} ${o.name}`),
                            ...v.summary.fragments.map((f) => `fragment ${f}`),
                        ].join(' · ')}
                    </Muted>
                )}
            </Fact>
            {v.problems.map((p, i) => (
                <div
                    key={i}
                    className="sec-row border-b border-slate-100 px-4 py-2 dark:border-white/5"
                >
                    {p.line && (
                        <p className="font-mono text-xs text-slate-500">
                            Line {p.line}, column {p.col}
                        </p>
                    )}
                    <p className="text-sm text-rose-800 dark:text-rose-200">{p.message}</p>
                </div>
            ))}
        </div>
    );
}

/** Validate: the query and, under it, an optional schema; what's wrong on the right. */
function Validate({ operation }: { operation: Operation }) {
    const [query, setQuery] = usePreference('graphql.query', '');
    const [schema, setSchema] = usePreference('graphql.schema', '');
    const [checked, setChecked] = useState<{ v: GqlValidation | null; error: string }>({
        v: null,
        error: '',
    });
    useEffect(() => {
        if (!query.trim()) return;
        const timer = window.setTimeout(() => {
            validateGraphql(query, schema).then(
                (r) => setChecked({ v: r, error: '' }),
                (e: Error) => setChecked({ v: null, error: e.message }),
            );
        }, 250);
        return () => window.clearTimeout(timer);
    }, [query, schema]);
    // An empty query shows the empty state, whatever was checked before
    const { v, error } = query.trim() ? checked : { v: null, error: '' };
    const { publish } = operation;
    useEffect(() => {
        publish(
            v
                ? {
                      cards: [],
                      text: [
                          v.valid ? 'Valid' : `${v.problems.length} problem(s)`,
                          ...v.problems.map(
                              (p) => `${p.line ? `Line ${p.line}:${p.col} ` : ''}${p.message}`,
                          ),
                          '',
                          query,
                          ...(schema.trim() ? ['', '# Schema', schema] : []),
                      ].join('\n'),
                      title: `GraphQL · ${v.valid ? 'valid' : 'problems'}`,
                  }
                : undefined,
        );
    }, [publish, v, query, schema]);
    return (
        <div data-enter-group className={SPLIT}>
            <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 @max-[70rem]/workspace:min-h-[560px]">
                <TextPane
                    title="Query"
                    text={query}
                    setText={setQuery}
                    placeholder={QUERY_HINT}
                    colour="graphql"
                    onFileDrop={dropFile(setQuery)}
                />
                <TextPane
                    title="Schema (optional)"
                    text={schema}
                    setText={setSchema}
                    placeholder={
                        'type Query {\n  user(id: ID!): User\n}\n\ntype User {\n  name: String\n}'
                    }
                    colour="graphql"
                    onFileDrop={dropFile(setSchema)}
                />
            </div>
            <Panel
                fill
                title="Validation"
                actions={
                    v && (
                        <ResultActions
                            operation={operation}
                            copyLabel="result"
                            filename="graphql-validation.txt"
                        />
                    )
                }
            >
                <Motion
                    motionKey={error ? 'error' : v ? `${v.valid}${v.problems.length}` : 'empty'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : v ? (
                        <Problems v={v} />
                    ) : (
                        <Empty
                            task="graphql-validate"
                            title="What’s wrong with the query will appear here"
                        >
                            Paste a query on the left. On its own its syntax is checked; add the
                            schema (SDL) below it to check every field, argument and variable too.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

type Sent = { status: number; statusText: string; time: number; body: string };

/** Request: send a query to an endpoint from this server; Introspect loads its schema. */
function Request({ operation }: { operation: Operation }) {
    const send = useServerFn(sendRequest);
    const [endpoint, setEndpoint] = usePreference('graphql.endpoint', '');
    const [query, setQuery] = usePreference('graphql.query', '');
    const [variables, setVariables] = usePreference('graphql.variables', '');
    // Header values are often secrets (Authorization): kept for this visit only, never saved
    const [headers, setHeaders] = useState<Pair[]>([emptyPair()]);
    const [view, setView] = useState<'response' | 'schema'>('response');
    const [response, setResponse] = useState<Sent | null>(null);
    const [schema, setSchema] = useState<{ sdl: string; types: GqlType[] } | null>(null);
    const [checked, setProblems] = useState<GqlValidation | null>(null);
    const [filter, setFilter] = useState('');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState<'' | 'send' | 'schema'>('');
    const invalid = urlError(endpoint);
    let varsError = '';
    try {
        if (variables.trim()) JSON.parse(variables);
    } catch {
        varsError = 'Variables must be JSON, like { "id": 1 }';
    }

    const post = async (body: object) => {
        const r = await send({
            data: {
                method: 'POST',
                url: endpoint.trim(),
                headers: [
                    ['content-type', 'application/json'],
                    ['accept', 'application/json'],
                    ...activePairs(headers),
                ],
                body: JSON.stringify(body),
            },
        });
        if (!r.ok) throw new Error(r.error);
        return r.response;
    };
    const run = async () => {
        if (invalid || varsError || !query.trim()) return;
        setBusy('send');
        setError('');
        try {
            const r = await post({
                query,
                ...(variables.trim() && { variables: JSON.parse(variables) }),
            });
            let body = r.body;
            try {
                body = JSON.stringify(JSON.parse(r.body), null, 2);
            } catch {
                /* not JSON: shown as sent */
            }
            setResponse({ status: r.status, statusText: r.statusText, time: r.time, body });
            setView('response');
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy('');
        }
    };
    const introspect = async () => {
        if (invalid) return;
        setBusy('schema');
        setError('');
        try {
            const r = await post({ query: await introspectionQuery() });
            if (r.status >= 400)
                throw new Error(`The endpoint answered ${r.status} ${r.statusText}`.trim());
            setSchema(await readIntrospection(JSON.parse(r.body)));
            setView('schema');
        } catch (e) {
            setError(
                e instanceof SyntaxError
                    ? 'The endpoint didn’t answer with JSON'
                    : (e as Error).message,
            );
        } finally {
            setBusy('');
        }
    };
    // With a schema loaded, the query is checked against it as you type
    useEffect(() => {
        if (!schema || !query.trim()) return;
        const timer = window.setTimeout(
            () =>
                void validateGraphql(query, schema.sdl).then(setProblems, () => setProblems(null)),
            300,
        );
        return () => window.clearTimeout(timer);
    }, [query, schema]);

    const problems = schema && query.trim() ? checked : null;

    const { publish } = operation;
    useEffect(() => {
        publish(
            response
                ? {
                      cards: [],
                      // Never the headers: they may hold a token
                      text: [
                          `POST ${endpoint.trim()}`,
                          '',
                          query,
                          ...(variables.trim() ? ['', '# Variables', variables] : []),
                          '',
                          `# Response ${response.status}`,
                          response.body,
                      ].join('\n'),
                      title: `GraphQL · ${response.status}`,
                  }
                : undefined,
        );
        // endpoint, query and variables are what was sent with this response
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [publish, response]);

    const q = filter.trim().toLowerCase();
    const types = useMemo(
        () =>
            schema
                ? schema.types.filter(
                      (t) =>
                          !q ||
                          t.name.toLowerCase().includes(q) ||
                          t.fields.some((f) => f.toLowerCase().includes(q)),
                  )
                : [],
        [schema, q],
    );
    const sendError = invalid || varsError || (!query.trim() ? 'Type a query first' : '');
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                // Stacked on phones: room for the editor beside the endpoint, variables and headers
                className="@max-[70rem]/workspace:min-h-[640px]"
                title="Query"
                text={query}
                setText={setQuery}
                placeholder={QUERY_HINT}
                colour="graphql"
                onFileDrop={dropFile(setQuery)}
                action={
                    <Button
                        data-guide="gql-send"
                        variant="primary"
                        size="sm"
                        className="px-3"
                        disabled={!!busy || !!sendError}
                        title={sendError || undefined}
                        onClick={() => void run()}
                    >
                        <HugeiconsIcon icon={SentIcon} size={14} className="nudge nudge-right" />
                        {busy === 'send' ? 'Sending…' : 'Send'}
                    </Button>
                }
                settings={
                    <div
                        data-guide="gql-endpoint"
                        className="flex min-w-0 flex-1 flex-wrap items-start gap-2"
                    >
                        <TextBox
                            label="Endpoint"
                            icon={Link01Icon}
                            type="url"
                            value={endpoint}
                            onChange={setEndpoint}
                            onEnter={() => void run()}
                            invalid={endpoint.trim() ? invalid || undefined : undefined}
                            placeholder="https://api.example.com/graphql"
                            className="min-w-36 basis-auto sm:max-w-none"
                            mono
                        />
                        <Button
                            data-guide="gql-introspect"
                            variant="outline"
                            size="sm"
                            className="px-3"
                            disabled={!!busy || !!invalid}
                            title={invalid || 'Load the schema (introspection query)'}
                            onClick={() => void introspect()}
                        >
                            <HugeiconsIcon icon={Database02Icon} size={14} />
                            {busy === 'schema' ? 'Loading…' : 'Introspect'}
                        </Button>
                    </div>
                }
                footer={
                    <div data-guide="gql-extras" className="grid max-h-72 overflow-y-auto">
                        {problems && !problems.valid && (
                            <p className="border-b border-slate-200 px-4 py-2 text-xs text-rose-700 dark:border-white/10 dark:text-rose-300">
                                {problems.problems[0].line
                                    ? `Line ${problems.problems[0].line}: `
                                    : ''}
                                {problems.problems[0].message}
                                {problems.problems.length > 1
                                    ? ` (+${problems.problems.length - 1} more)`
                                    : ''}
                            </p>
                        )}
                        <label className="grid gap-1 px-3 pt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                            Variables (JSON)
                            <textarea
                                value={variables}
                                onChange={(e) => setVariables(e.target.value)}
                                rows={3}
                                spellCheck={false}
                                placeholder='{ "id": 1 }'
                                className={cn(
                                    'resize-y rounded-md border bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none focus:border-brand-400 focus:bg-white dark:bg-white/5 dark:text-slate-100',
                                    varsError && variables.trim()
                                        ? 'border-rose-400'
                                        : 'border-slate-200 dark:border-white/10',
                                )}
                            />
                        </label>
                        <p className="px-3 pt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                            Headers (never saved or shared)
                        </p>
                        <PairEditor
                            pairs={headers}
                            onChange={setHeaders}
                            keyLabel="Header"
                            valueLabel="Value"
                        />
                    </div>
                }
            />
            <Panel
                fill
                flush
                guide="gql-response"
                title={view === 'schema' ? 'Schema' : 'Response'}
                actions={
                    <>
                        {schema && response && (
                            <Chips
                                label="Show"
                                value={view}
                                onChange={setView}
                                items={[
                                    { value: 'response' as const, label: 'Response' },
                                    { value: 'schema' as const, label: 'Schema' },
                                ]}
                            />
                        )}
                        {view === 'response' && response && (
                            <>
                                <span
                                    className={cn(
                                        'text-xs font-medium',
                                        response.status < 400
                                            ? 'text-brand-700 dark:text-brand-300'
                                            : 'text-rose-700 dark:text-rose-300',
                                    )}
                                >
                                    {response.status} · {response.time} ms
                                </span>
                                <ResultActions
                                    operation={operation}
                                    copyLabel="response"
                                    filename="graphql-response.txt"
                                />
                            </>
                        )}
                    </>
                }
            >
                <Motion
                    motionKey={
                        busy
                            ? 'busy'
                            : error
                              ? 'error'
                              : `${view}${response?.time ?? ''}${schema?.types.length ?? ''}`
                    }
                    className="panel-scroll flex min-h-0 flex-1 flex-col overflow-auto"
                >
                    {busy ? (
                        <WorkSkeleton
                            kind="response"
                            label={busy === 'schema' ? 'Loading the schema…' : 'Sending the query…'}
                        />
                    ) : error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : view === 'schema' && schema ? (
                        <>
                            <div className="flex shrink-0 items-center gap-2 border-b border-slate-200 px-3 py-2 dark:border-white/10">
                                <TextBox
                                    label="Filter"
                                    icon={Search01Icon}
                                    value={filter}
                                    onChange={setFilter}
                                    placeholder="Filter types and fields"
                                />
                            </div>
                            {types.length ? (
                                <div className="sec-cascade">
                                    {types.map((t) => (
                                        <section key={t.name} className="sec-row">
                                            <Band>
                                                {t.kind} {t.name}
                                            </Band>
                                            {t.fields.length > 0 && (
                                                <ul className="px-4 py-2 font-mono text-xs leading-5">
                                                    {t.fields.map((f) => (
                                                        <li key={f}>{f}</li>
                                                    ))}
                                                </ul>
                                            )}
                                        </section>
                                    ))}
                                </div>
                            ) : (
                                <NoMatches title={`No types or fields contain “${filter.trim()}”`}>
                                    Try part of a name, like user.
                                </NoMatches>
                            )}
                        </>
                    ) : response ? (
                        <CodeView text={response.body} language="json" wrap={false} />
                    ) : (
                        <Empty
                            task="graphql-request"
                            title="The endpoint’s answer will appear here"
                        >
                            Type the endpoint and a query, then press Send. Introspect loads the
                            schema, so the query is checked against it as you type.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

export default function GraphqlPage({ task, operation }: { task: TaskId; operation: Operation }) {
    switch (task) {
        case 'graphql-minify':
            return <Rewrite key="min" minify operation={operation} />;
        case 'graphql-validate':
            return <Validate operation={operation} />;
        case 'graphql-request':
            return <Request operation={operation} />;
        default:
            return <Rewrite key="fmt" minify={false} operation={operation} />;
    }
}
