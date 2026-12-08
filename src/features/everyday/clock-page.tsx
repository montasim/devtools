import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Empty, Motion, Panel } from '@/features/security/components/security-ui';
import { ToolError } from '@/features/security/components/security-results';
import { NumberField } from '@/features/utilities/components/kit';
import { describeDuration } from './date-time';
import type { EverydayTask } from './specs';

export function useTimerAlert() {
    const audio = useRef<AudioContext | undefined>(undefined);
    useEffect(
        () => () => {
            void audio.current?.close().catch(() => undefined);
            audio.current = undefined;
        },
        [],
    );
    const prepare = useCallback(() => {
        if (!window.AudioContext) return;
        try {
            audio.current ??= new AudioContext();
            void audio.current.resume().catch(() => undefined);
        } catch {
            /* The timers still update visually if browser audio is unavailable. */
        }
    }, []);
    const ring = useCallback(() => {
        const context = audio.current;
        if (!context || context.state !== 'running') return;
        for (const [offset, frequency] of [
            [0, 660],
            [0.22, 880],
            [0.44, 990],
        ]) {
            const note = context.createOscillator();
            const gain = context.createGain();
            const start = context.currentTime + offset;
            note.frequency.value = frequency;
            gain.gain.setValueAtTime(0.11, start);
            gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
            note.connect(gain).connect(context.destination);
            note.start(start);
            note.stop(start + 0.19);
        }
    }, []);
    return { prepare, ring };
}

function Countdown({ task }: { task: EverydayTask }) {
    const [input, setInput] = useState('');
    const [deadline, setDeadline] = useState<number>();
    const [now, setNow] = useState(Date.now);
    const { prepare, ring } = useTimerAlert();
    const alerted = useRef(false);
    const parsed = Date.parse(input);
    const delta = deadline === undefined ? 0 : deadline - now;
    useEffect(() => {
        if (deadline === undefined) return;
        const interval = window.setInterval(() => setNow(Date.now()), 200);
        return () => window.clearInterval(interval);
    }, [deadline]);
    useEffect(() => {
        if (deadline !== undefined && delta <= 0 && !alerted.current) {
            alerted.current = true;
            ring();
        }
    }, [deadline, delta, ring]);
    return (
        <Panel
            title="Countdown"
            fill
            guide="utility-result"
            settings={
                <label
                    data-guide="utility-settings"
                    className="flex flex-wrap items-center gap-2 text-xs"
                >
                    Target (local time)
                    <Input
                        className="h-8 w-52 max-w-full"
                        type="datetime-local"
                        value={input}
                        onChange={(event) => setInput(event.target.value)}
                    />
                </label>
            }
            actions={
                <Button
                    size="sm"
                    variant="primary"
                    disabled={!Number.isFinite(parsed)}
                    onClick={() => {
                        prepare();
                        const time = Date.now();
                        alerted.current = parsed <= time;
                        setNow(time);
                        setDeadline(parsed);
                    }}
                >
                    Set target
                </Button>
            }
        >
            {input && !Number.isFinite(parsed) && (
                <ToolError message="Enter a valid date and time." />
            )}
            {deadline === undefined ? (
                <Empty task={task} title="The countdown will appear here">
                    Choose a target date and time.
                </Empty>
            ) : (
                <ClockReadout
                    time={delta > 0 ? Math.ceil(delta / 1000) : Math.floor(-delta / 1000)}
                    label={delta > 0 ? 'Time remaining' : 'Time since target'}
                    detail={new Date(deadline).toLocaleString()}
                />
            )}
        </Panel>
    );
}

const phases = ['Focus', 'Short break', 'Long break'] as const;
function Pomodoro() {
    const [settings, setSettings] = useState([25, 5, 15, 4]);
    const [phase, setPhase] = useState(0);
    const [rounds, setRounds] = useState(0);
    const [deadline, setDeadline] = useState<number>();
    const [remaining, setRemaining] = useState<number>();
    const [now, setNow] = useState(Date.now);
    const { prepare, ring } = useTimerAlert();
    const duration = remaining ?? settings[phase] * 60_000;
    const seconds = Math.ceil(
        (deadline === undefined ? duration : Math.max(0, deadline - now)) / 1000,
    );
    const advance = useCallback(() => {
        const completed = rounds + Number(phase === 0);
        setRounds(completed);
        setPhase(phase === 0 ? (completed % settings[3] === 0 ? 2 : 1) : 0);
        setDeadline(undefined);
        setRemaining(undefined);
    }, [phase, rounds, settings]);
    useEffect(() => {
        if (deadline === undefined) return;
        const interval = window.setInterval(() => {
            const time = Date.now();
            if (time >= deadline) {
                window.clearInterval(interval);
                ring();
                advance();
            } else setNow(time);
        }, 200);
        return () => window.clearInterval(interval);
    }, [deadline, ring, advance]);
    const locked = deadline !== undefined || remaining !== undefined;
    return (
        <Panel
            title="Pomodoro timer"
            fill
            guide="utility-result"
            settings={
                <div data-guide="utility-settings" className="flex flex-wrap gap-3">
                    {[
                        'Focus (min)',
                        'Short break (min)',
                        'Long break (min)',
                        'Rounds before long break',
                    ].map((label, index) => (
                        <fieldset key={label} disabled={locked}>
                            <NumberField
                                label={label}
                                min={1}
                                max={index === 3 ? 20 : 180}
                                width="w-16"
                                value={settings[index]}
                                onChange={(value) => {
                                    if (
                                        !Number.isInteger(value) ||
                                        value < 1 ||
                                        value > (index === 3 ? 20 : 180)
                                    )
                                        return;
                                    setSettings((current) =>
                                        current.map((setting, position) =>
                                            position === index ? value : setting,
                                        ),
                                    );
                                }}
                            />
                        </fieldset>
                    ))}
                </div>
            }
            actions={
                <>
                    {/* Reset and Skip appear once a session has begun. */}
                    {(locked || rounds > 0 || phase !== 0) && (
                        <>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setDeadline(undefined);
                                    setRemaining(undefined);
                                    setRounds(0);
                                    setPhase(0);
                                }}
                            >
                                Reset
                            </Button>
                            <Button variant="outline" size="sm" onClick={advance}>
                                Skip
                            </Button>
                        </>
                    )}
                    <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                            const time = Date.now();
                            if (deadline !== undefined) {
                                setRemaining(Math.max(0, deadline - time));
                                setDeadline(undefined);
                            } else {
                                prepare();
                                setNow(time);
                                setDeadline(time + duration);
                            }
                        }}
                    >
                        {deadline !== undefined
                            ? 'Pause'
                            : remaining === undefined
                              ? 'Start'
                              : 'Resume'}
                    </Button>
                </>
            }
        >
            <ClockReadout
                time={seconds}
                label={phases[phase]}
                detail={rounds + ' focus sessions completed'}
            />
        </Panel>
    );
}

function ClockReadout({ time, label, detail }: { time: number; label: string; detail: string }) {
    return (
        <Motion
            motionKey={label}
            className="grid flex-1 place-content-center gap-3 p-4 text-center"
        >
            <p className="font-medium">{label}</p>
            <p
                role="timer"
                className="font-mono text-4xl font-semibold break-all text-brand-700 tabular-nums sm:text-6xl dark:text-brand-300"
            >
                {describeDuration(time).Duration}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">{detail}</p>
        </Motion>
    );
}

export function ClockPage({ task }: { task: EverydayTask }) {
    return task === 'utility-pomodoro' ? <Pomodoro /> : <Countdown task={task} />;
}
