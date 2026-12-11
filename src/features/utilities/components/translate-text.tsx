import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/button';
import { SearchSelect } from '@/components/ui/search-select';
import { useModelAction } from '@/features/ai/model-download';
import { useModel } from '@/features/ai/models';
import {
    browserCan,
    type Engine,
    ENGINES,
    type Language,
    LANGUAGE_CODES,
    LANGUAGES,
    translate,
    translateIssue,
    translationSummary,
} from '@/features/ai/translate';
import {
    ResultActions,
    ResultValue,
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

const NAMES = LANGUAGE_CODES.map((value) => ({ value, label: LANGUAGES[value] })).sort((a, b) =>
    a.label.localeCompare(b.label),
);

/** Text → Translate: the browser's built-in translator, else the M2M100 model on this device. */
export default function TranslateText({ operation }: { operation: Operation }) {
    const [text, setText] = useState(operation.initialInput ?? '');
    const [from, setFrom] = useState<Language | 'auto'>('auto');
    const [to, setTo] = useState<Language>('es');
    const [engine, setEngine] = useState<Engine>('Automatic');
    const { clear, run, busy, error, result } = operation;
    const model = useModelAction('translate', 'Translate');
    const { progress } = useModel('translate');
    // Can the browser do this pair? (undefined while asking, and with From on Detect)
    const [answer, setAnswer] = useState<{ pair: string; can: boolean }>();
    const pair = `${from}>${to}`;
    useEffect(() => {
        let live = true;
        if (from !== 'auto')
            void browserCan(from, to).then(
                (can) => live && setAnswer({ pair: `${from}>${to}`, can }),
            );
        return () => {
            live = false;
        };
    }, [from, to]);
    const browser = answer?.pair === pair ? answer.can : undefined;

    const usesModel =
        engine === 'Downloaded model' || (engine === 'Automatic' && browser === false);
    const issue = error || translateIssue(text, from, to);
    const label = usesModel ? model.label : 'Translate';

    const change =
        <T,>(set: (value: T) => void) =>
        (value: T) => {
            set(value);
            clear();
        };

    const go = () =>
        run(async (): Promise<Report> => {
            const done = await translate(text, { from, to, engine });
            return {
                title: 'Translation',
                text: done.text,
                summary: translationSummary(done),
                cards: [{ label: LANGUAGES[done.to], text: done.text }],
            };
        });

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Text"
                text={text}
                setText={change(setText)}
                placeholder="Paste or type the text to translate"
                wrap
                settings={
                    <div
                        data-guide="translate-settings"
                        className="flex min-w-0 flex-wrap items-center gap-2"
                    >
                        <SearchSelect
                            label="From"
                            value={from}
                            onChange={change(setFrom)}
                            options={[{ value: 'auto' as const, label: 'Detect' }, ...NAMES]}
                            placeholder="Search languages…"
                            empty="No such language"
                        />
                        <SearchSelect
                            label="To"
                            value={to}
                            onChange={change(setTo)}
                            options={NAMES}
                            placeholder="Search languages…"
                            empty="No such language"
                        />
                        <BarSelect
                            label="Engine"
                            value={engine}
                            onChange={change(setEngine)}
                            options={ENGINES.map((value) => ({ value, label: value }))}
                        />
                    </div>
                }
                action={
                    <Button
                        size="sm"
                        variant="primary"
                        onClick={go}
                        data-guide="translate-run"
                        disabled={
                            !text.trim() || busy || !!issue || (usesModel && model.unsupported)
                        }
                    >
                        {label}
                    </Button>
                }
            />
            <Panel
                fill
                title="Translation"
                guide="translate-result"
                actions={
                    <ResultActions
                        operation={operation}
                        copyLabel={result ? 'translation' : undefined}
                        filename="translation.txt"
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
                        <div className="flex min-h-0 flex-1 flex-col">
                            <WorkSkeleton
                                kind="report"
                                label={
                                    model.downloading
                                        ? 'Downloading the translation model'
                                        : 'Translating'
                                }
                                done={model.downloading ? progress : undefined}
                            />
                        </div>
                    ) : result ? (
                        <div className="sec-cascade">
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
                        <Empty task="text-translate" title="The translation will appear here">
                            Paste a text, pick the language to translate it to, then select
                            Translate. Your browser’s built-in translator does it when it can;
                            otherwise the M2M100 model runs on this device
                            {usesModel && !model.here
                                ? `, after a one-time ${model.label.match(/\d+ MB/)?.[0] ?? ''} download`
                                : ''}
                            . The text never leaves this device.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
