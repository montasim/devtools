import { useEffect, useMemo, useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { CodeView } from '@/features/json/components/result/code-view';
import { NoMatches } from '@/features/json/components/result/states';

import { redactText, REDACTION_STYLES, restoreRedacted, type RedactionStyle } from '../redact';
import { ResultActions, ToolError } from './security-results';
import { type Operation } from './security-workspace';
import { BarSelect, Empty, Motion, Panel, SPLIT, TextPane } from './security-ui';

export default function Redactor({ operation }: { operation: Operation }) {
    const [input, setInput] = useState(operation.initialInput ?? '');
    const [style, setStyle] = useState<RedactionStyle>('mask');
    const [personalData, setPersonalData] = useState(false);
    const [names, setNames] = useState('');
    const [reply, setReply] = useState('');
    const { publish } = operation;
    const tooLong = input.length > 1_000_000;
    const result = useMemo(
        () =>
            tooLong
                ? undefined
                : redactText(input, {
                      style,
                      personalData,
                      names: names.split(',').slice(0, 100),
                  }),
        [input, tooLong, style, personalData, names],
    );
    const restored =
        result?.originals.size && reply ? restoreRedacted(reply, result.originals) : '';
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
                setText={(value) => {
                    setInput(value);
                    setReply('');
                }}
                settings={
                    <div
                        data-guide="redaction-options"
                        className="flex min-w-0 flex-wrap items-center gap-2"
                    >
                        <BarSelect
                            label="Mask style"
                            value={style}
                            options={REDACTION_STYLES}
                            onChange={(value) => {
                                setStyle(value);
                                setReply('');
                            }}
                        />
                        <label className="flex items-center gap-2 text-xs">
                            <Checkbox
                                checked={personalData}
                                onCheckedChange={(value) => {
                                    setPersonalData(value === true);
                                    setReply('');
                                }}
                            />
                            Phone and card numbers
                        </label>
                    </div>
                }
                placeholder="Paste logs, JSON, or text containing credentials or email addresses"
                footer={
                    <label className="flex flex-wrap items-center gap-2 p-2 px-4 text-xs">
                        Names to mask
                        <Input
                            className="h-8 min-w-36 flex-1 text-xs"
                            value={names}
                            maxLength={5000}
                            placeholder="Separate names with commas"
                            autoComplete="off"
                            spellCheck={false}
                            onChange={(event) => {
                                setNames(event.target.value);
                                setReply('');
                            }}
                        />
                    </label>
                }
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
                            {result?.originals.size ? (
                                <details className="shrink-0 border-t border-slate-200 p-3 text-sm dark:border-white/10">
                                    <summary className="cursor-pointer font-medium">
                                        Restore placeholders
                                    </summary>
                                    <textarea
                                        className="mt-2 w-full rounded-md border p-2 font-mono"
                                        aria-label="Reply with placeholders"
                                        placeholder="Paste a reply with placeholders"
                                        value={reply}
                                        onChange={(event) => setReply(event.target.value)}
                                        rows={2}
                                    />
                                    {restored && (
                                        <div className="mt-2 grid gap-2">
                                            <div>
                                                <CopyChip text={restored} what="restored text" />
                                            </div>
                                            <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all">
                                                {restored}
                                            </pre>
                                        </div>
                                    )}
                                </details>
                            ) : null}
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
