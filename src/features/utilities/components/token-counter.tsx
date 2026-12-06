import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { countTokens, DEFAULT_TOKEN_CONTEXT, TOKEN_INPUT_LIMIT } from '../token-count';
import { ValueRows } from './kit';

export default function TokenCounter({ operation }: { operation: Operation }) {
    const [text, setText] = useState('');
    const [context, setContext] = useState(String(DEFAULT_TOKEN_CONTEXT));
    const [expected, setExpected] = useState('0');
    const { clear, run, busy, error, result } = operation;
    const validNumber = (value: string, min: number) =>
        /^\d+$/.test(value) && Number(value) >= min && Number(value) <= 10_000_000;
    const valid = validNumber(context, 1) && validNumber(expected, 0);
    const tooLong = text.length > TOKEN_INPUT_LIMIT;

    const change = (set: (value: string) => void) => (value: string) => {
        set(value);
        clear();
    };
    const count = () =>
        run(async () => {
            const data = await countTokens(text, {
                context: Number(context),
                expectedOutput: Number(expected),
            });
            return {
                title: 'Token count',
                cards: [
                    { label: 'Input tokens · o200k_base', text: data.inputTokens.toLocaleString() },
                    { label: 'Expected output tokens', text: data.expectedOutput.toLocaleString() },
                    {
                        label: 'Context used',
                        text: data.contextUsedPercent + '% of ' + data.context.toLocaleString(),
                    },
                    { label: 'Claude · estimate', text: data.estimates.claude.toLocaleString() },
                    { label: 'Gemini · estimate', text: data.estimates.gemini.toLocaleString() },
                    { label: 'Llama · estimate', text: data.estimates.llama.toLocaleString() },
                ],
            };
        });
    const issue =
        error ||
        (tooLong
            ? 'Use at most 200,000 characters.'
            : !valid
              ? 'Enter whole numbers within the settings ranges.'
              : '');

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Text"
                text={text}
                setText={change(setText)}
                placeholder="Paste the text you want to count"
                wrap
                settings={
                    <div
                        data-guide="token-settings"
                        className="flex min-w-0 flex-wrap items-center gap-2"
                    >
                        <label className="flex min-w-0 items-center gap-2 text-xs">
                            Context window
                            <Input
                                type="number"
                                min={1}
                                max={10_000_000}
                                className="h-8 w-24"
                                value={context}
                                onChange={(event) => change(setContext)(event.target.value)}
                            />
                        </label>
                        <label className="flex min-w-0 items-center gap-2 text-xs">
                            Expected output
                            <Input
                                type="number"
                                min={0}
                                max={10_000_000}
                                className="h-8 w-24"
                                value={expected}
                                onChange={(event) => change(setExpected)(event.target.value)}
                            />
                        </label>
                    </div>
                }
                action={
                    <Button
                        size="sm"
                        variant="primary"
                        onClick={count}
                        data-guide="token-count"
                        disabled={!text || busy || !valid || tooLong}
                    >
                        Count tokens
                    </Button>
                }
            />
            <Panel
                fill
                title="Token count"
                guide="token-result"
                actions={
                    <ResultActions
                        operation={operation}
                        copyLabel={result ? 'token count' : undefined}
                        filename="token-count.txt"
                    />
                }
            >
                <Motion
                    motionKey={issue || (busy ? 'counting' : result ? operation.text : 'empty')}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {issue ? (
                        <div className="p-4">
                            <ToolError message={issue} />
                        </div>
                    ) : busy ? (
                        <WorkSkeleton kind="report" label="Counting tokens" />
                    ) : result ? (
                        <ValueRows
                            rows={result.cards.map(({ label, text }) => ({ label, value: text }))}
                        />
                    ) : (
                        <Empty task="token-count" title="Token counts will appear here">
                            Paste text, then select Count tokens. The result uses the o200k_base
                            encoding.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
