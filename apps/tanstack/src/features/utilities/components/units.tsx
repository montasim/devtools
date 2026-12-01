import { ArrowRight02Icon, Calendar03Icon, CalculatorIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo } from 'react';

import {
    BINARY_UNITS,
    convertToAllDataSizes,
    convertToAllTimeDurations,
    DECIMAL_UNITS,
    formatTimeISO,
    formatTimeInZone,
    getAllTimezones,
    getTimezoneOffsetLabel,
    POPULAR_TIMEZONES,
    TIME_UNITS,
    type UnitSystem,
} from '@legacy/unit/utils/unit-operations';
import { Button } from '@/components/ui/button';
import { PaneDivider } from '@/features/json/components/editor-panel';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import { CopyChip } from '@/features/json/components/result/cards-view';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import { cityOf, fromYou, timeOfDay, zoneAt } from '../zones';
import { GroupBand } from './reference-page';
import { rowsReport, TextBox, ValueRows, type ValueRow } from './kit';

/** Units: data sizes, durations, or one moment across time zones. */
export default function Units({ task, operation }: { task: TaskId; operation: Operation }) {
    if (task === 'unit-time') return <TimeUnits operation={operation} />;
    if (task === 'unit-timezone') return <ZoneUnits operation={operation} />;
    return <DataUnits operation={operation} />;
}

