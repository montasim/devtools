import { useEffect, useRef, useState } from 'react';

import { useHydrated } from '@/hooks/use-hydrated';
import { useToolValues } from '@/hooks/use-tool-values';
import { firstNow, firstZone } from '@/lib/first-paint';
import { beep, chime } from '@/lib/beep';
import {
    beatAt,
    stamp,
    clockText,
    momentText,
    offsetText,
    parseMoment,
    parseZones,
    pomodoroPhase,
    spanText,
    timerLength,
    zoneRows,
    type Run,
} from '@/lib/timers';

type Value = string | number | boolean | undefined;
export type TimerControl = {
    label: string;
    icon: 'play' | 'pause' | 'next' | 'lap' | 'restart';
    primary?: boolean;
    onPress: () => void;
};
export type TimerView = {
    progress: number;
    time: string;
    label: string;
    controls: TimerControl[];
    table?: { columns: string[]; rows: string[][] };
    status: [string, string];
    section: { title: string; facts: [string, string][] };
};

const fresh = (sig: string): Run => ({ sig, startedAt: null, carried: 0, laps: [], skip: 0 });

export function useNow(every: number, first: number) {
    const [now, setNow] = useState(first);
    useEffect(() => {
        const tick = () => setNow(Date.now());
        const first = setTimeout(tick, 0);
        const timer = setInterval(tick, every);
        return () => {
            clearTimeout(first);
            clearInterval(timer);
        };
    }, [every]);
    return now;
}

const SIG_KEYS: Record<string, string[]> = {
    'countdown-timer': ['preset', 'minutes', 'seconds'],
    stopwatch: ['mode', 'preset', 'minutes', 'seconds'],
    'pomodoro-timer': ['focus', 'short', 'long', 'rounds'],
    metronome: ['bpm', 'beats'],
};

export type TimerClock = { now: number; stored: Run; setRun: (run: Run) => void };

export function useTimerClock(id: string): TimerClock {
    const hydrated = useHydrated();
    const live = id === 'world-clock' || id === 'countdown';
    const now = useNow(live ? 1000 : 50, live && !hydrated ? firstNow() : 0);
    const [stored, setRun] = useState<Run>(() => fresh(''));
    return { now, stored, setRun };
}

