import { PlusSignIcon, SquareLock02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { WebhookRequest } from '@/components/page-types/webhook-request';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    CopyButton,
    Pane,
    PaneToolbar,
    ReferenceList,
    ReferenceRow,
    StatusNote,
} from '@/components/ui/code';
import { ResultEmpty } from '@/components/ui/result-empty';
import { LinesSkeleton } from '@/components/ui/skeleton';
import { BarSpacer, InspectorSection, KeyValue } from '@/components/ui/workspace';
import { Text } from '@/components/ui/typography';
import type { ToolRun } from '@/hooks/use-tool-run';
import { useWebhookInbox } from '@/hooks/use-webhook-inbox';
import { jsonDownload, textDownload } from '@/lib/net-downloads';
import { byteLabel } from '@/lib/text-counts';
import { countOf } from '@/lib/text-tools';
import { historyStamp } from '@/lib/tool-history';
import { HOOK_LIMITS_TEXT } from '@/lib/webhook-limits';
import { clockText, webhookTool } from '@/tools/dev-net/live';
import { toolDefinition } from '@/tools/index';

const GUIDE = {
    steps: [
        'Press New address to get a URL that catches every request sent to it',
        'Give the URL to the service you’re testing, or send a request to it yourself',
        'Pick a request in the list to see its headers and body in the side panel',
    ],
    tip: `${HOOK_LIMITS_TEXT}. They live in the server’s memory, so a restart clears them. Anyone with the address can send to it.`,
};

const definition = toolDefinition('webhook-inbox');
const PRIVATE = definition && { ...definition, effects: 'secret' as const };

export function DevNetWebhook({ title = 'Webhook inbox', tasks, state }: PageTypeProps) {
    const { inbox, loading, making, problem, create, clear } = useWebhookInbox();
    const [picked, setPicked] = useState('');
    const requests = inbox?.requests ?? [];
    const request = requests.find((one) => one.id === picked) ?? requests[0];
    const working = making || loading;
    const run: ToolRun = {
        status: problem ? 'error' : inbox ? 'ready' : working ? 'work' : 'empty',
        tool: PRIVATE,
        input: null,
        options: {},
        result: inbox,
        summary: inbox ? webhookTool.summary(inbox, { id: '', clear: false }, null) : [],
        retry: create,
    };
    return (
        <ToolWorkspace
            history={[]}
            run={run}
            state={
                state && state !== 'ready' ? state : problem ? 'error' : working ? 'work' : 'ready'
            }
            states={{
                work: {
                    title: loading ? 'Opening your inbox' : 'Making an address',
                    steps: [{ label: 'Ask the server', seconds: 1 }],
                },
                error: {
                    title: problem?.title ?? 'Couldn’t open the inbox',
                    detail: problem?.detail ?? 'Try again in a moment.',
                    action: 'New address',
                    onAction: create,
                },
                warning: { title: 'Requests are public', detail: GUIDE.tip },
            }}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            guide={GUIDE}
            exactFormats
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: inbox
                    ? [
                          jsonDownload(title, inbox.requests),
                          textDownload(title, webhookTool.emailText(inbox)),
                      ]
                    : ['JSON', 'Text'].map((label) => ({ label, waiting: true })),
            }}
            main={
                <Pane>
                    <PaneToolbar>
                        {inbox ? (
                            <>
                                <Badge tone="success">Listening</Badge>
                                <StatusNote>{countOf(requests.length, 'request')}</StatusNote>
                            </>
                        ) : (
                            <StatusNote>No address yet</StatusNote>
                        )}
                        <BarSpacer />
                        {inbox ? <CopyButton label="Copy address" text={inbox.url} /> : null}
                        {requests.length ? (
                            <Button size="sm" disabled={making} onClick={clear}>
                                Clear
                            </Button>
                        ) : null}
                        <Button variant="primary" size="sm" disabled={making} onClick={create}>
                            <HugeiconsIcon icon={PlusSignIcon} />
                            New address
                        </Button>
                    </PaneToolbar>
                    {requests.length ? (
                        <ReferenceList>
                            {requests.map((one) => (
                                <ReferenceRow
                                    key={one.id}
                                    code={one.method}
                                    title={clockText(Date.parse(one.at))}
                                    detail={`${one.from} · ${byteLabel(one.size)}`}
                                    selected={one.id === request?.id}
                                    onClick={() => setPicked(one.id)}
                                />
                            ))}
                        </ReferenceList>
                    ) : loading ? (
                        <LinesSkeleton />
                    ) : inbox ? (
                        <ResultEmpty
                            title="Waiting for the first request"
                            hint="Copy the address and send any request to it. It shows up here within a few seconds."
                        />
                    ) : (
                        <ResultEmpty
                            title="Requests will appear here"
                            hint="Press New address to get a URL that catches every request sent to it."
                        />
                    )}
                </Pane>
            }
            status={
                <>
                    <StatusNote>{HOOK_LIMITS_TEXT}</StatusNote>
                    <BarSpacer />
                    <StatusNote icon={SquareLock02Icon}>
                        Kept in the server’s memory, never saved or shared
                    </StatusNote>
                </>
            }
            settingsFirst
            optionsRight
            inspectorLabel="Address and request"
            inspector={
                inbox ? (
                    <>
                        <InspectorSection title="Address">
                            <KeyValue label="URL">{inbox.url}</KeyValue>
                            <KeyValue label="Works until">
                                {historyStamp(new Date(inbox.expires))}
                            </KeyValue>
                            <Text size="sm" tone="muted">
                                {HOOK_LIMITS_TEXT}. A server restart clears it. Anyone with the
                                address can send to it.
                            </Text>
                        </InspectorSection>
                        {request ? <WebhookRequest request={request} /> : null}
                    </>
                ) : (
                    <InspectorSection title="Limits">
                        <Text size="inherit" tone="muted">
                            {HOOK_LIMITS_TEXT}. Requests live in the server’s memory: a restart
                            clears them.
                        </Text>
                    </InspectorSection>
                )
            }
        />
    );
}