/** The input box, its error and empty state, shared by data size and time. */
function NumberConverter({
    task,
    label,
    input,
    setInput,
    controls,
    rows,
    extra,
    operation,
    filename,
    sample,
    title,
    hint,
}: {
    task: TaskId;
    label: string;
    input: string;
    setInput: (v: string) => void;
    controls: React.ReactNode;
    rows: ValueRow[];
    extra?: ValueRow[];
    operation: Operation;
    filename: string;
    sample: () => void;
    title: string;
    hint: string;
}) {
    const valid = input.trim() !== '' && Number.isFinite(parseFloat(input));
    const { publish } = operation;
    useEffect(() => {
        publish(
            valid && rows.length
                ? rowsReport([...(extra ?? []), ...rows], `${label} ${input.trim()}`)
                : undefined,
        );
    }, [extra, input, label, publish, rows, valid]);
    return (
        <Card label={label}>
            <Bar
                className="gap-x-4 gap-y-2"
                actions={valid && <ResultActions operation={operation} filename={filename} />}
            >
                <TextBox
                    label="Value"
                    icon={CalculatorIcon}
                    value={input}
                    onChange={setInput}
                    placeholder="1"
                    mono
                    className="sm:max-w-48"
                    invalid={input.trim() && !valid ? 'Not a number' : undefined}
                />
                {controls}
            </Bar>
            <Motion
                motionKey={valid ? 'ok' : input.trim() ? 'error' : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {!input.trim() ? (
                    <Empty task={task} title={title} onSample={sample}>
                        {hint}
                    </Empty>
                ) : !valid ? (
                    <div className="p-4">
                        <ToolError message="Type a number, like 1, 2.5 or 1e6." />
                    </div>
                ) : (
                    <>
                        {extra && <ValueRows rows={extra} />}
                        <ValueRows
                            rows={rows}
                            className={
                                extra ? 'border-t border-slate-200 dark:border-white/10' : undefined
                            }
                        />
                    </>
                )}
            </Motion>
        </Card>
    );
}

/* ---------------------------------------------------------------------------------------------- */

const SYSTEMS = [
    { value: 'decimal', label: 'Decimal (KB, MB…)' },
    { value: 'binary', label: 'Binary (KiB, MiB…)' },
] as const;

function DataUnits({ operation }: { operation: Operation }) {
    const [input, setInput] = usePreference('units.data.value', '1');
    const [system, setSystem] = usePreference<UnitSystem>('units.data.system', 'decimal');
    const [unit, setUnit] = usePreference('units.data.unit', 'gb');
    const units = system === 'binary' ? BINARY_UNITS : DECIMAL_UNITS;
    // A unit from the other system (gb after switching to binary) becomes its equivalent (gib)
    const other = system === 'binary' ? DECIMAL_UNITS : BINARY_UNITS;
    const current =
        units.find((u) => u.id === unit) ??
        units[
            Math.max(
                0,
                other.findIndex((u) => u.id === unit),
            )
        ];
    const value = parseFloat(input);
    const rows = useMemo<ValueRow[]>(
        () =>
            Number.isFinite(value)
                ? convertToAllDataSizes(value, current.id, system).map((r) => ({
                      label: r.unit.shortLabel,
                      value: `${r.formatted} ${r.unit.shortLabel}`,
                      detail: r.unit.label,
                      current: r.unit.id === current.id,
                  }))
                : [],
        [current.id, system, value],
    );
    return (
        <NumberConverter
            task="unit-data"
            label="Data size converter"
            input={input}
            setInput={setInput}
            rows={rows}
            operation={operation}
            filename="data-sizes.txt"
            sample={() => setInput('1.5')}
            title="Every size will appear here"
            hint="Type a size in the bar above, pick its unit, and choose decimal (1 KB = 1,000 bytes) or binary (1 KiB = 1,024 bytes)."
            controls={
                <>
                    <BarSelect
                        label="Unit"
                        value={current.id}
                        onChange={setUnit}
                        options={units.map((u) => ({
                            value: u.id,
                            label: `${u.shortLabel} · ${u.label}`,
                        }))}
                    />
                    <BarSelect
                        label="System"
                        value={system}
                        onChange={(next) => {
                            setUnit(
                                (next === 'binary' ? BINARY_UNITS : DECIMAL_UNITS)[
                                    units.indexOf(current)
                                ].id,
                            );
                            setSystem(next);
                        }}
                        options={SYSTEMS}
                    />
                </>
            }
        />
    );
}

/* ---------------------------------------------------------------------------------------------- */

/** "1 d, 2 h, 3 min": the largest four parts. */
function readable(seconds: number): string {
    if (!seconds) return '0 s';
    if (Math.abs(seconds) < 1) return `${parseFloat((seconds * 1000).toPrecision(4))} ms`;
    const parts: string[] = [];
    let left = Math.abs(seconds);
    for (const [size, name] of [
        [31536000, 'yr'],
        [86400, 'd'],
        [3600, 'h'],
        [60, 'min'],
        [1, 's'],
    ] as const) {
        const n = Math.floor(left / size);
        if (n) parts.push(`${n} ${name}`);
        left -= n * size;
    }
    return (seconds < 0 ? '−' : '') + parts.slice(0, 4).join(', ');
}

function TimeUnits({ operation }: { operation: Operation }) {
    const [input, setInput] = usePreference('units.time.value', '1');
    const [unit, setUnit] = usePreference('units.time.unit', 'h');
    const value = parseFloat(input);
    const rows = useMemo<ValueRow[]>(
        () =>
            Number.isFinite(value)
                ? convertToAllTimeDurations(value, unit).map((r) => ({
                      label: r.unit.shortLabel,
                      value: `${r.formatted} ${r.unit.shortLabel}`,
                      detail: r.unit.label,
                      current: r.unit.id === unit,
                  }))
                : [],
        [unit, value],
    );
    const seconds = Number.isFinite(value)
        ? value * (TIME_UNITS.find((u) => u.id === unit)?.seconds ?? 1)
        : 0;
    const extra = useMemo<ValueRow[]>(
        () => [{ label: 'Readable', value: readable(seconds), plain: true }],
        [seconds],
    );
    return (
        <NumberConverter
            task="unit-time"
            label="Time unit converter"
            input={input}
            setInput={setInput}
            rows={rows}
            extra={extra}
            operation={operation}
            filename="durations.txt"
            sample={() => setInput('90')}
            title="Every unit of time will appear here"
            hint="Type a duration in the bar above and pick its unit. Months count as 30 days and years as 365."
            controls={
                <BarSelect
                    label="Unit"
                    value={unit}
                    onChange={setUnit}
                    options={TIME_UNITS.map((u) => ({
                        value: u.id,
                        label: `${u.shortLabel} · ${u.label}`,
                    }))}
                />
            }
        />
    );
}

/* ---------------------------------------------------------------------------------------------- */

/** Minutes a zone is ahead of UTC at a moment. */
function zoneOffset(at: number, zone: string): number {
    const parts = Object.fromEntries(
        new Intl.DateTimeFormat('en-US', {
            timeZone: zone,
            hourCycle: 'h23',
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
        })
            .formatToParts(new Date(at))
            .map((p) => [p.type, p.value]),
    );
    const wall = Date.UTC(
        +parts.year,
        +parts.month - 1,
        +parts.day,
        +parts.hour % 24,
        +parts.minute,
        +parts.second,
    );
    return Math.round((wall - at) / 60000);
}

/** A wall-clock time ("2025-03-30T09:00") in a zone, as the moment it is. */
function wallTimeIn(local: string, zone: string): Date | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local);
    if (!m) return null;
    const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    // Twice: the zone's offset can differ at the guess and at the answer (around clock changes)
    let at = guess - zoneOffset(guess, zone) * 60000;
    at = guess - zoneOffset(at, zone) * 60000;
    return new Date(at);
}

