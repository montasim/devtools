import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { NoMatches } from '@/features/json/components/result/states';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';

import { analyzeEmailHeaders, MAX_EMAIL_HEADERS } from '../email-headers';
import { MailReport } from './email-header-view';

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
                        <MailReport report={report} />
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
