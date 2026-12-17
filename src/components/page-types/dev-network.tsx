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
import { useToolIdentity } from '@/hooks/use-tool-identity';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    empty: (
        <PaneRow>
            <Placeholder>
                Type a URL above, or paste a cURL command to fill in the request
            </Placeholder>
            <Placeholder tone="muted">The response will appear here</Placeholder>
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

const RESPONSE = (
    <Pane>
        <PaneToolbar>
            <Badge tone="success">200 OK</Badge>
            <StatusNote>182 ms · 4.1 KB</StatusNote>
            <BarSpacer />
            <ToggleGroup type="single" defaultValue="body" aria-label="Response view">
                <ToggleGroupItem value="body">Body</ToggleGroupItem>
                <ToggleGroupItem value="headers">Headers · 9</ToggleGroupItem>
                <ToggleGroupItem value="timing">Timing</ToggleGroupItem>
            </ToggleGroup>
        </PaneToolbar>
        <CodeSurface>
            <CodeBlock lines={BODY} />
        </CodeSurface>
    </Pane>
);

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
                    <ToggleGroup type="single" defaultValue="get" aria-label="Method">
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
                                defaultValue="response"
                                aria-label="Show"
                            >
                                <ToggleGroupItem value="request">Request</ToggleGroupItem>
                                <ToggleGroupItem value="response">Response · 200</ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {RESPONSE}
                    </Pane>
                ) : (
                    <PaneRow>
                        <Pane>
                            <PaneToolbar size="compact">
                                <ToggleGroup
                                    type="single"
                                    defaultValue="headers"
                                    aria-label="Request part"
                                >
                                    <ToggleGroupItem value="params">Params · 1</ToggleGroupItem>
                                    <ToggleGroupItem value="headers">Headers · 2</ToggleGroupItem>
                                    <ToggleGroupItem value="body">Body</ToggleGroupItem>
                                    <ToggleGroupItem value="auth">Auth</ToggleGroupItem>
                                </ToggleGroup>
                            </PaneToolbar>
                            <DataTable
                                columns={['Header', 'Value']}
                                rows={[
                                    ['Accept', 'application/json'],
                                    ['Authorization', 'Bearer ••••••••'],
                                ]}
                                addRow="Add header"
                            />
                        </Pane>
                        {RESPONSE}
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
                                GET /v1/orders · 200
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