/** Now as a datetime-local value in a zone. */
const nowIn = (zone: string) => formatTimeISO(new Date(), zone).slice(0, 16);

function ZoneUnits({ operation }: { operation: Operation }) {
    // Browsers' zone list leaves out UTC, the default "In"
    const zones = useMemo(() => {
        const all = getAllTimezones();
        return all.some((z) => z.id === 'UTC')
            ? all
            : [{ id: 'UTC', label: 'UTC', offset: 'GMT' }, ...all];
    }, []);
    const [from, setFrom] = usePreference('units.tz.from', 'UTC');
    const [to, setTo] = usePreference('units.tz.to', 'America/New_York');
    const [local, setLocal] = usePreference('units.tz.local', '');
    // One Date per input (a new one each render would re-publish forever)
    const moment = useMemo(() => (local ? wallTimeIn(local, from) : null), [from, local]);

    const rows = useMemo<ValueRow[]>(() => {
        if (!moment) return [];
        const row = (zone: string, label: string, current = false): ValueRow => ({
            label,
            value: formatTimeInZone(moment, zone),
            detail: `${zone} · ${getTimezoneOffsetLabel(zone, moment)}`,
            current,
            plain: true,
        });
        return [row(from, 'From', true), row(to, 'To', true)];
    }, [from, moment, to]);
    const world = useMemo<ValueRow[]>(
        () =>
            moment
                ? POPULAR_TIMEZONES.filter((z) => z.id !== from && z.id !== to).map((z) => ({
                      label: z.label,
                      value: formatTimeInZone(moment, z.id),
                      detail: getTimezoneOffsetLabel(z.id, moment),
                      plain: true,
                  }))
                : [],
        [from, moment, to],
    );

    // The same moment as each place sees it, for the clock cards and tiles
    const view = useMemo(() => {
        if (!moment) return null;
        const at = (zone: string, label = cityOf(zone)) => ({
            zone,
            label,
            ...zoneAt(zone, moment),
            date: DATE(zone).format(moment),
            day: DAY(zone).format(moment),
            full: formatTimeInZone(moment, zone),
        });
        return {
            from: at(from),
            to: at(to),
            world: POPULAR_TIMEZONES.filter((z) => z.id !== from && z.id !== to).map((z) =>
                at(z.id, z.label),
            ),
        };
    }, [from, moment, to]);

    const { publish } = operation;
    useEffect(() => {
        publish(rows.length ? rowsReport([...rows, ...world], `${local} in ${from}`) : undefined);
    }, [from, local, publish, rows, world]);

    const zoneOptions = zones.map((z) => ({ value: z.id, label: `${z.label} · ${z.offset}` }));
    return (
        <Card label="Timezone converter">
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    <>
                        <Button
                            variant="primary"
                            size="sm"
                            className="px-3"
                            onClick={() => setLocal(nowIn(from))}
                        >
                            Now
                        </Button>
                        {rows.length > 0 && (
                            <>
                                <PaneDivider />
                                <ResultActions operation={operation} filename="timezones.txt" />
                            </>
                        )}
                    </>
                }
            >
                <TextBox
                    label="Date and time"
                    icon={Calendar03Icon}
                    type="datetime-local"
                    value={local}
                    onChange={setLocal}
                    placeholder=""
                    className="sm:max-w-64"
                />
                <BarSelect label="In" value={from} onChange={setFrom} options={zoneOptions} />
                <BarSelect label="To" value={to} onChange={setTo} options={zoneOptions} />
            </Bar>
            <Motion
                motionKey={moment ? 'ok' : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {!view ? (
                    <Empty
                        task="unit-timezone"
                        title="The time in each zone will appear here"
                        onSample={() => setLocal(nowIn(from))}
                    >
                        Pick a date and time in the bar above, the zone it is in, and the zone to
                        convert it to.
                    </Empty>
                ) : (
                    <>
                        <div className="grid items-stretch gap-3 p-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
                            <ClockCard role="From" place={view.from} />
                            <div className="flex items-center justify-center gap-2 md:flex-col">
                                <span className="grid size-9 place-items-center rounded-full border border-slate-200 text-slate-500 dark:border-white/10">
                                    <HugeiconsIcon
                                        icon={ArrowRight02Icon}
                                        size={16}
                                        className="rotate-90 md:rotate-0"
                                    />
                                </span>
                                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium whitespace-nowrap text-slate-700 tabular-nums dark:bg-white/10 dark:text-slate-200">
                                    {fromYou(view.to.minutes, view.from.minutes).replace(
                                        'same time as you',
                                        'same time',
                                    )}
                                </span>
                                <span className="text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">
                                    {dayShift(view.from.day, view.to.day)}
                                </span>
                            </div>
                            <ClockCard role="To" place={view.to} />
                        </div>
                        <GroupBand
                            title="Around the world"
                            count={String(view.world.length)}
                            note={`at ${view.from.time} in ${view.from.label}`}
                        />
                        <ul className="sec-cascade grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                            {view.world.map((p) => {
                                const tod = timeOfDay(p.hour);
                                const shift = dayShift(view.from.day, p.day);
                                return (
                                    <li
                                        key={p.zone}
                                        className="sec-tile flex items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 dark:border-white/10"
                                    >
                                        <HugeiconsIcon
                                            icon={tod.icon}
                                            size={18}
                                            className={cn('shrink-0', tod.tone)}
                                            aria-label={tod.name}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                                                {p.label}
                                            </p>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                                {p.offset}
                                                {shift !== 'same day' && (
                                                    <span className="ml-1.5 rounded bg-amber-50 px-1 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                                                        {shift}
                                                    </span>
                                                )}
                                            </p>
                                        </div>
                                        <span className="font-mono text-xl font-semibold text-slate-900 tabular-nums dark:text-white">
                                            {p.time}
                                        </span>
                                        <CopyChip text={p.full} what={`${p.label} time`} iconOnly />
                                    </li>
                                );
                            })}
                        </ul>
                    </>
                )}
            </Motion>
        </Card>
    );
}

