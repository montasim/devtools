import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Empty, Motion, Panel } from '@/features/security/components/security-ui';
import { ToolError } from '@/features/security/components/security-results';
import { NumberField } from '@/features/utilities/components/kit';
import { Checkbox } from '@/components/ui/checkbox';
import { Segmented } from '@/components/ui/segmented';
import { InspectorSection, KeyValue, ModeLayout, StatusSpacer } from '@/components/workspace/mode';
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
    const [focusMs, setFocusMs] = useState(0);
    const [deadline, setDeadline] = useState<number>();
    const [remaining, setRemaining] = useState<number>();
    const [now, setNow] = useState(Date.now);
    const [sound, setSound] = useState(true);
    const [autoBreaks, setAutoBreaks] = useState(false);
    const { prepare, ring } = useTimerAlert();
    const duration = remaining ?? settings[phase] * 60_000;
    const seconds = Math.ceil(
        (deadline === undefined ? duration : Math.max(0, deadline - now)) / 1000,
    );
    const nextPhase = (done: number) => (phase === 0 ? (done % settings[3] === 0 ? 2 : 1) : 0);
    const advance = useCallback(
        (finished: boolean) => {
            const completed = rounds + Number(phase === 0);
            const next = phase === 0 ? (completed % settings[3] === 0 ? 2 : 1) : 0;
            if (phase === 0 && finished) setFocusMs((total) => total + settings[0] * 60_000);
            setRounds(completed);
            setPhase(next);
            setRemaining(undefined);
            // Auto-start breaks: a finished focus round runs straight into its break
            if (finished && autoBreaks && next !== 0) {
                const time = Date.now();
                setNow(time);
                setDeadline(time + settings[next] * 60_000);
            } else setDeadline(undefined);
        },
        [autoBreaks, phase, rounds, settings],
    );
    useEffect(() => {
        if (deadline === undefined) return;
        const interval = window.setInterval(() => {
            const time = Date.now();
            if (time >= deadline) {
                window.clearInterval(interval);
                if (sound) ring();
                advance(true);
            } else setNow(time);
        }, 200);
        return () => window.clearInterval(interval);
    }, [deadline, ring, advance, sound]);
    const locked = deadline !== undefined || remaining !== undefined;
    const started = locked || rounds > 0 || phase !== 0;
    const reset = () => {
        setDeadline(undefined);
        setRemaining(undefined);
        setRounds(0);
        setPhase(0);
    };
    const toggle = () => {
        const time = Date.now();
        if (deadline !== undefined) {
            setRemaining(Math.max(0, deadline - time));
            setDeadline(undefined);
        } else {
            prepare();
            setNow(time);
            setDeadline(time + duration);
        }
    };
    const round = (rounds % settings[3]) + 1;
    const minutes = Math.round(focusMs / 60_000);
    return (
        <div data-enter-group className="flex h-full min-h-[420px] flex-col">
            <ModeLayout
                sheet="Today"
                options={
                    <>
                        <Segmented
                            variant="spec"
                            ariaLabel="Phase"
                            value={String(phase)}
                            onChange={(value) => {
                                if (locked) return;
                                setPhase(Number(value));
                            }}
                            items={[
                                { value: '0', label: 'Focus ' + settings[0] },
                                { value: '1', label: 'Short ' + settings[1] },
                                { value: '2', label: 'Long ' + settings[2] },
                            ]}
                        />
                        <label className="flex cursor-pointer items-center gap-1.5">
                            <Checkbox
                                checked={sound}
                                onCheckedChange={(c) => setSound(c === true)}
                            />
                            Sound
                        </label>
                        <label className="flex cursor-pointer items-center gap-1.5">
                            <Checkbox
                                checked={autoBreaks}
                                onCheckedChange={(c) => setAutoBreaks(c === true)}
                            />
                            Auto-start breaks
                        </label>
                    </>
                }
                inspector={
                    <>
                        <InspectorSection title="Today">
                            <KeyValue name="Focus rounds">{rounds}</KeyValue>
                            <KeyValue name="Focus time">
                                {minutes >= 60
                                    ? Math.floor(minutes / 60) + ' h ' + (minutes % 60) + ' min'
                                    : minutes + ' min'}
                            </KeyValue>
                        </InspectorSection>
                        <InspectorSection title="Lengths">
                            <div
                                data-guide="utility-settings"
                                className="grid justify-items-start gap-2"
                            >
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
                        </InspectorSection>
                    </>
                }
                status={
                    <>
                        <span>Keeps running in this tab only</span>
                        <StatusSpacer />
                        <span>
                            Next: {phases[nextPhase(rounds + Number(phase === 0))].toLowerCase()}
                        </span>
                    </>
                }
            >
                <section
                    data-guide="utility-result"
                    aria-label="Pomodoro timer"
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <ClockReadout
                        time={seconds}
                        label={
                            phase === 0
                                ? 'Focus · round ' + round + ' of ' + settings[3]
                                : phases[phase]
                        }
                        detail={rounds + ' focus sessions completed'}
                    >
                        <div className="mt-3 flex justify-center gap-2">
                            <Button variant="primary" size="sm" onClick={toggle}>
                                {deadline !== undefined
                                    ? 'Pause'
                                    : remaining === undefined
                                      ? 'Start'
                                      : 'Resume'}
                            </Button>
                            {/* Skip and Reset appear once a session has begun. */}
                            {started && (
                                <>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => advance(false)}
                                    >
                                        Skip
                                    </Button>
                                    <Button variant="outline" size="sm" onClick={reset}>
                                        Reset
                                    </Button>
                                </>
                            )}
                        </div>
                    </ClockReadout>
                </section>
            </ModeLayout>
        </div>
    );
}

function ClockReadout({
    time,
    label,
    detail,
    children,
}: {
    time: number;
    label: string;
    detail: string;
    children?: ReactNode;
}) {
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
            {children}
        </Motion>
    );
}

export function ClockPage({ task }: { task: EverydayTask }) {
    return task === 'utility-pomodoro' ? <Pomodoro /> : <Countdown task={task} />;
}
