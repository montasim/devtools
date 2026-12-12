import {
    ArrowLeft01Icon,
    Clock01Icon,
    CpuIcon,
    PlayIcon,
    TextIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';

import { Segmented } from '@/components/ui/segmented';

import { type StatsModel, TOKEN_MODELS, totals, useModelStats } from '@/features/ai/model-stats';
import { MODELS } from '@/features/ai/models';
import { SEARCH_MODEL } from '@/features/ai/semantic-search';
import { EmptyArt, PageHero } from '@/features/api/components/page-art';
import { ago } from '@/features/library/format';
import {
    byDay,
    CARD,
    DayBars,
    DayHeatMap,
    HEAT,
    HeatLegend,
    perDay,
    Stat,
    TIP,
} from '@/features/library/components/library-stats-view';
import { cn } from '@/lib/utils';

import { MODEL_ICONS } from './settings-page';
import { Spark } from '@/components/ui/spark';

/** The validated categorical order (dataviz palette), light and dark; "Other" is neutral. */
const SLICES = [
    'stroke-[#257de0] bg-[#257de0] dark:stroke-[#338ced] dark:bg-[#338ced]',
    'stroke-[#f47230] bg-[#f47230] dark:stroke-[#e76624] dark:bg-[#e76624]',
    'stroke-[#00b894] bg-[#00b894] dark:stroke-[#00a888] dark:bg-[#00a888]',
    'stroke-[#f2a600] bg-[#f2a600] dark:stroke-[#d28e05] dark:bg-[#d28e05]',
    'stroke-[#ee7fac] bg-[#ee7fac] dark:stroke-[#e24d8b] dark:bg-[#e24d8b]',
];
const OTHER = 'stroke-slate-400 bg-slate-400 dark:stroke-slate-500 dark:bg-slate-500';
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_MS = 86_400_000;

type Hour = readonly [number, { runs: number; tokens: number; ms: number }];
const sumOf = (list: readonly Hour[]) =>
    list.reduce(
        (t, [, b]) => ({ runs: t.runs + b.runs, tokens: t.tokens + b.tokens, ms: t.ms + b.ms }),
        { runs: 0, tokens: 0, ms: 0 },
    );

/** The hour of the week with the most runs, as "Tue 14:00". */
function busiestHour(list: readonly Hour[]) {
    const slots = new Map<number, number>();
    for (const [h, b] of list) {
        const d = new Date(h);
        const slot = d.getDay() * 24 + d.getHours();
        slots.set(slot, (slots.get(slot) ?? 0) + b.runs);
    }
    const [slot] = [...slots].sort((a, b) => b[1] - a[1])[0] ?? [];
    return slot == null
        ? ''
        : `${DAYS[Math.floor(slot / 24)]} ${String(slot % 24).padStart(2, '0')}:00`;
}

export const statsModelName = (id: StatsModel) =>
    id === 'search' ? 'Search by meaning' : MODELS[id].name;
const credit = (id: StatsModel) =>
    id === 'search' ? SEARCH_MODEL.split('/').pop()! : MODELS[id].credit;
const seconds = (ms: number) =>
    ms < 1000
        ? `${Math.round(ms)} ms`
        : ms < 60_000
          ? `${(ms / 1000).toFixed(1)} s`
          : `${(ms / 60_000).toFixed(1)} min`;

function Hero({ model, details }: { model: StatsModel; details?: ReactNode }) {
    return (
        <PageHero
            eyebrow={
                <Link
                    to="/settings"
                    className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline dark:text-brand-300"
                >
                    <HugeiconsIcon icon={ArrowLeft01Icon} size={14} />
                    On-device AI models
                </Link>
            }
            title={statsModelName(model)}
            details={details}
            lede={`${credit(model)} · how often it runs, for how long and where. Tokens are the pieces of text a text model reads or writes. Counted on this device only; what you typed is never kept.`}
            art={<EmptyArt icon={MODEL_ICONS[model]} />}
        />
    );
}

/** /settings/models/<model>: what one on-device model did on this device, counts only. */
export function ModelStatsPage({ model }: { model: StatsModel }) {
    const stats = useModelStats((s) => s.models[model]);
    const [now] = useState(() => Date.now());
    const tokens = TOKEN_MODELS.includes(model);
    const [period, setPeriod] = useState<'7' | '30' | 'all'>('30');
    const allHours = Object.entries(stats?.hours ?? {}).map(([h, b]) => [+h, b] as const);
    // The period's hours, and the same length before it for the change
    const span = period === 'all' ? Infinity : +period * DAY_MS;
    const hours = allHours.filter(([h]) => now - h < span);
    const before = allHours.filter(([h]) => now - h >= span && now - h < 2 * span);
    const t = sumOf(hours);
    const p = sumOf(before);
    const change = (a: number, b: number) =>
        period === 'all' || !b
            ? ''
            : ` · ${a >= b ? '+' : ''}${Math.round(((a - b) / b) * 100)}% on the ${period === '7' ? 'week' : '30 days'} before`;
    const busiest = busiestHour(hours);
    const measure = (b: { runs: number; tokens: number }) => (tokens ? b.tokens : b.runs);
    const unit = tokens ? 'token' : 'run';
    const daily = byDay(hours.map(([h, b]) => [h, measure(b)] as const));
    const all = totals(stats);
    const dailyAll = byDay(allHours.map(([h, b]) => [h, measure(b)] as const));
    // One value a day over the period (All time: up to the last 90 days), for the trend lines
    const days = period === 'all' ? 90 : +period;
    const trend = (pick: (b: { runs: number; tokens: number; ms: number }) => number) =>
        perDay(
            byDay(hours.map(([h, b]) => [h, pick(b)] as const)),
            now - (days - 1) * DAY_MS,
            days,
        ).map((d) => d.n);

    return (
        <main id="main" className="page-scroll min-h-0 flex-1 overflow-x-clip overflow-y-auto">
            <div data-enter-group className="space-y-3">
                <Hero
                    model={model}
                    details={
                        <Segmented
                            ariaLabel="Period"
                            value={period}
                            onChange={setPeriod}
                            items={[
                                { value: '7', label: '7 days' },
                                { value: '30', label: '30 days' },
                                { value: 'all', label: 'All time' },
                            ]}
                            className="sm:ml-auto"
                        />
                    }
                />
                <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="At a glance">
                    <Stat
                        icon={PlayIcon}
                        label="Runs"
                        value={t.runs.toLocaleString()}
                        sub={
                            stats
                                ? `Last used ${ago(stats.last)}${change(t.runs, p.runs)}`
                                : 'Not used yet'
                        }
                    >
                        <Spark values={trend((b) => b.runs)} label="Runs a day" />
                    </Stat>
                    <Stat
                        icon={TextIcon}
                        label="Tokens"
                        value={tokens ? t.tokens.toLocaleString() : '—'}
                        sub={
                            !tokens
                                ? 'Not a text model'
                                : model === 'search'
                                  ? 'Read from what you searched'
                                  : 'Written as text'
                        }
                    >
                        {tokens && <Spark values={trend((b) => b.tokens)} label="Tokens a day" />}
                    </Stat>
                    <Stat
                        icon={CpuIcon}
                        label="Time working"
                        value={seconds(t.ms)}
                        sub={busiest ? `Busiest: ${busiest}` : 'On this device’s processor'}
                    >
                        <Spark values={trend((b) => b.ms)} label="Time working a day" />
                    </Stat>
                    <Stat
                        icon={Clock01Icon}
                        label="Average run"
                        value={t.runs ? seconds(t.ms / t.runs) : '—'}
                        sub={
                            tokens && t.runs
                                ? `${Math.round(t.tokens / t.runs).toLocaleString()} tokens a run`
                                : stats
                                  ? `Since ${new Date(stats.first).toLocaleDateString()}`
                                  : 'Nothing yet'
                        }
                    >
                        {stats?.fastest !== undefined && stats.slowest !== undefined && (
                            <p className="mt-2 text-xs text-subtle">
                                Fastest {seconds(stats.fastest)} · slowest {seconds(stats.slowest)}
                            </p>
                        )}
                    </Stat>
                </dl>
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                    <DayBars counts={daily} now={now} unit={unit} />
                    <WherePie
                        where={Object.entries(stats?.where ?? {}).map(
                            ([name, b]) => [name, measure(b)] as const,
                        )}
                        unit={unit}
                    />
                </div>
                <HourHeatMap hours={hours.map(([h, b]) => [h, measure(b)] as const)} unit={unit} />
                <DayHeatMap
                    counts={dailyAll}
                    now={now}
                    unit={unit}
                    title="All-time use"
                    total={
                        <b className="font-semibold text-slate-900 dark:text-white">
                            {(tokens ? all.tokens : all.runs).toLocaleString()} {unit}
                            {(tokens ? all.tokens : all.runs) === 1 ? '' : 's'}
                        </b>
                    }
                />
            </div>
        </main>
    );
}

/** Share of use per page, as a donut: the five largest, the rest as Other. */
function WherePie({ where, unit }: { where: (readonly [string, number])[]; unit: string }) {
    const sorted = where.filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    const top = sorted.slice(0, SLICES.length);
    const rest = sorted.slice(SLICES.length).reduce((t, [, n]) => t + n, 0);
    const slices = [
        ...top.map(([name, n], i) => ({ name, n, tone: SLICES[i] })),
        ...(rest ? [{ name: 'Other', n: rest, tone: OTHER }] : []),
    ];
    const total = slices.reduce((t, s) => t + s.n, 0);
    const R = 15.915; // circumference 100: dash lengths are percentages
    let offset = 25; // start at twelve o'clock
    return (
        <figure className={CARD}>
            <figcaption className="text-sm font-medium text-slate-900 dark:text-white">
                Where it’s used
            </figcaption>
            {total ? (
                <div className="mt-3 flex flex-wrap items-center gap-5">
                    <svg viewBox="0 0 42 42" className="size-32 shrink-0 -rotate-0" aria-hidden>
                        <circle
                            cx="21"
                            cy="21"
                            r={R}
                            fill="none"
                            strokeWidth="7"
                            className="stroke-slate-100 dark:stroke-white/10"
                        />
                        {slices.map((s) => {
                            const pct = (s.n / total) * 100;
                            // A 1-unit gap between slices, unless it is the only one
                            const dash = slices.length > 1 ? Math.max(pct - 1, 0.5) : pct;
                            const el = (
                                <circle
                                    key={s.name}
                                    cx="21"
                                    cy="21"
                                    r={R}
                                    fill="none"
                                    strokeWidth="7"
                                    strokeDasharray={`${dash} ${100 - dash}`}
                                    strokeDashoffset={offset}
                                    className={cn(s.tone, 'transition-opacity hover:opacity-80')}
                                >
                                    <title>
                                        {s.name} · {s.n.toLocaleString()} {unit}
                                        {s.n === 1 ? '' : 's'} · {Math.round(pct)}%
                                    </title>
                                </circle>
                            );
                            offset -= pct;
                            return el;
                        })}
                    </svg>
                    <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
                        {slices.map((s) => (
                            <li key={s.name} className="flex items-center gap-2">
                                <span className={cn('size-2.5 shrink-0 rounded-sm', s.tone)} />
                                <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200">
                                    {s.name}
                                </span>
                                <span className="text-slate-500 tabular-nums dark:text-slate-400">
                                    {Math.round((s.n / total) * 100)}%
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : (
                <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    Use it and the pages it works on show up here.
                </p>
            )}
            <div className="sr-only">
                <table>
                    <caption>{unit}s per page</caption>
                    <tbody>
                        {slices.map((s) => (
                            <tr key={s.name}>
                                <th scope="row">{s.name}</th>
                                <td>{s.n}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </figure>
    );
}

/** Which hours of the week it works: day of the week by hour of the day. */
function HourHeatMap({ hours, unit }: { hours: (readonly [number, number])[]; unit: string }) {
    const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
    for (const [h, n] of hours) {
        const d = new Date(h);
        grid[d.getDay()][d.getHours()] += n;
    }
    const max = Math.max(1, ...grid.flat());
    const level = (n: number) => (n ? Math.min(4, Math.ceil((n / max) * 4)) : 0);
    const busiest = grid
        .flatMap((row, day) => row.map((n, hour) => ({ n, day, hour })))
        .reduce((a, b) => (b.n > a.n ? b : a));
    const hourName = (h: number) =>
        new Date(2000, 0, 1, h).toLocaleTimeString(undefined, { hour: 'numeric' });
    return (
        <figure className={CARD}>
            <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-sm font-medium text-slate-900 dark:text-white">
                    When it works
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                    {busiest.n
                        ? `Busiest ${DAYS[busiest.day]}s around ${hourName(busiest.hour)}`
                        : 'Nothing yet'}
                </span>
            </figcaption>
            <div className="no-scrollbar -mt-3 overflow-x-auto pt-9 pb-1">
                <div
                    aria-hidden
                    className="grid min-w-max gap-[3px]"
                    style={{ gridTemplateColumns: '1.75rem repeat(24, minmax(14px, 1fr))' }}
                >
                    <span />
                    {Array.from({ length: 24 }, (_, h) => (
                        <span
                            key={h}
                            className="h-4 text-[10px] leading-4 whitespace-nowrap text-slate-400 dark:text-slate-500"
                        >
                            {h % 6 === 0 ? hourName(h) : ''}
                        </span>
                    ))}
                    {grid.map((row, day) => [
                        <span
                            key={`d${day}`}
                            className="self-center text-[10px] leading-none text-slate-400 dark:text-slate-500"
                        >
                            {DAYS[day]}
                        </span>,
                        ...row.map((n, hour) => (
                            <span key={`${day}-${hour}`} className="group relative">
                                <span
                                    className={cn(
                                        'block aspect-square w-full rounded-[3px] ring-slate-400 group-hover:ring-1 dark:ring-white/40',
                                        HEAT[level(n)],
                                    )}
                                />
                                <span className={TIP}>
                                    {DAYS[day]} {hourName(hour)} · {n.toLocaleString()} {unit}
                                    {n === 1 ? '' : 's'}
                                </span>
                            </span>
                        )),
                    ])}
                </div>
            </div>
            <HeatLegend />
            <div className="sr-only">
                <table>
                    <caption>{unit}s by day of the week and hour</caption>
                    <tbody>
                        {grid.flatMap((row, day) =>
                            row.flatMap((n, hour) =>
                                n ? (
                                    <tr key={`${day}-${hour}`}>
                                        <th scope="row">
                                            {DAYS[day]} {hourName(hour)}
                                        </th>
                                        <td>{n}</td>
                                    </tr>
                                ) : (
                                    []
                                ),
                            ),
                        )}
                    </tbody>
                </table>
            </div>
        </figure>
    );
}

/** The page while its code loads: the real header, then boxes at the page's sizes. */
export function ModelStatsSkeleton({ model }: { model: StatsModel }) {
    const [now] = useState(() => Date.now());
    const box = cn(CARD, 'grid content-start gap-3');
    return (
        <main id="main" className="page-scroll min-h-0 flex-1 overflow-x-clip overflow-y-auto">
            <div className="space-y-3">
                <Hero model={model} />
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    {[0, 1, 2, 3].map((i) => (
                        <div key={i} className={cn(box, 'h-[108px]')}>
                            <span className="sk h-3 w-20 rounded-full" />
                            <span className="sk h-7 w-16 rounded-md" />
                            <span className="sk h-3 w-28 max-w-full rounded-full" />
                        </div>
                    ))}
                </div>
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                    <div className={cn(box, 'h-[205px]')}>
                        <span className="sk h-3.5 w-24 rounded-full" />
                        <span className="sk h-28 w-full rounded-lg" />
                    </div>
                    <div className={cn(box, 'h-[194px] lg:h-[205px]')}>
                        <span className="sk h-3.5 w-28 rounded-full" />
                        <span className="sk size-32 rounded-full" />
                    </div>
                </div>
                {/* The heat maps size their cells to the width: the empty grids hold their place */}
                <HourHeatMap hours={[]} unit="run" />
                <DayHeatMap counts={new Map()} now={now} unit="run" title="All-time use" />
            </div>
        </main>
    );
}
