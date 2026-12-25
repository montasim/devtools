import { PlugSocketIcon, SentIcon, SquareLock02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { DevNetResult } from '@/components/page-types/dev-net-result';
import { DevNetSummary } from '@/components/page-types/dev-net-summary';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { NO_VALUES, useEnterToRun } from '@/hooks/use-net-run';
import { useNetSocket } from '@/hooks/use-net-socket';
import type { ToolRun } from '@/hooks/use-tool-run';
import { reportDownloads } from '@/lib/net-downloads';
import { useToolValuesStore } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';
import { t } from '@/lib/language';

const ID = 'websocket-tester';

const GUIDE = {
    steps: [
        'Type the WebSocket URL, starting with wss://, and press Connect',
        'Type a Message and press Send; every message sent and received is logged with its time',
        'Press Disconnect when you’re done, then download the log',
    ],
    tip: 'A browser can’t set headers or show ping frames on a WebSocket. The last 1,000 log lines are kept.',
};

const EMPTY = {
    title: 'The messages will appear here',
    hint: 'Type a WebSocket address, then press Connect.',
};

const STATUS = {
    idle: 'Not connected',
    connecting: 'Connecting',
    open: 'Connected',
    closed: 'Disconnected',
    failed: 'Not connected',
};

export function DevNetSocket({ title = 'WebSocket tester', tasks, state }: PageTypeProps) {
    const values = useToolValuesStore((store) => store.tools[ID] ?? NO_VALUES);
    const url = String(values.url ?? '').trim();
    const draft = String(values.draft ?? '');
    const { status, report, problem, connect, send, close } = useNetSocket();
    const open = status === 'open';
    const start = () => {
        if (open) {
            if (draft) send(draft);
        } else if (url && status !== 'connecting') connect(url);
    };
    useEnterToRun(start);
    const run: ToolRun = {
        status: problem ? 'error' : report ? 'ready' : status === 'connecting' ? 'work' : 'empty',
        tool: toolDefinition(ID),
        input: null,
        options: { url },
        result: report,
        summary: report ? [report.verdict, report.note] : [],
        error: problem,
        retry: () => connect(url),
    };
    return (
        <ToolWorkspace
            history={[]}
            run={run}
            state={
                state && state !== 'ready'
                    ? state
                    : problem
                      ? 'error'
                      : status === 'connecting'
                        ? 'work'
                        : 'ready'
            }
            states={{
                work: { title: 'Connecting', steps: [{ label: 'Connect', seconds: 2 }] },
                error: {
                    title: problem?.title ?? 'Couldn’t connect',
                    detail: problem?.detail ?? 'Check the address, then try again.',
                    action: 'Try again',
                    onAction: () => connect(url),
                },
                warning: { title: 'Check the address', detail: 'It should start with wss://.' },
            }}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            guide={GUIDE}
            hints={{ url: 'wss://…' }}
            exactFormats
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: reportDownloads(title, report),
            }}
            main={
                <DevNetResult
                    report={report}
                    working={status === 'connecting'}
                    empty={EMPTY}
                    actions={
                        <>
                            {open ? (
                                <Button size="sm" onClick={close}>
                                    {t('Disconnect')}
                                </Button>
                            ) : (
                                <Button
                                    variant="primary"
                                    size="sm"
                                    disabled={!url || status === 'connecting'}
                                    onClick={start}
                                >
                                    <HugeiconsIcon icon={PlugSocketIcon} />
                                    {t('Connect')}
                                </Button>
                            )}
                            {open ? (
                                <Button
                                    variant="primary"
                                    size="sm"
                                    disabled={!draft}
                                    onClick={start}
                                >
                                    <HugeiconsIcon icon={SentIcon} />
                                    {t('Send')}
                                </Button>
                            ) : null}
                        </>
                    }
                />
            }
            status={
                <>
                    <StatusNote>{STATUS[status]}</StatusNote>
                    <BarSpacer />
                    <StatusNote icon={SquareLock02Icon}>
                        {t('Connects straight from this browser')}
                    </StatusNote>
                </>
            }
            settingsFirst
            optionsRight
            keepInspector
            inspectorLabel="Settings"
            inspector={report ? <DevNetSummary id={ID} report={report} /> : undefined}
        />
    );
}
