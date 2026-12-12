import { Bookmark01Icon, DatabaseIcon, Link01Icon, ViewIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ReactNode } from 'react';

import { allHours, useModelStats } from '@/features/ai/model-stats';
import { TASKS, type TaskId, TOOLS } from '@/features/json/tasks/registry';
import { cn } from '@/lib/utils';

import { fmtBytes } from '../format';

const DAY = 86_400_000;
const BAR_DAYS = 14;
/** The heat map shows at least a year, more once the library is older. */
const MIN_WEEKS = 53;
const TOP = 5;
/** What browsers typically allow per site for local storage. */
const QUOTA = 5 * 1024 * 1024;

interface Item {
    createdAt: number;
    task: TaskId;
}

export const CARD =
    'rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-zinc-900';
export const TIP =
    'pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 rounded-md bg-slate-900 px-2 py-1 text-[11px] whitespace-nowrap text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 dark:bg-white dark:text-slate-900';
/** Heat map steps: one hue, light to dark; empty days are the neutral track. */
export const HEAT = [
    'bg-slate-100 dark:bg-white/[0.06]',
    'bg-brand-200 dark:bg-brand-900',
    'bg-brand-400 dark:bg-brand-700',
    'bg-brand-600 dark:bg-brand-500',
    'bg-brand-800 dark:bg-brand-300',
];
export const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const dayName = (ms: number) =>
    new Date(ms).toLocaleDateString(undefined, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
    });
export const startOfDay = (ms: number) => {
    const d = new Date(ms);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
};
/** Count per day (start of the local day → count), from moments (ms) and their amounts. */
export function byDay(entries: Iterable<readonly [number, number]>) {
    const out = new Map<number, number>();
    for (const [at, n] of entries) {
        const day = startOfDay(at);
        out.set(day, (out.get(day) ?? 0) + n);
    }
    return out;
}
/** The count on each day from `start`, for `days` days. */
export function perDay(counts: Map<number, number>, start: number, days: number) {
    return Array.from({ length: days }, (_, i) => {
        const at = startOfDay(start + i * DAY + DAY / 2); // safe across clock changes
        return { at, n: counts.get(at) ?? 0 };
    });
}
const fmt = (n: number) => n.toLocaleString();

export function Stat({
    icon,
    label,
    value,
    sub,
    children,
}: {
    icon: IconSvgElement;
    label: string;
    value: ReactNode;
    sub: ReactNode;
    children?: ReactNode;
}) {
    return (
        <div className={CARD}>
            <dt className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <HugeiconsIcon icon={icon} size={14} />
                {label}
            </dt>
            <dd className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
                {value}
            </dd>
            <dd className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{sub}</dd>
            {children}
        </div>
    );
}

/**
 * The Stats tab: four headline numbers, the last two weeks day by day, the tools used most, and
 * an all-time heat map. One series per chart (no legends needed); every mark names itself
 * on hover, and hidden tables read the same numbers out.
 */
