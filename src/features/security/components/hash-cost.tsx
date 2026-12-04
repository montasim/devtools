import { PlayIcon, StopIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { PaneDivider } from '@/features/json/components/editor-panel';
import { cn } from '@/lib/utils';

import {
    type CostAlgorithm,
    type CostMessage,
    recommend,
    settingCode,
    settingLabel,
    settingsFor,
    TARGET,
} from '../hash-cost';
import { ResultActions, ToolError } from './security-results';
import { Bar, BarSelect, Card, Empty, Motion } from './security-ui';
import type { Operation } from './security-workspace';

const ALGORITHMS = [
    { value: 'bcrypt', label: 'bcrypt' },
    { value: 'argon2id', label: 'Argon2id' },
] as const;

type Row = { ms?: number; skipped?: boolean };

/** Times bcrypt or Argon2id at each setting in a worker, and recommends one for this device. */
export default function HashCost({ operation }: { operation: Operation }) {
    const [algorithm, setAlgorithm] = useState<CostAlgorithm>('bcrypt');
    const [rows, setRows] = useState<Row[] | null>(null);
    const [running, setRunning] = useState(false);
    const [error, setError] = useState('');
    const worker = useRef<Worker | null>(null);
    const settings = settingsFor(algorithm);

    const stop = () => {
        worker.current?.terminate();
        worker.current = null;
        setRunning(false);
    };
    useEffect(() => () => worker.current?.terminate(), []);

    const start = () => {
        stop();
        setError('');
        setRows(settings.map(() => ({})));
        setRunning(true);
        const w = new Worker(new URL('../hash-cost.worker.ts', import.meta.url), {
            type: 'module',
        });
        worker.current = w;
        w.onmessage = (e: MessageEvent<CostMessage>) => {
            const m = e.data;
            if (m.kind === 'row') setRows((r) => r && r.map((row, i) => (i === m.index ? m : row)));
            else {
                if (m.kind === 'error') setError(m.message);
                stop();
            }
        };
        w.onerror = () => {
            setError('The test could not start in this browser.');
            stop();
        };
        w.postMessage(settings);
    };

    const pick = (next: CostAlgorithm) => {
        stop();
        setRows(null);
        setError('');
        setAlgorithm(next);
    };

    const times = rows?.map((r) => r.ms) ?? [];
    const done = !!rows && !running;
    // A stopped run hasn't reached the heavier settings: no recommendation from part of the table
    const finished = done && rows.every((r) => r.ms !== undefined || r.skipped);
    const best = finished ? recommend(settings, times) : null;
    const slowest = Math.max(1, ...times.map((t) => t ?? 0));

    const { publish } = operation;
    useEffect(() => {
        if (!done || !rows) return publish(undefined);
        const lines = rows.map(
            (r, i) =>
                `${settingLabel(settings[i])}: ${r.ms !== undefined ? `${r.ms} ms` : r.skipped ? 'skipped (too slow)' : 'not run'}${i === best ? '  (recommended)' : ''}`,
        );
        publish({
            cards: [
                {
                    label: 'Recommended on this device',
                    text:
                        best !== null
                            ? settingCode(settings[best])
                            : finished
                              ? 'None under 1 s'
                              : 'Stopped before the end',
                    ...(best !== null && { detail: `${rows[best].ms} ms` }),
                },
                {
                    label: `${algorithm === 'bcrypt' ? 'bcrypt' : 'Argon2id'} times`,
                    text: lines.join('\n'),
                },
            ],
            text: lines.join('\n'),
        });
        // settings follows algorithm
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [algorithm, best, done, finished, publish, rows]);

    return (
        <Card label="Hash cost tester">
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    <>
                        {running ? (
                            <Button variant="primary" size="sm" className="px-3" onClick={stop}>
                                <HugeiconsIcon icon={StopIcon} size={14} />
                                Stop
                            </Button>
                        ) : (
                            <Button variant="primary" size="sm" className="px-3" onClick={start}>
                                <HugeiconsIcon icon={PlayIcon} size={14} />
                                {rows ? 'Run again' : 'Run the test'}
                            </Button>
                        )}
                        {done && (
                            <>
                                <PaneDivider />
                                <ResultActions operation={operation} filename="hash-cost.txt" />
                            </>
                        )}
                    </>
                }
            >
                <BarSelect
                    label="Algorithm"
                    value={algorithm}
                    onChange={pick}
                    options={ALGORITHMS}
                />
            </Bar>
            <Motion
                motionKey={error ? 'error' : rows ? `rows-${algorithm}` : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {error ? (
                    <div className="p-4">
                        <ToolError message={error} />
                    </div>
                ) : !rows ? (
                    <Empty task="password-cost" title="The times will appear here">
                        Pick bcrypt or Argon2id, then Run the test. It hashes a dummy password at
                        each setting on this device.
                    </Empty>
                ) : (
                    <>
                        <div
                            aria-live="polite"
                            className="border-b border-slate-200 px-4 py-3 text-sm dark:border-white/10"
                        >
                            <p className="font-semibold text-slate-900 dark:text-white">
                                {running
                                    ? 'Timing each setting…'
                                    : !finished
                                      ? 'Stopped before the end: run again for a recommendation'
                                      : best !== null
                                        ? `Recommended on this device: ${settingLabel(settings[best])} (${rows[best].ms} ms)`
                                        : 'Every setting takes more than 1 s on this device'}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                Aim for {TARGET.min} ms to 1 s a hash. Your server’s speed is what
                                counts: run the same timing there before you choose.
                            </p>
                        </div>
                        <ul className="sec-cascade divide-y divide-slate-200 dark:divide-white/10">
                            {rows.map((r, i) => (
                                <li
                                    key={settingLabel(settings[i])}
                                    className={cn(
                                        'sec-row flex items-center gap-4 px-4 py-3',
                                        i === best && 'bg-brand-50/60 dark:bg-brand-500/5',
                                    )}
                                >
                                    <span className="w-40 shrink-0 text-sm font-medium text-slate-800 dark:text-slate-100">
                                        {settingLabel(settings[i])}
                                    </span>
                                    <span className="flex h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/5">
                                        {r.ms !== undefined && (
                                            <span
                                                className={cn(
                                                    'sec-swap h-full rounded-full',
                                                    r.ms > TARGET.max
                                                        ? 'bg-rose-400'
                                                        : r.ms >= TARGET.min
                                                          ? 'bg-brand-500'
                                                          : 'bg-slate-300 dark:bg-slate-600',
                                                )}
                                                style={{ width: `${(r.ms / slowest) * 100}%` }}
                                            />
                                        )}
                                    </span>
                                    <span className="w-28 shrink-0 text-right font-mono text-sm tabular-nums">
                                        {r.ms !== undefined ? (
                                            <span className="sec-swap inline-block">
                                                {r.ms.toLocaleString('en-US')} ms
                                            </span>
                                        ) : r.skipped ? (
                                            <span className="text-xs text-slate-400">
                                                Skipped, too slow
                                            </span>
                                        ) : running ? (
                                            <span className="sk ml-auto block h-2.5 w-14 rounded" />
                                        ) : (
                                            <span className="text-xs text-slate-400">Stopped</span>
                                        )}
                                    </span>
                                    <span className="hidden w-24 shrink-0 sm:block">
                                        {i === best && (
                                            <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                                                Recommended
                                            </span>
                                        )}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </>
                )}
            </Motion>
        </Card>
    );
}