export function useTimerView(
    id: string,
    { now, stored, setRun }: TimerClock,
    audible = false,
): TimerView {
    const hydrated = useHydrated();
    const ctx = useToolValues();
    const values: Record<string, Value> = Object.fromEntries(
        (ctx?.fields ?? []).map((field) => [field.key, ctx?.values[field.key] ?? field.i]),
    );
    const sig = (SIG_KEYS[id] ?? []).map((key) => String(values[key])).join('|');
    const run = stored.sig === sig ? stored : fresh(sig);
    const running = run.startedAt !== null;
    const elapsed = run.carried + (running && now ? Math.max(0, now - (run.startedAt ?? now)) : 0);
    const start = () => setRun({ ...run, startedAt: stamp() });
    const pause = () =>
        setRun({
            ...run,
            startedAt: null,
            carried: run.carried + stamp() - (run.startedAt ?? stamp()),
        });
    const reset = () => setRun(fresh(sig));
    const toggle = (labels: [string, string]): TimerControl =>
        running
            ? { label: labels[0], icon: 'pause', primary: true, onPress: pause }
            : { label: labels[1], icon: 'play', primary: true, onPress: start };
    const restart: TimerControl = { label: 'Reset', icon: 'restart', onPress: reset };

    const bpm = Math.min(260, Math.max(30, Number(values.bpm) || 120));
    const beats = Math.min(12, Math.max(1, Math.round(Number(values.beats) || 4)));
    const bars = Math.min(4, Math.max(1, Math.round(Number(values.bars) || 2)));
    const accent = values.accent !== 'Off' && values.accent !== false;
    const volume = Math.min(100, Math.max(1, Number(values.volume) || 30));
    const metronome = id === 'metronome' ? beatAt(elapsed, bpm, beats, bars) : undefined;
    const clicks = audible && running && metronome ? metronome.count : -1;
    const click = useRef(() => {});
    useEffect(() => {
        click.current = () =>
            beep(metronome?.beat === 1 && accent ? 1500 : 1000, 60, volume / 100, 'square');
    });
    useEffect(() => {
        if (clicks >= 0) click.current();
    }, [clicks]);

    const pomodoro = id === 'pomodoro-timer' ? pomodoroAt(values, elapsed + run.skip) : undefined;
    const phaseStep = audible && running && pomodoro ? pomodoro.step : -1;
    const timerLeft = timerLength(values) - elapsed;
    const timer = id === 'countdown-timer' || (id === 'stopwatch' && values.mode === 'Timer');
    const silent = values.sound === false;
    const timesUp = timer && running && timerLeft <= 0;
    const ring = phaseStep > 0 || (audible && timesUp && !silent);
    useEffect(() => {
        if (ring) chime();
    }, [phaseStep, ring]);

    if (id === 'world-clock') {
        const at = parseMoment(values.at);
        const moment = at ?? (now ? new Date(now) : undefined);
        const zones = parseZones(values.zones);
        const here = hydrated ? Intl.DateTimeFormat().resolvedOptions().timeZone : firstZone();
        const { rows, bad } = zoneRows(
            zones,
            moment ?? new Date(0),
            String(values.region ?? ''),
            String(values.group ?? ''),
        );
        const local = moment ? zoneRows([here], moment, '', '').rows[0] : undefined;
        return {
            progress: moment ? (moment.getSeconds() / 60) * 100 : 0,
            time: local?.time ?? '--:--',
            label: local ? `${local.city} · ${local.day}` : 'Your time',
            controls: [],
            table: {
                columns: ['City', 'Time', 'Day', 'Offset'],
                rows: rows.map((row) => [
                    row.city,
                    moment ? row.time : '--:--',
                    moment ? row.day : '––– –– –––––',
                    `${moment ? offsetText(row.offset) : 'UTC–––:––– · ––– h'}${local ? ` · ${signed((row.offset - local.offset) / 60)} h` : ''}`,
                ]),
            },
            status: [
                at === null
                    ? '“At” isn’t a date and time · showing now'
                    : at
                      ? `At ${momentText(at)}`
                      : 'Updates every second',
                bad.length
                    ? `Unknown: ${bad.join(', ')}`
                    : `${rows.length} of ${zones.length} zones`,
            ],
            section: {
                title: 'Your zone',
                facts: [
                    ['Zone', here],
                    ['Offset', local ? offsetText(local.offset) : '—'],
                ],
            },
        };
    }

    if (id === 'countdown') {
        const target = parseMoment(values.target);
        const left = target && now ? target.getTime() - now : 0;
        return {
            progress: target && now ? ((Math.abs(left) % 60_000) / 60_000) * 100 : 0,
            time: target && now ? spanText(left) : '--:--',
            label:
                target === undefined
                    ? 'Type a target like 2026-12-31T23:59'
                    : target === null
                      ? 'Enter a valid date and time'
                      : left >= 0
                        ? 'Time remaining'
                        : 'Time since target',
            controls: [],
            status: ['Keeps running in this tab only', left < 0 ? 'Target has passed' : ''],
            section: {
                title: 'Target',
                facts: target
                    ? [
                          ['Date', momentText(target)],
                          [
                              'Hours',
                              `${Math.floor(Math.abs(left) / 3_600_000).toLocaleString('en-GB')} h`,
                          ],
                      ]
                    : [['Date', 'Not set']],
            },
        };
    }

    if (timer || id === 'stopwatch') {
        if (timer) {
            const length = timerLength(values);
            const left = Math.max(0, length - elapsed);
            return {
                progress: length ? (left / length) * 100 : 0,
                time: clockText(left),
                label: timesUp
                    ? 'Time’s up!'
                    : running
                      ? 'Timer running'
                      : elapsed
                        ? 'Timer paused'
                        : 'Timer',
                controls: [
                    toggle(['Pause', elapsed ? 'Resume' : 'Start']),
                    ...(elapsed ? [restart] : []),
                ],
                status: [
                    length
                        ? silent
                            ? 'Silent at zero'
                            : 'Chimes at zero'
                        : 'Select a duration, then select Start.',
                    '',
                ],
                section: {
                    title: 'Timer',
                    facts: [
                        [
                            'Ends at',
                            now && running
                                ? new Date(now + left).toLocaleTimeString('en-GB', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                      second: '2-digit',
                                  })
                                : 'When you press Start',
                        ],
                    ],
                },
            };
        }
        const laps = run.laps.map((total, i) => [
            `Lap ${i + 1}`,
            clockText(total - (run.laps[i - 1] ?? 0), true),
            clockText(total, true),
        ]);
        return {
            progress: ((elapsed % 60_000) / 60_000) * 100,
            time: clockText(elapsed, true),
            label: running ? `Lap ${run.laps.length + 1}` : elapsed ? 'Paused' : 'Stopwatch',
            controls: [
                toggle(['Pause', elapsed ? 'Resume' : 'Start']),
                ...(running
                    ? [
                          {
                              label: 'Lap',
                              icon: 'lap' as const,
                              onPress: () => setRun({ ...run, laps: [...run.laps, elapsed] }),
                          },
                      ]
                    : []),
                ...(elapsed ? [restart] : []),
            ],
            table: laps.length
                ? { columns: ['Lap', 'Split', 'Total'], rows: laps.reverse() }
                : undefined,
            status: [
                'Keeps running in this tab only',
                `${run.laps.length} ${run.laps.length === 1 ? 'lap' : 'laps'}`,
            ],
            section: {
                title: 'Laps',
                facts: run.laps.length
                    ? [
                          [
                              'Fastest',
                              clockText(
                                  Math.min(...run.laps.map((t, i) => t - (run.laps[i - 1] ?? 0))),
                                  true,
                              ),
                          ],
                      ]
                    : [['Laps', 'Press Lap while it runs']],
            },
        };
    }

    if (metronome) {
        const seconds = (60 / bpm) * beats * bars;
        return {
            progress: running ? (metronome.beat / beats) * 100 : 0,
            time: String(bpm),
            label: running ? `BPM · beat ${metronome.beat} of ${beats}` : 'BPM',
            controls: [toggle(['Stop', 'Start'])],
            status: [
                'Sound plays on this device',
                running ? `Bar ${metronome.bar} of ${bars}` : `${beats}/4 time`,
            ],
            section: {
                title: 'Pattern',
                facts: [
                    ['Accent', accent ? 'First beat' : 'None'],
                    ['Volume', `${volume}%`],
                    [
                        'Click track',
                        `${bars} ${bars === 1 ? 'bar' : 'bars'} · ${seconds.toFixed(1)} s`,
                    ],
                ],
            },
        };
    }

    const rounds = Math.max(1, Math.round(Number(values.rounds) || 4));
    const phase = pomodoro ?? {
        phase: pomodoroPhase(values, 0),
        left: pomodoroPhase(values, 0).ms,
        step: 0,
        done: 0,
    };
    const next = pomodoroPhase(values, phase.step + 1);
    return {
        progress: (phase.left / phase.phase.ms) * 100,
        time: clockText(phase.left),
        label: `${phase.phase.name} · round ${phase.phase.round} of ${Math.max(1, Math.round(Number(values.rounds) || 4))}`,
        controls: [
            toggle(['Pause', elapsed ? 'Resume' : 'Start']),
            {
                label: 'Skip',
                icon: 'next',
                onPress: () => setRun({ ...run, skip: run.skip + phase.left }),
            },
            ...(elapsed || run.skip ? [restart] : []),
        ],
        status: [
            running
                ? 'Keeps running in this tab only'
                : elapsed || run.skip
                  ? 'Paused'
                  : 'Press Start to begin',
            `Next: ${next.name.toLowerCase()} · ${next.ms / 60_000} min`,
        ],
        section: {
            title: 'This session',
            facts: [
                ['Focus sessions completed', String(phase.done)],
                ['Focus time', clockText(phase.done * pomodoroPhase(values, 0).ms)],
                [
                    'Full cycle',
                    clockText(
                        Array.from(
                            { length: rounds * 2 },
                            (_, step) => pomodoroPhase(values, step).ms,
                        ).reduce((sum, ms) => sum + ms, 0),
                    ),
                ],
            ],
        },
    };
}

const signed = (x: number) => `${x < 0 ? '−' : '+'}${Math.abs(x)}`;

function pomodoroAt(values: Record<string, Value>, elapsed: number) {
    let rest = elapsed;
    let step = 0;
    let done = 0;
    for (
        let phase = pomodoroPhase(values, 0);
        rest >= phase.ms && step < 1000;
        phase = pomodoroPhase(values, step)
    ) {
        rest -= phase.ms;
        if (phase.name === 'Focus') done++;
        step++;
    }
    const phase = pomodoroPhase(values, step);
    return { phase, left: phase.ms - rest, step, done };
}
