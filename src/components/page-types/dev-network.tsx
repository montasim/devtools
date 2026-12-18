import { CircleIcon, SentIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState } from 'react';

import { DevNetResult } from '@/components/page-types/dev-net-result';
import { DevNetSummary } from '@/components/page-types/dev-net-summary';
import { DEV_NET_TOOLS } from '@/components/page-types/dev-net-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    CodeBlock,
    CodeSurface,
    CodeText,
    Pane,
    PaneRow,
    PaneToolbar,
    PatternField,
    PhoneTabs,
    Placeholder,
    StatusNote,
    Token,
} from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
    BarSpacer,
    HistoryItem,
    HistoryList,
    InspectorSection,
    KeyValue,
} from '@/components/ui/workspace';
import { ResultEmpty } from '@/components/ui/result-empty';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    empty: (
        <PaneRow>
            <Placeholder>
                Type a URL above, or paste a cURL command to fill in the request
            </Placeholder>
            <ResultEmpty
                title="The response will appear here"
                hint="Type a URL above, or paste a cURL command"
            />
        </PaneRow>
    ),
    work: {
        title: 'Waiting for the server',
        steps: [
            { label: 'Connect', seconds: 0.5 },
            { label: 'Send the request', seconds: 0.4 },
            { label: 'Wait for the reply', seconds: 4 },
            { label: 'Download the body', seconds: 2, total: 0.8, unit: 'MB' },
        ],
    },
    error: {
        title: 'Couldn’t reach the server',
        detail: 'api.example.com didn’t answer within 30 seconds. Check the address, or try again.',
        action: 'Try again',
    },
    warning: {
        title: 'Credentials in this request',
        detail: 'The Authorization header and token stay out of Save, Share and the AI chat.',
    },
};

const key = (name: string) => <Token kind="name">"{name}"</Token>;

