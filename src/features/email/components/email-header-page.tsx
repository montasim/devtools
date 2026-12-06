import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { NoMatches } from '@/features/json/components/result/states';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import { GroupBand } from '@/features/utilities/components/reference-page';

import { analyzeEmailHeaders, MAX_EMAIL_HEADERS } from '../email-headers';

const delay = (ms: number | null) =>
    ms === null
        ? 'Unknown'
        : new Intl.NumberFormat(undefined, { maximumFractionDigits: 3 }).format(ms / 1000) + ' s';

export default function EmailHeaderPage({ operation }: { operation: Operation }) {
    const [input, setInput] = useState(operation.initialInput ?? '');
    const deferred = useDeferredValue(input);
    const tooLong = input.length > MAX_EMAIL_HEADERS;
    const report = useMemo(
        () =>
            !tooLong && deferred.length <= MAX_EMAIL_HEADERS && deferred.trim()
                ? analyzeEmailHeaders(deferred)
                : undefined,
        [deferred, tooLong],
    );
    const output = useMemo(
        () => (report?.headerCount ? JSON.stringify(report, null, 2) : ''),
        [report],
    );
    const { clear, publish } = operation;
    useEffect(() => {
        if (input !== deferred || !output) return;
        publish({
            cards: [{ label: 'Delivery and authentication', text: output }],
            text: output,
            title: 'Email header analysis',
            file: 'email-header-analysis.txt',
        });
    }, [input, deferred, output, publish]);

    return (
        <div className={SPLIT} data-enter-group>
            <TextPane
                title="Email headers"
                text={input}
                setText={(text) => {
                    clear();
                    setInput(text);
                }}
                placeholder="Paste raw email headers from Show original or Message details"
                wrap
            />
            <Panel
                fill
                title="Header analysis"
                actions={
                    operation.result && (
                        <ResultActions
                            operation={operation}
                            filename="email-header-analysis.txt"
                            copyLabel="analysis"
                        />
                    )
                }
            >
                <Motion
                    motionKey={
                        tooLong ? 'invalid' : output || (input.trim() ? 'unrecognized' : 'empty')
                    }
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {tooLong ? (
                        <div className="p-4">
                            <ToolError message="Use at most 200,000 characters of headers." />
                        </div>
                    ) : !input.trim() ? (
                        <Empty task="mail-analyze" title="Delivery details will appear here">
                            Paste the message headers to trace delivery and read the recorded
                            authentication results.
                        </Empty>
                    ) : !report?.headerCount ? (
                        <NoMatches title="No email headers found">
                            Paste the raw message headers with names such as Received or
                            Authentication-Results.
                        </NoMatches>
                    ) : (
                        <div className="sec-cascade">
                            <GroupBand title="Delivery path" count={String(report.hops.length)} />
                            {report.hops.length ? (
                                <>
                                    <p className="px-4 py-2 text-xs text-slate-500">
                                        Oldest first · Total recorded delay{' '}
                                        {delay(report.totalDelayMs)}
                                    </p>
                                    <ol className="divide-y divide-slate-100 dark:divide-white/5">
                                        {report.hops.map((hop) => (
                                            <li key={hop.index} className="px-4 py-3 text-sm">
                                                <span className="font-medium break-all">
                                                    {hop.index}. {hop.from ?? 'Unknown sender'} →{' '}
                                                    {hop.by ?? 'Unknown relay'}
                                                </span>
                                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                                    {[
                                                        hop.ip,
                                                        hop.protocol,
                                                        hop.time,
                                                        hop.delayMs === null
                                                            ? null
                                                            : delay(hop.delayMs) +
                                                              (hop.delayMs < 0
                                                                  ? ' · timestamp earlier than previous hop'
                                                                  : ''),
                                                    ]
                                                        .filter(Boolean)
                                                        .join(' · ') ||
                                                        'No timing information recorded'}
                                                </p>
                                            </li>
                                        ))}
                                    </ol>
                                </>
                            ) : (
                                <p className="px-4 py-3 text-sm text-slate-500">
                                    This message has no Received headers.
                                </p>
                            )}
                            <GroupBand
                                title="Reported authentication"
                                count={String(report.auth.length)}
                            />
                            <p className="px-4 py-2 text-xs text-slate-500">
                                These are results recorded by mail servers. The analyzer performs no
                                DNS lookup or signature verification.
                            </p>
                            {report.auth.length ? (
                                <ul className="divide-y divide-slate-100 dark:divide-white/5">
                                    {report.auth.map((auth, index) => (
                                        <li
                                            key={index}
                                            className="flex flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-sm"
                                        >
                                            <span className="font-semibold uppercase">
                                                {auth.method}
                                            </span>
                                            <span>{auth.result}</span>
                                            <span className="break-all text-xs text-slate-500">
                                                {auth.server ? auth.server + ' · ' : ''}
                                                {auth.source}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="px-4 py-3 text-sm text-slate-500">
                                    No SPF, DKIM, DMARC or ARC results were recorded.
                                </p>
                            )}
                        </div>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
