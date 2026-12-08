import { Delete02Icon, Link01Icon, SentIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, Card, Empty, Motion } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import type { Operation } from '@/features/security/components/security-workspace';
import { usePreference } from '@/features/utilities/preferences';
import { TextBox } from '@/features/utilities/components/kit';
import { cn } from '@/lib/utils';
import { urlError } from '@/lib/validate';

type Status = 'closed' | 'connecting' | 'open';
interface Message {
    id: number;
    dir: 'out' | 'in' | 'note';
    data: string;
    at: number;
}
const time = (t: number) =>
    new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
const pretty = (s: string) => {
    try {
        return JSON.stringify(JSON.parse(s), null, 2);
    } catch {
        return s;
    }
};
const CLOSE: Record<number, string> = {
    1000: 'closed normally',
    1001: 'going away',
    1006: 'closed without a close frame (refused, or the network dropped)',
    1008: 'policy violation',
    1011: 'server error',
};

/** Connect to a WebSocket from this browser, send messages, watch what comes back. */
export default function WebSocketTester({ operation }: { operation: Operation }) {
    const [url, setUrl] = usePreference('ws.url', '');
    const [draft, setDraft] = usePreference('ws.draft', '');
    const [status, setStatus] = useState<Status>('closed');
    const [log, setLog] = useState<Message[]>([]);
    const socket = useRef<WebSocket | null>(null);
    const seq = useRef(0);
    const end = useRef<HTMLDivElement>(null);
    const addressError = urlError(url, ['ws', 'wss']);

    const add = (dir: Message['dir'], data: string) =>
        setLog((l) => [...l.slice(-499), { id: ++seq.current, dir, data, at: Date.now() }]);

    const connect = (target = url, first?: string) => {
        socket.current?.close();
        let ws: WebSocket;
        try {
            ws = new WebSocket(target.trim());
        } catch {
            add('note', 'That isn’t a WebSocket address: it starts with ws:// or wss://.');
            return;
        }
        socket.current = ws;
        setStatus('connecting');
        ws.onopen = () => {
            setStatus('open');
            add('note', `Connected to ${target.trim()}`);
            if (first) {
                ws.send(first);
                add('out', first);
            }
        };
        ws.onmessage = (e) =>
            add(
                'in',
                typeof e.data === 'string'
                    ? e.data
                    : `[binary, ${(e.data as Blob).size ?? 0} bytes]`,
            );
        ws.onclose = (e) => {
            if (socket.current !== ws) return;
            setStatus('closed');
            add(
                'note',
                `Disconnected: ${e.code} ${CLOSE[e.code] ?? ''}${e.reason ? ` (${e.reason})` : ''}`,
            );
        };
    };
    const send = () => {
        if (status !== 'open' || !draft) return;
        socket.current?.send(draft);
        add('out', draft);
    };

    useEffect(
        () => () => {
            socket.current?.close();
        },
        [],
    );
    useEffect(() => {
        end.current?.scrollIntoView({ block: 'nearest' });
    }, [log.length]);

    const { publish } = operation;
    useEffect(() => {
        const msgs = log.filter((m) => m.dir !== 'note');
        publish(
            msgs.length
                ? {
                      cards: msgs.map((m) => ({
                          label: m.dir === 'out' ? 'Sent' : 'Received',
                          text: m.data,
                          detail: time(m.at),
                      })),
                      text: log
                          .map(
                              (m) =>
                                  `${time(m.at)} ${m.dir === 'out' ? '→' : m.dir === 'in' ? '←' : '·'} ${m.data}`,
                          )
                          .join('\n'),
                  }
                : undefined,
        );
    }, [log, publish]);

    const counts = {
        out: log.filter((m) => m.dir === 'out').length,
        in: log.filter((m) => m.dir === 'in').length,
    };
    return (
        <Card label="WebSocket tester">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        {log.length > 0 && (
                            <>
                                <ResultActions operation={operation} filename="websocket-log.txt" />
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setLog([])}
                                    aria-label="Clear the log"
                                >
                                    <HugeiconsIcon icon={Delete02Icon} size={14} />
                                </Button>
                            </>
                        )}
                        {status === 'closed' ? (
                            !addressError && (
                                <Button
                                    data-guide="ws-connect"
                                    variant="primary"
                                    size="sm"
                                    className="btn-accent px-3"
                                    onClick={() => connect()}
                                >
                                    Connect
                                </Button>
                            )
                        ) : (
                            <Button
                                data-guide="ws-connect"
                                variant="outline"
                                size="sm"
                                className="px-3"
                                onClick={() => socket.current?.close(1000)}
                            >
                                Disconnect
                            </Button>
                        )}
                    </>
                }
            >
                <div
                    data-guide="ws-url"
                    className="flex min-w-0 flex-1 basis-full sm:max-w-md sm:basis-auto"
                >
                    <TextBox
                        label="WebSocket URL"
                        icon={Link01Icon}
                        invalid={url.trim() ? addressError || undefined : undefined}
                        value={url}
                        onChange={setUrl}
                        onEnter={() => status === 'closed' && !addressError && connect()}
                        placeholder="wss://echo.example.com/socket"
                        mono
                    />
                </div>
                <span
                    className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300"
                    aria-live="polite"
                >
                    <span
                        className={cn(
                            'size-2 rounded-full',
                            status === 'open'
                                ? 'bg-brand-500'
                                : status === 'connecting'
                                  ? 'animate-pulse bg-amber-500'
                                  : 'bg-slate-300 dark:bg-white/20',
                        )}
                    />
                    {status === 'open'
                        ? 'Connected'
                        : status === 'connecting'
                          ? 'Connecting'
                          : 'Not connected'}
                    {log.length > 0 && (
                        <span className="text-slate-400 tabular-nums">
                            · {counts.out} sent · {counts.in} received
                        </span>
                    )}
                </span>
            </Bar>
            <div data-guide="ws-log" className="flex min-h-0 flex-1 flex-col">
                <Motion
                    motionKey={log.length ? 'log' : 'empty'}
                    className="min-h-0 flex-1 overflow-y-auto"
                >
                    {status === 'connecting' && !log.length ? (
                        <WorkSkeleton kind="report" label="Connecting to the WebSocket" />
                    ) : !log.length ? (
                        <Empty task="ws-test" title="Messages will appear here">
                            {status === 'open'
                                ? 'Enter a message below and select Send.'
                                : addressError
                                  ? 'Enter a ws:// or wss:// address to connect from your browser.'
                                  : 'Select Connect to open a connection to this address.'}
                        </Empty>
                    ) : (
                        <ol className="flex flex-col gap-2 p-4" aria-label="Messages">
                            {log.map((m) =>
                                m.dir === 'note' ? (
                                    <li
                                        key={m.id}
                                        className="sec-row self-center text-center text-xs text-slate-500 dark:text-slate-400"
                                    >
                                        {m.data} · {time(m.at)}
                                    </li>
                                ) : (
                                    <li
                                        key={m.id}
                                        className={cn(
                                            'sec-row group flex max-w-[85%] flex-col gap-1',
                                            m.dir === 'out'
                                                ? 'self-end items-end'
                                                : 'self-start items-start',
                                        )}
                                    >
                                        <pre
                                            className={cn(
                                                'max-h-72 overflow-auto rounded-xl px-3 py-2 font-mono text-xs whitespace-pre-wrap break-all',
                                                m.dir === 'out'
                                                    ? 'bg-brand-600 text-white'
                                                    : 'bg-slate-100 text-slate-900 dark:bg-white/10 dark:text-white',
                                            )}
                                        >
                                            {pretty(m.data)}
                                        </pre>
                                        <span className="flex items-center gap-2 text-[11px] text-slate-400 tabular-nums">
                                            {m.dir === 'out' ? 'Sent' : 'Received'} · {time(m.at)} ·{' '}
                                            {new TextEncoder().encode(m.data).length} B
                                            <span className="opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                                                <CopyChip text={m.data} what="message" iconOnly />
                                            </span>
                                        </span>
                                    </li>
                                ),
                            )}
                            <div ref={end} />
                        </ol>
                    )}
                </Motion>
            </div>
            {status === 'open' && (
                <form
                    data-guide="ws-send"
                    className="flex items-end gap-2 border-t border-slate-200 p-3 dark:border-white/10"
                    onSubmit={(e) => {
                        e.preventDefault();
                        send();
                    }}
                >
                    <textarea
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                                e.preventDefault();
                                send();
                            }
                        }}
                        rows={2}
                        spellCheck={false}
                        aria-label="Message"
                        placeholder="A message (Ctrl+Enter sends)"
                        className="min-h-8 flex-1 resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-xs outline-none focus:border-brand-400 focus:bg-white dark:border-white/10 dark:bg-white/5"
                    />
                    <Button
                        type="submit"
                        variant="primary"
                        size="sm"
                        className="px-3"
                        disabled={!draft}
                    >
                        <HugeiconsIcon icon={SentIcon} size={14} />
                        Send
                    </Button>
                </form>
            )}
        </Card>
    );
}