const BODY = [
    '{',
    <>
        {'  '}
        {key('orders')}: [
    </>,
    <>
        {'    { '}
        {key('id')}: <Token kind="string">"A1"</Token>, {key('total')}:{' '}
        <Token kind="number">120</Token> {'},'}
    </>,
    <>
        {'    { '}
        {key('id')}: <Token kind="string">"A2"</Token>, {key('total')}:{' '}
        <Token kind="number">85.5</Token> {'}'}
    </>,
    '  ],',
    <>
        {'  '}
        {key('next')}: <Token kind="string">"/v1/orders?page=2"</Token>
    </>,
    '}',
];

const CREATED = [
    '{',
    <>
        {'  '}
        {key('id')}: <Token kind="string">"A3"</Token>,
    </>,
    <>
        {'  '}
        {key('total')}: <Token kind="number">240</Token>
    </>,
    '}',
];

const REPLIES: Record<string, { status: string; size: string; body: typeof BODY }> = {
    get: { status: '200 OK', size: '4.1 KB', body: BODY },
    post: { status: '201 Created', size: '0.1 KB', body: CREATED },
    put: { status: '200 OK', size: '0.1 KB', body: CREATED },
    delete: { status: '204 No Content', size: '0 KB', body: [] },
};

const RESPONSE_HEADERS = [
    ['Content-Type', 'application/json; charset=utf-8'],
    ['Content-Length', '4198'],
    ['Cache-Control', 'no-cache'],
    ['Date', 'Mon, 14 Dec 2026 12:04:00 GMT'],
    ['ETag', 'W/"1066-9f2c"'],
    ['Server', 'nginx'],
    ['Vary', 'Accept-Encoding'],
    ['X-Request-Id', 'b7e1c9a2'],
    ['X-RateLimit-Remaining', '58'],
];

const TIMING = [
    ['DNS lookup', '12 ms'],
    ['Connect', '24 ms'],
    ['TLS handshake', '31 ms'],
    ['Waiting for the server', '98 ms'],
    ['Download', '17 ms'],
    ['Total', '182 ms'],
];

console.assert(RESPONSE_HEADERS.length === 9, 'Headers · 9 matches the list');
console.assert(
    TIMING.slice(0, -1).reduce((sum, row) => sum + parseInt(row[1] ?? '0', 10), 0) === 182,
    'timing phases add up to the total',
);

const methodName = (method: string) => method.toUpperCase();
const hasBody = (method: string) => method === 'post' || method === 'put';

function response(method: string, view: string, onView: (next: string) => void) {
    const reply = REPLIES[method] ?? (REPLIES['get'] as (typeof REPLIES)[string]);
    return (
        <Pane>
            <PaneToolbar>
                <Badge tone="success">{reply.status}</Badge>
                <StatusNote>182 ms · {reply.size}</StatusNote>
                <BarSpacer />
                <ToggleGroup
                    type="single"
                    value={view}
                    onValueChange={(next) => next && onView(next)}
                    aria-label="Response view"
                >
                    <ToggleGroupItem value="body">Body</ToggleGroupItem>
                    <ToggleGroupItem value="headers">Headers · 9</ToggleGroupItem>
                    <ToggleGroupItem value="timing">Timing</ToggleGroupItem>
                </ToggleGroup>
            </PaneToolbar>
            {view === 'headers' ? (
                <DataTable columns={['Header', 'Value']} rows={RESPONSE_HEADERS} />
            ) : view === 'timing' ? (
                <DataTable columns={['Phase', 'Time']} rows={TIMING} />
            ) : reply.body.length ? (
                <CodeSurface>
                    <CodeBlock lines={reply.body} />
                </CodeSurface>
            ) : (
                <Placeholder tone="muted">{reply.status}: the server sent no body</Placeholder>
            )}
        </Pane>
    );
}

function request(method: string, part: string, onPart: (next: string) => void) {
    return (
        <Pane>
            <PaneToolbar size="compact">
                <ToggleGroup
                    type="single"
                    value={part}
                    onValueChange={(next) => next && onPart(next)}
                    aria-label="Request part"
                >
                    <ToggleGroupItem value="params">Params · 1</ToggleGroupItem>
                    <ToggleGroupItem value="headers">Headers · 2</ToggleGroupItem>
                    <ToggleGroupItem value="body">Body</ToggleGroupItem>
                    <ToggleGroupItem value="auth">Auth</ToggleGroupItem>
                </ToggleGroup>
                <BarSpacer />
                <CodeText>{methodName(method)} /v1/orders?limit=3 HTTP/1.1</CodeText>
            </PaneToolbar>
            {part === 'params' ? (
                <DataTable
                    columns={['Param', 'Value']}
                    rows={[['limit', '3']]}
                    addRow="Add param"
                />
            ) : part === 'body' ? (
                hasBody(method) ? (
                    <CodeSurface>
                        <CodeBlock lines={CREATED} />
                    </CodeSurface>
                ) : (
                    <Placeholder tone="muted">
                        A {methodName(method)} request sends no body. Switch to POST or PUT to add
                        one.
                    </Placeholder>
                )
            ) : part === 'auth' ? (
                <DataTable columns={['Type', 'Token']} rows={[['Bearer token', '••••••••']]} />
            ) : (
                <DataTable
                    columns={['Header', 'Value']}
                    rows={[
                        ['Accept', 'application/json'],
                        ['Authorization', 'Bearer ••••••••'],
                    ]}
                    addRow="Add header"
                />
            )}
        </Pane>
    );
}

const SEND_MS = (STATES.work?.steps ?? []).reduce((sum, step) => sum + step.seconds, 0) * 1000;

const HISTORY: HistorySeed[] = [
    { label: 'GET /v1/orders', kind: 'open', minutesAgo: 3000 },
    { label: 'Add Accept header', kind: 'setting', minutesAgo: 2990 },
    { label: 'Send', kind: 'run', minutesAgo: 26 },
    { label: 'Switch to POST', kind: 'setting', minutesAgo: 14 },
    { label: 'Send', kind: 'run', minutesAgo: 13 },
];

export function DevNetworkPage({ title = 'HTTP client', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const tool = identity ? DEV_NET_TOOLS[identity.id] : undefined;
    const [runs, setRuns] = useState(0);
    const [sending, setSending] = useState(false);
    const [method, setMethod] = useState('get');
    const [view, setView] = useState('body');
    const [part, setPart] = useState('headers');
    const [phoneView, setPhoneView] = useState('response');
    const shownResponse = response(method, view, setView);
    const shownRequest = request(method, part, setPart);
    useEffect(() => {
        if (!sending) return;
        const done = window.setTimeout(() => setSending(false), SEND_MS);
        return () => window.clearTimeout(done);
    }, [sending]);
    if (tool)
        return (
            <ToolWorkspace
                history={[
                    { label: `${tool.action} · ${tool.verdict}`, kind: 'run', minutesAgo: 12 },
                    { label: 'Change the settings', kind: 'setting', minutesAgo: 3 },
                ]}
                state={state}
                states={{
                    work: {
                        title: `${tool.action} · working`,
                        steps: [{ label: tool.action, seconds: 1.5 }],
                    },
                    error: {
                        title: `${tool.action} didn’t finish`,
                        detail: 'No answer within 30 seconds. Check the settings, or try again.',
                        action: 'Try again',
                    },
                    warning: {
                        title: 'Result may be cached',
                        detail: 'This result is up to 5 minutes old. Run it again for a fresh one.',
                    },
                }}
                title={title}
                tasks={tasks ?? [{ label: title }]}
                canUndo
                mainAction={{
                    label: 'Download',
                    menuLabel: 'Download options',
                    items: [{ label: 'JSON' }, { label: 'CSV' }, { label: 'Text report' }],
                }}
                main={<DevNetResult tool={tool} onRun={() => setRuns(runs + 1)} />}
                status={
                    <>
                        <StatusNote>
                            {runs ? `${tool.action} again · run ${runs + 1}` : 'Last run 12:04'}
                        </StatusNote>
                        <BarSpacer />
                        <StatusNote>Updates as you change the settings</StatusNote>
                    </>
                }
                inspectorLabel={tool.summaryTitle}
                inspector={<DevNetSummary tool={tool} />}
            />
        );
    return (
        <ToolWorkspace
            history={HISTORY}
            state={sending ? 'work' : state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [{ label: 'Response body' }, { label: 'As cURL' }, { label: 'As fetch' }],
            }}
            sheetTitle="History and variables"
            options={
                <>
                    <ToggleGroup
                        type="single"
                        value={method}
                        onValueChange={(next) => next && setMethod(next)}
                        aria-label="Method"
                    >
                        {['GET', 'POST', 'PUT', 'DELETE'].map((method) => (
                            <ToggleGroupItem key={method} value={method.toLowerCase()}>
                                {method}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                    <PatternField label="URL">
                        https://api.example.com/v1/orders?limit=3
                    </PatternField>
                    <Button
                        variant="primary"
                        size="sm"
                        disabled={sending}
                        onClick={() => setSending(true)}
                    >
                        <HugeiconsIcon icon={SentIcon} />
                        Send
                    </Button>
                </>
            }
            main={(size) =>
                size === 'phone' ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                value={phoneView}
                                onValueChange={(next) => next && setPhoneView(next)}
                                aria-label="Show"
                            >
                                <ToggleGroupItem value="request">Request</ToggleGroupItem>
                                <ToggleGroupItem value="response">
                                    Response · {(REPLIES[method]?.status ?? '200').split(' ')[0]}
                                </ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneView === 'request' ? shownRequest : shownResponse}
                    </Pane>
                ) : (
                    <PaneRow>
                        {shownRequest}
                        {shownResponse}
                    </PaneRow>
                )
            }
            status={
                <>
                    <StatusNote>Last sent 12:04</StatusNote>
                    <BarSpacer />
                    <StatusNote>Copy as cURL, fetch or HTTPie</StatusNote>
                </>
            }
            inspectorLabel="History and variables"
            inspector={
                <>
                    <InspectorSection title="History">
                        <HistoryList label="History">
                            <HistoryItem icon={CircleIcon} current>
                                {methodName(method)} /v1/orders ·{' '}
                                {(REPLIES[method]?.status ?? '200').split(' ')[0]}
                            </HistoryItem>
                            <HistoryItem icon={CircleIcon}>POST /v1/orders · 201</HistoryItem>
                            <HistoryItem icon={CircleIcon}>GET /v1/me · 401</HistoryItem>
                        </HistoryList>
                    </InspectorSection>
                    <InspectorSection title="Variables">
                        <KeyValue label="base">https://api.example.com</KeyValue>
                        <KeyValue label="token">•••• not saved</KeyValue>
                    </InspectorSection>
                </>
            }
        />
    );
}
