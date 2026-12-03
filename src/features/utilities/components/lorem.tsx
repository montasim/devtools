import { RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PaneDivider } from '@/features/json/components/editor-panel';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import {
    lorem,
    LOREM_FORMATS,
    LOREM_MAX,
    LOREM_UNITS,
    loremStats,
    newSeed,
    type LoremFormat,
    type LoremUnit,
} from '../lorem';
import { usePreference } from '../preferences';
import { NumberField } from './kit';
import { Checkbox } from '@/components/ui/checkbox';

/** Lorem ipsum: how much and in what format in the bar, the text below; Generate makes new text. */
export default function Lorem({ operation }: { operation: Operation }) {
    const [unit, setUnit] = usePreference<LoremUnit>('lorem.unit', 'paragraphs');
    const [count, setCount] = usePreference('lorem.count', 3);
    const [format, setFormat] = usePreference<LoremFormat>('lorem.format', 'plain');
    const [start, setStart] = usePreference('lorem.start', true);
    const [seed, setSeed] = useState(newSeed);
    const n = Number.isFinite(count) ? Math.max(1, Math.min(LOREM_MAX[unit], count)) : 1;
    const text = useMemo(
        () => lorem({ unit, count: n, start, format, seed }),
        [unit, n, start, format, seed],
    );
    const stats = loremStats(text);

    const { publish } = operation;
    useEffect(() => {
        publish({
            text,
            file:
                format === 'html' ? 'lorem.html' : format === 'markdown' ? 'lorem.md' : 'lorem.txt',
            cards: [{ label: 'Lorem ipsum', text, detail: `${stats.words} words` }],
        });
    }, [format, publish, stats.words, text]);

    return (
        <Card label="Lorem ipsum">
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    <>
                        <ResultActions
                            operation={operation}
                            copyLabel="text"
                            filename={
                                format === 'html'
                                    ? 'lorem.html'
                                    : format === 'markdown'
                                      ? 'lorem.md'
                                      : 'lorem.txt'
                            }
                        />
                        <PaneDivider />
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            onClick={() => setSeed(newSeed())}
                        >
                            <HugeiconsIcon
                                key={seed}
                                icon={RefreshIcon}
                                size={14}
                                className="sec-turn"
                            />
                            Generate
                        </Button>
                    </>
                }
            >
                <NumberField
                    label="How many"
                    value={count}
                    onChange={setCount}
                    min={1}
                    max={LOREM_MAX[unit]}
                    width="w-20"
                />
                <BarSelect label="Of" value={unit} onChange={setUnit} options={LOREM_UNITS} />
                <BarSelect
                    label="Format"
                    value={format}
                    onChange={setFormat}
                    options={LOREM_FORMATS}
                />
                <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Checkbox checked={start} onCheckedChange={setStart} />
                    Start with “Lorem ipsum”
                </label>
            </Bar>
            <p className="border-b border-slate-200 px-4 py-2 text-xs text-slate-500 dark:border-white/10 dark:text-slate-400">
                {stats.words.toLocaleString('en')} words · {stats.characters.toLocaleString('en')}{' '}
                characters
            </p>
            <Motion motionKey={text} className="ws-scroll min-h-0 flex-1 overflow-y-auto">
                <pre
                    aria-live="polite"
                    className={`p-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-100 ${format === 'plain' ? 'font-sans' : 'font-mono'}`}
                >
                    {text}
                </pre>
            </Motion>
        </Card>
    );
}
