import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { meaningIssue, meaningReport, type MeaningTask } from '@/features/ai/meaning-run';
import { CLOSENESS, type Closeness, meaningLines } from '@/features/ai/meaning-text';
import { checkRuntime, useModels } from '@/features/ai/models';
import { checkSearchModel, searchDownloadMb, useSearchModel } from '@/features/ai/semantic-search';
import { NoMatches } from '@/features/json/components/result/states';
import {
    ResultActions,
    ResultValue,
    resultDividers,
    ToolError,
} from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import {
    BarSelect,
    Empty,
    Motion,
    Panel,
    SPLIT,
    TextPane,
} from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

const COPY = {
    'text-meaning-group': {
        action: 'Group lines',
        working: 'Grouping the lines by meaning',
        title: 'Groups',
        placeholder: 'Paste one item per line: feedback, keywords, log messages…',
        empty: 'Paste one item per line, then select Group lines. Lines that say similar things land in the same group, even in different words.',
    },
    'text-meaning-similar': {
        action: 'Find similar',
        working: 'Finding lines that say the same thing',
        title: 'Similar lines',
        placeholder: 'Paste one item per line',
        empty: 'Paste one item per line, then select Find similar. Pairs that say nearly the same thing are listed, closest first.',
    },
    'text-meaning-phrases': {
        action: 'Find key phrases',
        working: 'Picking the phrases that matter most',
        title: 'Key phrases',
        placeholder: 'Paste an article, notes or a description',
        empty: 'Paste a text, then select Find key phrases. The phrases that best say what it is about are listed.',
    },
} as const;
const COUNTS = ['5', '10', '15'] as const;

/** The text tools that work by meaning, with the search model running on this device. */
export default function MeaningText({
    task,
    operation,
}: {
    task: MeaningTask;
    operation: Operation;
}) {
    const copy = COPY[task];
    const [text, setText] = useState(operation.initialInput ?? '');
    const [closeness, setCloseness] = useState<Closeness>('Balanced');
    const [count, setCount] = useState<(typeof COUNTS)[number]>('10');
    const { clear, run, busy, error, result } = operation;
    const { status, progress } = useSearchModel();
    const runtime = useModels((s) => s.runtime);
    useEffect(() => {
        void checkSearchModel({ warm: false });
        void checkRuntime();
    }, []);

    const lines = meaningLines(text);
    const phrases = task === 'text-meaning-phrases';
    const issue = error || meaningIssue(task, text);
    const tooFew = phrases ? !text.trim() : lines.length < 2;
    const needsDownload = status === 'absent' || status === 'error';
    const downloading = status === 'downloading';
    const label = needsDownload
        ? `${copy.action} (${searchDownloadMb(runtime)} MB download)`
        : copy.action;

    const change =
        <T,>(set: (value: T) => void) =>
        (value: T) => {
            set(value);
            clear();
        };

    const go = () => run(() => meaningReport(task, text, { closeness, count: Number(count) }));

    const preparing = busy && (downloading || status === 'preparing');
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Text"
                text={text}
                setText={change(setText)}
                placeholder={copy.placeholder}
                wrap
                settings={
                    <div
                        data-guide="meaning-settings"
                        className="flex min-w-0 flex-wrap items-center gap-2"
                    >
                        {phrases ? (
                            <BarSelect
                                label="Phrases"
                                value={count}
                                onChange={change(setCount)}
                                options={COUNTS.map((value) => ({ value, label: value }))}
                            />
                        ) : (
                            <BarSelect
                                label="Closeness"
                                value={closeness}
                                onChange={change(setCloseness)}
                                options={CLOSENESS.map((value) => ({ value, label: value }))}
                            />
                        )}
                    </div>
                }
                action={
                    <Button
                        size="sm"
                        variant="primary"
                        onClick={go}
                        data-guide="meaning-run"
                        disabled={tooFew || busy || !!issue || status === 'unsupported'}
                    >
                        {label}
                    </Button>
                }
            />
            <Panel
                fill
                title={copy.title}
                guide="meaning-result"
                actions={
                    <ResultActions
                        operation={operation}
                        copyLabel={result?.cards.length ? copy.title.toLowerCase() : undefined}
                        filename={task.slice(5) + '.txt'}
                    />
                }
            >
                <Motion
                    motionKey={issue || (busy ? 'working' : result ? operation.text : 'empty')}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {issue ? (
                        <div className="p-4">
                            <ToolError message={issue} onRetry={go} />
                        </div>
                    ) : busy ? (
                        <WorkSkeleton
                            kind="report"
                            label={
                                preparing
                                    ? downloading
                                        ? 'Downloading the search model'
                                        : 'Getting the search model ready'
                                    : copy.working
                            }
                            done={preparing && downloading ? progress : undefined}
                            bytes={
                                preparing && downloading
                                    ? searchDownloadMb(runtime) * 1e6
                                    : undefined
                            }
                        />
                    ) : result && !result.cards.length ? (
                        <NoMatches
                            title={
                                task === 'text-meaning-similar'
                                    ? 'No similar lines'
                                    : 'No phrases found'
                            }
                        >
                            {task === 'text-meaning-similar'
                                ? 'No two lines are this alike. Set Closeness to Loose to see looser matches.'
                                : 'The text has no words to pick from. Paste sentences rather than numbers or symbols.'}
                        </NoMatches>
                    ) : result ? (
                        <div className={'sec-cascade ' + resultDividers}>
                            {result.summary && (
                                <p role="status" className="px-4 pt-3 text-sm font-medium">
                                    {result.summary}
                                </p>
                            )}
                            {result.cards.map((card, i) => (
                                <ResultValue key={i} card={card} />
                            ))}
                        </div>
                    ) : (
                        <Empty task={task} title={copy.title + ' will appear here'}>
                            {copy.empty}
                            {needsDownload &&
                                ` The first run downloads the ${searchDownloadMb(runtime)} MB search model once; your text never leaves this device.`}
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