// Per-zone formatters for the cards: "Tuesday, December 1, 2026", and 2026-12-01 to compare days
const DATE = (zone: string) =>
    new Intl.DateTimeFormat('en-US', {
        timeZone: zone,
        weekday: 'long',
        month: 'long',
        day: 'numeric',
        year: 'numeric',
    });
const DAY = (zone: string) => new Intl.DateTimeFormat('en-CA', { timeZone: zone });

/** "same day", "next day" or "previous day", from one place's date to another's. */
function dayShift(from: string, to: string) {
    return to === from ? 'same day' : to > from ? 'next day' : 'previous day';
}

type Place = ReturnType<typeof zoneAt> & {
    zone: string;
    label: string;
    date: string;
    full: string;
};

/** One side of the conversion: the place, its time large, the date and offset. */
function ClockCard({ role, place: p }: { role: 'From' | 'To'; place: Place }) {
    const tod = timeOfDay(p.hour);
    return (
        <div
            className={cn(
                'sec-tile rounded-xl border p-4',
                role === 'To'
                    ? 'border-brand-200 bg-brand-50/40 dark:border-brand-500/30 dark:bg-brand-500/[0.05]'
                    : 'border-slate-200 dark:border-white/10',
            )}
        >
            <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">
                        {role}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {p.label}
                    </p>
                    <p className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                        {p.zone}
                    </p>
                </div>
                <CopyChip text={p.full} what={`${role} time`} iconOnly />
            </div>
            <p className="mt-4 flex items-center gap-3">
                <span className="font-mono text-4xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
                    {p.time}
                </span>
                <HugeiconsIcon
                    icon={tod.icon}
                    size={22}
                    className={tod.tone}
                    aria-label={tod.name}
                />
            </p>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                {p.date}
                <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono dark:bg-white/10">
                    {p.offset}
                </span>
            </p>
        </div>
    );
}
