import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import {
    CLOSENESS,
    type Closeness,
    groupByMeaning,
    keyPhrases,
    MEANING_MAX_LINES,
    meaningLines,
    phraseCandidates,
    similarPairs,
    textChunks,
} from '@/features/ai/meaning-text';
import { checkRuntime, useModels } from '@/features/ai/models';
import {
    checkSearchModel,
    embedTexts,
    searchDownloadMb,
    useSearchModel,
} from '@/features/ai/semantic-search';
import { NoMatches } from '@/features/json/components/result/states';
import {
    ResultActions,
    ResultValue,
    resultDividers,
    ToolError,
} from '@/features/security/components/security-results';
import type { Operation, Report } from '@/features/security/components/security-workspace';
import {
    BarSelect,
    Empty,
    Motion,
    Panel,
    SPLIT,
    TextPane,
} from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

export type MeaningTask = 'text-meaning-group' | 'text-meaning-similar' | 'text-meaning-phrases';

const COPY = {
    'text-meaning-group': {
        action: 'Group lines',
        title: 'Groups',
        placeholder: 'Paste one item per line: feedback, keywords, log messages…',
        empty: 'Paste one item per line, then select Group lines. Lines that say similar things land in the same group, even in different words.',
    },
    'text-meaning-similar': {
        action: 'Find similar',
        title: 'Similar lines',
        placeholder: 'Paste one item per line',
        empty: 'Paste one item per line, then select Find similar. Pairs that say nearly the same thing are listed, closest first.',
    },
    'text-meaning-phrases': {
        action: 'Find key phrases',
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
    const issue =
        error ||
        (!phrases && lines.length > MEANING_MAX_LINES
            ? `Use at most ${MEANING_MAX_LINES.toLocaleString()} lines (this text has ${lines.length.toLocaleString()}).`
            : phrases && text.length > 100_000
              ? 'Use at most 100,000 characters.'
              : '');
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

    const go = () =>
        run(async (): Promise<Report> => {
            if (task === 'text-meaning-phrases') {
                const candidates = phraseCandidates(text);
                const chunks = textChunks(text);
                if (!candidates.length) return { title: copy.title, cards: [] };
                const vectors = await embedTexts([...chunks, ...candidates]);
                const split = chunks.length * 384;
                const found = keyPhrases(
                    candidates,
                    vectors.subarray(split),
                    vectors.subarray(0, split),
                    chunks.length,
                    Number(count),
                );
                return {
                    title: copy.title,
                    text: found.map((k) => k.phrase).join('\n'),
                    cards: found.map((k) => ({
                        label: k.phrase,
                        text: '',
                        detail: `${k.score}% match with the text`,
                    })),
                };
            }
            const vectors = await embedTexts(lines);
            if (task === 'text-meaning-group') {
                const groups = groupByMeaning(lines, vectors, closeness);
                return {
                    title: copy.title,
                    summary: `${groups.length} groups from ${lines.length} lines`,
                    text: groups.map((g) => g.lines.join('\n')).join('\n\n'),
                    cards: groups.map((g, i) => ({
                        label: `Group ${i + 1} · ${g.lines.length} ${g.lines.length === 1 ? 'line' : 'lines'}`,
                        detail: `Like “${g.label}”`,
                        text: g.lines.join('\n'),
                    })),
                };
            }
            const pairs = similarPairs(lines, vectors, closeness);
            return {
                title: copy.title,
                text: pairs.map((p) => `${p.score}%\t${p.a}\t${p.b}`).join('\n'),
                cards: pairs.slice(0, 200).map((p) => ({
                    label: `${p.score}% alike`,
                    text: `${p.a}\n${p.b}`,
                })),
            };
        });

    const pct = Math.round(progress * 100);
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
                            <ToolError message={issue} />
                        </div>
                    ) : busy ? (
                        <>
                            {preparing && (
                                <div className="grid gap-1 px-4 pt-4 text-xs text-slate-600 dark:text-slate-300">
                                    {downloading
                                        ? `Downloading the search model… ${pct}%`
                                        : 'Getting the search model ready…'}
                                    <span
                                        role="progressbar"
                                        aria-label="Search model"
                                        aria-valuenow={pct}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        className="block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
                                    >
                                        <span
                                            className="block h-full rounded-full bg-brand-500 transition-[width] duration-300"
                                            style={{ width: `${pct}%` }}
                                        />
                                    </span>
                                </div>
                            )}
                            <WorkSkeleton kind="report" label={copy.action + '…'} />
                        </>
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
