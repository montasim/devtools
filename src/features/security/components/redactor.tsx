import { useEffect, useMemo, useState } from 'react';

import { CodeView } from '@/features/json/components/result/code-view';
import { NoMatches } from '@/features/json/components/result/states';

import { redactText } from '../redact';
import { ResultActions, ToolError } from './security-results';
import { type Operation } from './security-workspace';
import { Empty, Motion, Panel, SPLIT, TextPane } from './security-ui';

export default function Redactor({ operation }: { operation: Operation }) {
    const [input, setInput] = useState(operation.initialInput ?? '');
    const { publish } = operation;
    const tooLong = input.length > 1_000_000;
    const result = useMemo(() => (tooLong ? undefined : redactText(input)), [input, tooLong]);
    const count = result?.count ?? 0;
    const output = count ? result?.output : undefined;

    useEffect(() => {
        publish(
            output
                ? {
                      cards: [{ label: 'Redacted text', text: output }],
                      text: output,
                      title: 'Redacted text',
                  }
                : undefined,
        );
    }, [output, publish]);

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Original text"
                text={input}
                setText={setInput}
                placeholder="Paste logs, JSON, or text containing credentials or email addresses"
                wrap
            />
            <Panel
                fill
                title="Redacted text"
                actions={
                    operation.result && (
                        <ResultActions
                            operation={operation}
                            copyLabel="redacted text"
                            filename="redacted.txt"
                        />
                    )
                }
            >
                <Motion
                    motionKey={
                        tooLong ? 'too-long' : output || (input.trim() ? 'no-matches' : 'empty')
                    }
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {tooLong ? (
                        <div className="p-4">
                            <ToolError message="Enter at most 1,000,000 characters." />
                        </div>
                    ) : output ? (
                        <>
                            <p
                                role="status"
                                className="border-b border-slate-200 px-4 py-2 text-xs text-slate-600 dark:border-white/10 dark:text-slate-300"
                            >
                                {count} {count === 1 ? 'value' : 'values'} masked. Review the result
                                for anything the patterns missed.
                            </p>
                            <CodeView text={output} language="text" wrap numbers={false} />
                        </>
                    ) : input.trim() ? (
                        <NoMatches title="No sensitive values detected">
                            Check the original for formats the redactor may miss.
                        </NoMatches>
                    ) : (
                        <Empty task="redact-text" title="Redacted text will appear here">
                            Paste text to mask common credentials and email addresses.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