export function LibraryStatsView({
    items,
    now,
    saved,
    savedWeek,
    live,
    soon,
    views,
    bytes,
}: {
    items: Item[];
    now: number;
    saved: number;
    savedWeek: number;
    live: number;
    soon: number;
    /** null while views load from the server. */
    views: number | null;
    bytes: number;
}) {
    const counts = byDay(items.map((x) => [x.createdAt, 1] as const));

    const byTool = new Map<string, number>();
    items.forEach((x) => {
        const tool = TASKS[x.task].tool;
        byTool.set(tool, (byTool.get(tool) ?? 0) + 1);
    });
    const tools = [...byTool].sort((a, b) => b[1] - a[1]).slice(0, TOP);
    const toolMax = tools[0]?.[1] ?? 1;
    const pct = Math.min(100, (bytes / QUOTA) * 100);

    return (
        <div className="lib-stats space-y-4 p-4">
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="At a glance">
                <Stat
                    icon={Bookmark01Icon}
                    label="Saved items"
                    value={saved}
                    sub={savedWeek ? `${savedWeek} this week` : 'None this week'}
                />
                <Stat
                    icon={Link01Icon}
                    label="Live links"
                    value={live}
                    sub={
                        soon ? (
                            <span className="text-amber-700 dark:text-amber-400">
                                {soon} expire{soon === 1 ? 's' : ''} within 24 h
                            </span>
                        ) : (
                            'None expiring soon'
                        )
                    }
                />
                <Stat
                    icon={ViewIcon}
                    label="Link views"
                    value={views ?? <span className="sk inline-block h-7 w-10 align-middle" />}
                    sub="Across all your links"
                />
                <Stat
                    icon={DatabaseIcon}
                    label="Storage used"
                    value={fmtBytes(bytes)}
                    sub={`${pct < 1 ? 'Under 1%' : `${Math.round(pct)}%`} of about 5 MB`}
                >
                    <div
                        className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
                        role="progressbar"
                        aria-label="Storage used"
                        aria-valuenow={Math.round(pct)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                    >
                        <span
                            className={cn(
                                'stat-bar block h-full rounded-full',
                                pct > 80 ? 'bg-amber-500' : 'bg-brand-500',
                            )}
                            style={{ width: `${Math.max(pct, 1.5)}%` }}
                        />
                    </div>
                </Stat>
            </dl>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
                <DayBars counts={counts} now={now} unit="item" />

                <figure className={CARD}>
                    <figcaption className="text-sm font-medium text-slate-900 dark:text-white">
                        Most used tools
                    </figcaption>
                    {tools.length ? (
                        <ul className="mt-3 space-y-2.5">
                            {tools.map(([tool, n]) => {
                                const def = TOOLS[tool as keyof typeof TOOLS];
                                return (
                                    <li key={tool} className="text-xs">
                                        <span className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                                            <HugeiconsIcon
                                                icon={def.icon}
                                                size={13}
                                                className="shrink-0 text-slate-400"
                                            />
                                            <span className="min-w-0 flex-1 truncate">
                                                {def.name}
                                            </span>
                                            <span className="text-slate-500 tabular-nums dark:text-slate-400">
                                                {n}
                                            </span>
                                        </span>
                                        <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                                            <span
                                                className="stat-bar block h-full rounded-full bg-brand-500 dark:bg-brand-400"
                                                style={{ width: `${(n / toolMax) * 100}%` }}
                                            />
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                            Use a tool and it shows up here.
                        </p>
                    )}
                </figure>
            </div>

            <DayHeatMap counts={counts} now={now} unit="item" title="All-time activity" />
            <TokenHeatMap now={now} />
        </div>
    );
}

/** One bar a day for the last two weeks; every bar names itself on hover, a hidden table reads out. */
export function DayBars({
    counts,
    now,
    unit,
    title = `Last ${BAR_DAYS} days`,
}: {
    counts: Map<number, number>;
    now: number;
    /** What is counted, singular ("item", "token"). */
    unit: string;
    title?: string;
}) {
    const today = startOfDay(now);
    const bars = perDay(counts, today - (BAR_DAYS - 1) * DAY, BAR_DAYS);
    const barTotal = bars.reduce((s, d) => s + d.n, 0);
    const barMax = Math.max(1, ...bars.map((d) => d.n));
    const busiest = bars.reduce((a, b) => (b.n > a.n ? b : a), bars[0]);
    const say = (n: number) => `${fmt(n)} ${unit}${n === 1 ? '' : 's'}`;
    return (
        <figure className={CARD}>
            <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-sm font-medium text-slate-900 dark:text-white">{title}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                    {barTotal ? `${say(barTotal)} · busiest ${dayName(busiest.at)}` : 'Nothing yet'}
                </span>
            </figcaption>
            <div
                aria-hidden
                className="mt-4 flex h-28 items-end gap-[3px] border-b border-slate-200 dark:border-white/10"
            >
                {bars.map((d) => (
                    // The whole column is the hover target, not just the bar
                    <div key={d.at} className="group relative flex h-full flex-1 items-end">
                        <div
                            className={
                                d.n
                                    ? 'lib-col w-full rounded-t-[4px] bg-brand-500 transition-colors group-hover:bg-brand-600 dark:bg-brand-400 dark:group-hover:bg-brand-300'
                                    : 'w-full rounded-t-[2px] bg-slate-200 group-hover:bg-slate-300 dark:bg-white/10 dark:group-hover:bg-white/20'
                            }
                            style={{ height: d.n ? `${(d.n / barMax) * 100}%` : '3px' }}
                        />
                        <span className={TIP}>
                            {dayName(d.at)} · {say(d.n)}
                        </span>
                    </div>
                ))}
            </div>
            <div
                aria-hidden
                className="mt-1.5 flex justify-between text-[11px] text-slate-400 dark:text-slate-500"
            >
                <span>{dayName(bars[0].at)}</span>
                <span>Today</span>
            </div>
            <div className="sr-only">
                <table>
                    <caption>
                        {unit}s per day, last {BAR_DAYS} days
                    </caption>
                    <tbody>
                        {bars.map((d) => (
                            <tr key={d.at}>
                                <th scope="row">{dayName(d.at)}</th>
                                <td>{d.n}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </figure>
    );
}

/**
 * Every day as a square, whole weeks (Sunday first) from the first count, at least a year, ending
 * with this week; days after today stay blank. One hue, light to dark.
 */
export function DayHeatMap({
    counts,
    now,
    unit,
    title,
    total,
}: {
    counts: Map<number, number>;
    now: number;
    unit: string;
    title: string;
    /** Shown before the caption's dates ("12,400 tokens"). */
    total?: ReactNode;
}) {
    const today = startOfDay(now);
    const days = [...counts.keys()].filter((d) => counts.get(d));
    const first = days.length ? Math.min(...days) : null;
    const thisWeek = today - new Date(today).getDay() * DAY;
    const weeks = Math.max(
        MIN_WEEKS,
        first == null ? 0 : Math.round((thisWeek - startOfDay(first)) / (7 * DAY)) + 1,
    );
    const heat = perDay(counts, thisWeek - (weeks - 1) * 7 * DAY, weeks * 7);
    const heatMax = Math.max(1, ...heat.map((d) => d.n));
    const level = (n: number) => (n ? Math.min(4, Math.ceil((n / heatMax) * 4)) : 0);
    const activeDays = heat.filter((d) => d.n).length;
    const say = (n: number) => `${fmt(n)} ${unit}${n === 1 ? '' : 's'}`;
    return (
        <figure className={CARD}>
            <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <span className="text-sm font-medium text-slate-900 dark:text-white">{title}</span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                    {total}
                    {total != null && first != null && ' · '}
                    {first != null
                        ? `since ${new Date(first).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} · active on ${plural(activeDays, 'day')}`
                        : 'Nothing yet'}
                </span>
            </figcaption>
            {/* Scrolls sideways only when the squares would get too small (phones) */}
            <div
                // Opens on the latest weeks when it has to scroll
                ref={(el) => {
                    if (el) el.scrollLeft = el.scrollWidth;
                }}
                className="no-scrollbar -mt-3 overflow-x-auto pt-9 pb-1"
            >
                <div
                    aria-hidden
                    className="grid min-w-max gap-[3px]"
                    style={{
                        gridTemplateColumns: `1.75rem repeat(${weeks}, minmax(10px, 1fr))`,
                    }}
                >
                    {/* Month names above the week they start in */}
                    <span />
                    {Array.from({ length: weeks }, (_, w) => {
                        const month = heat
                            .slice(w * 7, w * 7 + 7)
                            .find((d) => new Date(d.at).getDate() === 1);
                        return (
                            <span
                                key={w}
                                className="h-4 overflow-visible text-[10px] leading-4 whitespace-nowrap text-slate-400 dark:text-slate-500"
                            >
                                {month &&
                                    new Date(month.at).toLocaleDateString(undefined, {
                                        month: 'short',
                                    })}
                            </span>
                        );
                    })}
                    {Array.from({ length: 7 }, (_, row) => [
                        <span
                            key={`l${row}`}
                            className="self-center text-[10px] leading-none text-slate-400 dark:text-slate-500"
                        >
                            {row % 2 ? ['', 'Mon', '', 'Wed', '', 'Fri', ''][row] : ''}
                        </span>,
                        ...Array.from({ length: weeks }, (_, w) => {
                            const d = heat[w * 7 + row];
                            return d.at > today ? (
                                <span key={d.at} />
                            ) : (
                                <span key={d.at} className="group relative">
                                    <span
                                        className={cn(
                                            'block aspect-square w-full rounded-[3px] ring-slate-400 group-hover:ring-1 dark:ring-white/40',
                                            HEAT[level(d.n)],
                                        )}
                                    />
                                    <span className={TIP}>
                                        {dayName(d.at)} · {say(d.n)}
                                    </span>
                                </span>
                            );
                        }),
                    ])}
                </div>
            </div>
            <HeatLegend />
            <div className="sr-only">
                <table>
                    <caption>{unit}s per day, all time</caption>
                    <tbody>
                        {heat
                            .filter((d) => d.n)
                            .map((d) => (
                                <tr key={d.at}>
                                    <th scope="row">{dayName(d.at)}</th>
                                    <td>{d.n}</td>
                                </tr>
                            ))}
                    </tbody>
                </table>
            </div>
        </figure>
    );
}

/** Less … More, under a heat map. */
export function HeatLegend() {
    return (
        <div
            aria-hidden
            className="mt-2 flex items-center justify-end gap-1 text-[11px] text-slate-400 dark:text-slate-500"
        >
            Less
            {HEAT.map((c) => (
                <span key={c} className={cn('size-3 rounded-[3px]', c)} />
            ))}
            More
        </div>
    );
}

/** Tokens every on-device AI model read or wrote, day by day. */
function TokenHeatMap({ now }: { now: number }) {
    const models = useModelStats((s) => s.models);
    const hours = Object.entries(allHours(models)).map(([h, b]) => [+h, b.tokens] as const);
    const total = hours.reduce((t, [, n]) => t + n, 0);
    return (
        <DayHeatMap
            counts={byDay(hours)}
            now={now}
            unit="token"
            title="AI model tokens"
            total={
                <b className="font-semibold text-slate-900 dark:text-white">
                    {fmt(total)} token{total === 1 ? '' : 's'}
                </b>
            }
        />
    );
}
