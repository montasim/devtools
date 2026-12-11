import { FilterIcon } from '@hugeicons/core-free-icons';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';

import { Checkbox } from '@/components/ui/checkbox';
import { CodeView } from '@/features/json/components/result/code-view';
import { useHandedInput } from '@/features/library/paste-input';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import {
    Empty,
    Motion,
    Panel,
    reportKey,
    TextPane,
} from '@/features/security/components/security-ui';
import { EVEN_SPLIT } from '@/features/security/components/layout';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { TextBox } from '@/features/utilities/components/kit';
import { usePreference } from '@/features/utilities/preferences';

import { JQ_FLAGS, runJq, type JqFlag } from './jq';

const NO_FLAGS: JqFlag[] = [];

/** jq: JSON on the left with the filter above it, jq's output on the right as you type. */
export default function JqPage({ operation }: { operation: Operation }) {
    const [input, setInput] = useState('');
    useHandedInput(operation.initialInput, input, setInput);
    const [filter, setFilter] = usePreference('jq.filter', '.');
    const [flags, setFlags] = usePreference<JqFlag[]>('jq.flags', NO_FLAGS);
    const { run, clear, result, error } = operation;

    useEffect(() => {
        if (!input.trim() || !filter.trim()) return clear();
        const timer = window.setTimeout(
            () =>
                run(async () => {
                    const r = await runJq(input, filter, flags);
                    const cards = [
                        {
                            label: 'Filter',
                            text: filter,
                            detail: flags
                                .map((f) => JQ_FLAGS.find((x) => x.value === f)?.flag)
                                .join(' '),
                        },
                        {
                            label: 'Output',
                            text: r.output,
                            detail: `${r.results} result${r.results === 1 ? '' : 's'}`,
                        },
                    ];
                    return {
                        cards,
                        text: r.output,
                        file: 'jq-output.json',
                        summary: cards[1].detail,
                    };
                }),
            250,
        );
        return () => window.clearTimeout(timer);
    }, [clear, filter, flags, input, run]);

    const output = result?.cards.find((c) => c.label === 'Output');
    const toggle = (f: JqFlag, on: boolean) =>
        setFlags(on ? [...flags, f] : flags.filter((x) => x !== f));
    const json = !flags.includes('raw');

    return (
        <div data-enter-group className={EVEN_SPLIT}>
            <TextPane
                title="JSON"
                text={input}
                setText={setInput}
                placeholder='{ "items": [ { "name": "Ada" } ] }'
                colour="json"
                onFileDrop={(file) => {
                    if (file.size > 5 * 1024 * 1024)
                        return toast.error('Choose a file smaller than 5 MB');
                    void file.text().then(setInput, () => toast.error('Could not read the file'));
                }}
            />
            <Panel
                fill
                flush
                title={result?.snapshot ? 'Saved output' : 'Output'}
                actions={
                    result && (
                        <>
                            {result.summary && (
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                    {result.summary}
                                </span>
                            )}
                            <ResultActions
                                operation={operation}
                                copyLabel="output"
                                filename="jq-output.json"
                            />
                        </>
                    )
                }
                settings={
                    <>
                        <TextBox
                            label="jq filter"
                            icon={FilterIcon}
                            value={filter}
                            onChange={setFilter}
                            placeholder=".items[] | select(.price < 10) | .name"
                            mono
                            className="min-w-36 basis-auto sm:max-w-none"
                        />
                        {JQ_FLAGS.map((f) => (
                            <label
                                key={f.value}
                                title={f.title}
                                className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400"
                            >
                                <Checkbox
                                    checked={flags.includes(f.value)}
                                    onCheckedChange={(on) => toggle(f.value, on)}
                                />
                                {f.label}
                            </label>
                        ))}
                    </>
                }
            >
                <Motion
                    motionKey={
                        operation.busy && !result ? 'busy' : error ? 'error' : reportKey(result)
                    }
                    className="panel-scroll flex min-h-0 flex-1 flex-col overflow-auto"
                >
                    {operation.busy && !result ? (
                        <WorkSkeleton kind="report" label="Running jq…" />
                    ) : error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : output ? (
                        output.text ? (
                            <CodeView
                                text={output.text}
                                language={json ? 'json' : 'text'}
                                wrap={false}
                            />
                        ) : (
                            <p className="p-4 text-sm text-slate-600 dark:text-slate-300">
                                The filter gave no output: nothing matched. Try . to see the whole
                                input, or check the names (they are case-sensitive).
                            </p>
                        )
                    ) : input.trim() && !filter.trim() ? (
                        <Empty task="jq-run" title="Enter a jq filter">
                            Use the jq filter above the output. Enter . to show the entire JSON
                            input.
                        </Empty>
                    ) : (
                        <Empty task="jq-run" title="jq’s output will appear here">
                            Paste or drop JSON in the input editor. The jq filter above the output
                            runs automatically as you type.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
