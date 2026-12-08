import { useEffect, useId, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Segmented } from '@/components/ui/segmented';
import { useTimerAlert } from '@/features/everyday/clock-page';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import {
    elapsedAt,
    emptyStopwatch,
    formatElapsed,
    formatRemaining,
    stopwatchAction,
    timerDuration,
    timerPresets,
} from '../stopwatch';

const modes = [
    { value: 'stopwatch', label: 'Stopwatch' },
    { value: 'timer', label: 'Timer' },
] as const;

export default function StopwatchPage({ operation }: { operation: Operation }) {
    const [mode, setMode] = useState<'stopwatch' | 'timer'>('stopwatch');
    const [state, setState] = useState(emptyStopwatch);
    const [timer, setTimer] = useState(emptyStopwatch);
    const [preset, setPreset] = useState<number | 'custom'>(25);
    const [minutes, setMinutes] = useState('25');
    const [seconds, setSeconds] = useState('0');
    const [now, setNow] = useState(Date.now);
    const durationHelp = useId();
    const isTimer = mode === 'timer';
    const running = state.startedAt !== null;
    const duration = preset === 'custom' ? timerDuration(minutes, seconds) : preset * 60_000;
    const remaining = Math.max(0, duration - elapsedAt(timer, now));
    const timerRunning = timer.startedAt !== null && remaining > 0;
    const timerStarted = timer.startedAt !== null || timer.elapsed > 0;
    const finished = timerStarted && remaining === 0;
    const timerLocked = timerStarted && !finished;
    const ticking = timerRunning || (running && !isTimer);
    const { prepare, ring } = useTimerAlert();
    useEffect(() => {
        if (finished) ring();
    }, [finished, ring]);
    const active = isTimer ? timerRunning : running;
    const paused = isTimer ? timerLocked : state.elapsed > 0;
    const { publish } = operation;
    const laps = state.laps;

    useEffect(() => {
        if (!ticking) return;
        let frame = 0;
        const update = () => {
            setNow(Date.now());
            frame = requestAnimationFrame(update);
        };
        frame = requestAnimationFrame(update);
        return () => cancelAnimationFrame(frame);
    }, [ticking]);

    useEffect(() => {
        const csv = [
            'Lap,Split,Total',
            ...laps.map((total, index) =>
                [
                    index + 1,
                    formatElapsed(total - (laps[index - 1] ?? 0)),
                    formatElapsed(total),
                ].join(','),
            ),
        ].join('\n');
        publish(
            !isTimer && laps.length
                ? {
                      text: csv,
                      cards: [{ label: 'Laps', text: csv }],
                      file: 'laps.csv',
                      title: 'Stopwatch laps',
                  }
                : undefined,
        );
    }, [isTimer, laps, publish]);

    const apply = (action: Parameters<typeof stopwatchAction>[1]) => {
        const time = Date.now();
        setNow(time);
        setState((current) => stopwatchAction(current, action, time));
    };

    const toggleTimer = () => {
        const time = Date.now();
        if (!timerRunning) prepare();
        setNow(time);
        setTimer((current) => {
            if (timerRunning) return stopwatchAction(current, 'pause', time);
            return stopwatchAction(finished ? emptyStopwatch() : current, 'start', time);
        });
    };

    const selectPreset = (next: number | 'custom') => {
        setPreset(next);
        setTimer(emptyStopwatch());
    };

    return (
        <div className="flex h-full min-h-0 flex-1 flex-col" data-enter>
            <Card label={isTimer ? 'Timer' : 'Stopwatch'}>
                <Bar
                    actions={
                        !isTimer &&
                        operation.result && (
                            <ResultActions
                                operation={operation}
                                filename="laps.csv"
                                copyLabel="laps"
                            />
                        )
                    }
                >
                    <Segmented
                        items={[...modes]}
                        value={mode}
                        onChange={(next) => {
                            setNow(Date.now());
                            setMode(next);
                        }}
                        ariaLabel="Clock mode"
                        variant="mode"
                    />
                    <Button
                        size="sm"
                        variant="primary"
                        disabled={isTimer && !duration}
                        onClick={isTimer ? toggleTimer : () => apply(running ? 'pause' : 'start')}
                    >
                        {active ? 'Pause' : paused ? 'Resume' : 'Start'}
                    </Button>
                    {/* Lap and Reset appear once they can do something. */}
                    {!isTimer && running && (
                        <Button size="sm" variant="outline" onClick={() => apply('lap')}>
                            Lap
                        </Button>
                    )}
                    {(isTimer ? timerStarted : running || !!state.elapsed) && (
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={
                                isTimer ? () => setTimer(emptyStopwatch()) : () => apply('reset')
                            }
                        >
                            Reset
                        </Button>
                    )}
                </Bar>
                {isTimer && (
                    <fieldset className="flex flex-col items-center gap-3 px-3 pt-5">
                        <legend className="sr-only">Timer duration</legend>
                        <div className="flex flex-wrap justify-center gap-2">
                            {timerPresets.map((value) => (
                                <Button
                                    key={value}
                                    size="sm"
                                    variant={preset === value ? 'primary' : 'outline'}
                                    aria-pressed={preset === value}
                                    disabled={timerLocked}
                                    onClick={() => selectPreset(value)}
                                >
                                    {value} min
                                </Button>
                            ))}
                            <Button
                                size="sm"
                                variant={preset === 'custom' ? 'primary' : 'outline'}
                                aria-pressed={preset === 'custom'}
                                disabled={timerLocked}
                                onClick={() => selectPreset('custom')}
                            >
                                Custom
                            </Button>
                        </div>
                        {preset === 'custom' && (
                            <div className="flex flex-col items-center gap-2">
                                <div className="flex flex-wrap justify-center gap-2">
                                    <label className="flex items-center gap-2 text-xs">
                                        Minutes
                                        <Input
                                            className="h-8 w-18 px-2"
                                            type="number"
                                            min={0}
                                            max={1439}
                                            inputMode="numeric"
                                            value={minutes}
                                            disabled={timerLocked}
                                            aria-describedby={durationHelp}
                                            onChange={(event) => {
                                                setMinutes(event.target.value);
                                                setTimer(emptyStopwatch());
                                            }}
                                        />
                                    </label>
                                    <label className="flex items-center gap-2 text-xs">
                                        Seconds
                                        <Input
                                            className="h-8 w-16 px-2"
                                            type="number"
                                            min={0}
                                            max={59}
                                            inputMode="numeric"
                                            value={seconds}
                                            disabled={timerLocked}
                                            aria-describedby={durationHelp}
                                            onChange={(event) => {
                                                setSeconds(event.target.value);
                                                setTimer(emptyStopwatch());
                                            }}
                                        />
                                    </label>
                                </div>
                                <p
                                    id={durationHelp}
                                    className="text-center text-xs text-slate-500 dark:text-slate-400"
                                >
                                    {!duration &&
                                        'Enter a duration from 1 second to 23 hours 59 minutes 59 seconds. Use 0–59 for seconds.'}
                                </p>
                            </div>
                        )}
                    </fieldset>
                )}
                <div
                    role="timer"
                    aria-label={isTimer ? 'Time remaining' : 'Elapsed time'}
                    className="py-8 text-center font-mono text-4xl tabular-nums sm:text-6xl"
                >
                    {isTimer ? formatRemaining(remaining) : formatElapsed(elapsedAt(state, now))}
                </div>
                <Motion
                    motionKey={isTimer ? `timer-${finished}` : String(laps.length)}
                    className="flex min-h-0 flex-1 flex-col overflow-auto"
                >
                    {isTimer ? (
                        <div
                            role="status"
                            className="flex flex-1 items-start justify-center px-3 text-center text-sm text-slate-500 dark:text-slate-400"
                        >
                            {finished
                                ? 'Time’s up!'
                                : timerRunning
                                  ? 'Timer running'
                                  : timerLocked
                                    ? 'Timer paused'
                                    : 'Select a duration, then select Start.'}
                        </div>
                    ) : laps.length ? (
                        <table className="w-full text-center text-sm">
                            <thead className="border-b">
                                <tr>
                                    <th scope="col" className="p-2">
                                        Lap
                                    </th>
                                    <th scope="col">Split</th>
                                    <th scope="col">Total</th>
                                </tr>
                            </thead>
                            <tbody className="sec-cascade divide-y">
                                {laps.map((total, index) => (
                                    <tr key={index}>
                                        <td className="p-2">{index + 1}</td>
                                        <td className="font-mono">
                                            {formatElapsed(total - (laps[index - 1] ?? 0))}
                                        </td>
                                        <td className="font-mono">{formatElapsed(total)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    ) : (
                        <Empty task="time-stopwatch" title="Laps will appear here">
                            Start the stopwatch, then select Lap to record a split.
                        </Empty>
                    )}
                </Motion>
            </Card>
        </div>
    );
}
