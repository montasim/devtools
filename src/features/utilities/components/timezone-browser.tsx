import {
    Add01Icon,
    ArrowDown01Icon,
    Location01Icon,
    Search01Icon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';

import countries from '@legacy/timezones/data/countries.json';
import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import {
    CLOCK_CITIES_KEY,
    type City,
    cityOf,
    DEFAULT_CITIES,
    fromYou,
    offsetLabel,
    timeOfDay,
    zoneAt,
} from '../zones';
import { TextBox } from './kit';

interface Country {
    code: string;
    name: string;
    timezones: string[];
}
/** Whether this browser knows a zone (the list has a few it doesn't, e.g. Asia/Hanoi). */
const known = (zone: string) => {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone });
        return true;
    } catch {
        return false;
    }
};
const COUNTRIES = (countries as Country[])
    .map((c) => ({ ...c, timezones: c.timezones.filter(known) }))
    .filter((c) => c.timezones.length);
const regionOf = (c: Country) => c.timezones[0].split('/')[0];

const REGION_TONE: Record<string, string> = {
    Africa: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
    America:
        'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-500/10 dark:text-brand-300 dark:ring-brand-500/30',
    Antarctica:
        'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-white/10 dark:text-slate-300 dark:ring-white/15',
    Arctic: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-white/10 dark:text-slate-300 dark:ring-white/15',
    Asia: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/30',
    Atlantic:
        'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-500/10 dark:text-teal-300 dark:ring-teal-500/30',
    Australia:
        'bg-orange-50 text-orange-700 ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/30',
    Europe: 'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30',
    Indian: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
    Pacific:
        'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
};
const REGIONS = [...new Set(COUNTRIES.map(regionOf))].sort();

const VIEWS = [
    { value: 'region', label: 'By region' },
    { value: 'offset', label: 'By UTC offset' },
] as const;
type View = (typeof VIEWS)[number]['value'];

type Zone = ReturnType<typeof zoneAt> & { zone: string };
/** One tile: a country, with all its zones (by region) or those at one offset (by offset). */
interface Tile {
    key: string;
    country: Country;
    zones: Zone[];
}
interface Group {
    key: string;
    title: string;
    note: string;
    tiles: Tile[];
}

/** The time now, to the minute: the tiles change once a minute, not every second. */
function useMinute() {
    const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60000));
    useEffect(() => {
        const id = window.setInterval(() => setMinute(Math.floor(Date.now() / 60000)), 5000);
        return () => window.clearInterval(id);
    }, []);
    return minute;
}

/**
 * Time zones by country: a tile per country with its time now, how far it is from you, and its
 * zones (copy one, or put it on your world clock). Grouped by region, or by UTC offset to see who
 * shares an hour.
 */
export default function TimezoneBrowser({ operation }: { operation: Operation }) {
    const [search, setSearch] = useState('');
    const query = useDeferredValue(search.trim().toLowerCase());
    const [region, setRegion] = useState('all');
    const [view, setView] = usePreference<View>('tz.browse.view', 'region');
    const [cities, setCities] = usePreference<City[]>(CLOCK_CITIES_KEY, DEFAULT_CITIES);
    const minute = useMinute();
    const yourZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);

    // Every country's zones as they are this minute
    const now = useMemo(() => {
        const at = new Date(minute * 60000);
        return {
            you: zoneAt(yourZone, at).minutes,
            zones: new Map(
                COUNTRIES.map((c) => [
                    c.code,
                    c.timezones.map((zone) => ({ zone, ...zoneAt(zone, at) })),
                ]),
            ),
        };
    }, [minute, yourZone]);

    // Search names, codes, zones and offsets ("+5:30", "utc-3")
    // An offset search ("+6", "utc-3") as it's written in the labels ("+6", "−3"), or ''
    const offsetQuery = useMemo(() => {
        const q = query.replace(/^(utc|gmt)\s*/, '').replace('-', '−');
        return /^[+−]\d/.test(q) ? q : '';
    }, [query]);
    const found = useMemo(
        () =>
            COUNTRIES.filter((c) => {
                if (!query) return true;
                const zones = now.zones.get(c.code)!;
                return (
                    c.name.toLowerCase().includes(query) ||
                    c.code.toLowerCase() === query ||
                    zones.some(
                        (z) =>
                            z.zone.toLowerCase().includes(query) ||
                            (offsetQuery && z.offset.slice(3).startsWith(offsetQuery)),
                    )
                );
            }),
        [now, offsetQuery, query],
    );
    const counts = useMemo(() => {
        const out: Record<string, number> = {};
        for (const c of found) out[regionOf(c)] = (out[regionOf(c)] ?? 0) + 1;
        return out;
    }, [found]);
    const shown = useMemo(
        () => (region === 'all' ? found : found.filter((c) => regionOf(c) === region)),
        [found, region],
    );

    const groups = useMemo<Group[]>(() => {
        const plural = (n: number) => `${n} ${n === 1 ? 'country' : 'countries'}`;
        if (view === 'region')
            return REGIONS.flatMap((r) => {
                const tiles = shown
                    .filter((c) => regionOf(c) === r)
                    .map((c) => ({ key: c.code, country: c, zones: now.zones.get(c.code)! }));
                return tiles.length
                    ? [{ key: r, title: r, note: plural(tiles.length), tiles }]
                    : [];
            });
        // By offset: a country spanning several offsets is in each, with the zones at that offset
        const byOffset = new Map<number, Tile[]>();
        for (const c of shown) {
            const at = new Map<number, Zone[]>();
            for (const z of now.zones.get(c.code)!)
                at.set(z.minutes, [...(at.get(z.minutes) ?? []), z]);
            for (const [m, zones] of at)
                byOffset.set(m, [
                    ...(byOffset.get(m) ?? []),
                    { key: `${c.code}@${m}`, country: c, zones },
                ]);
        }
        return (
            [...byOffset.entries()]
                // Searching "+6" shows UTC+6, not every other offset of the countries found
                .filter(([m]) => !offsetQuery || offsetLabel(m).slice(3).startsWith(offsetQuery))
                .sort(([a], [b]) => a - b)
                .map(([m, tiles]) => ({
                    key: String(m),
                    title: offsetLabel(m),
                    note: `${tiles[0].zones[0].weekday} ${tiles[0].zones[0].time} · ${fromYou(m, now.you)} · ${plural(tiles.length)}`,
                    tiles,
                }))
        );
    }, [now, offsetQuery, shown, view]);

    // Save / Share / Download: what is listed, with the times when saved
    const { publish } = operation;
    useEffect(() => {
        const tiles = groups.flatMap((g) => g.tiles.map((t) => ({ g, t })));
        publish(
            tiles.length
                ? {
                      cards: tiles.map(({ g, t }) => ({
                          label: `${t.country.name} (${t.country.code})`,
                          text: t.zones
                              .map((z) => `${z.zone} · ${z.time} · ${z.offset}`)
                              .join('\n'),
                          group: g.title,
                      })),
                      text: groups
                          .map(
                              (g) =>
                                  `${g.title}\n` +
                                  g.tiles
                                      .map(
                                          (t) =>
                                              `  ${t.country.name} (${t.country.code}): ` +
                                              t.zones
                                                  .map((z) => `${z.zone} ${z.time} ${z.offset}`)
                                                  .join(', '),
                                      )
                                      .join('\n'),
                          )
                          .join('\n\n'),
                  }
                : undefined,
        );
    }, [groups, publish]);

    const onClock = (zone: string) => cities.some((c) => c.zone === zone);
    const addToClock = (zone: string, country: Country) => {
        if (onClock(zone)) return;
        const label =
            country.timezones.length > 1 ? `${cityOf(zone)}, ${country.name}` : country.name;
        setCities([...cities, { label, zone }]);
        toast.success(`${label} is on your world clock`);
    };

    return (
        <Card label="Time zones by country">
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <span
                            className="mr-1 text-xs whitespace-nowrap text-slate-500 tabular-nums"
                            aria-live="polite"
                        >
                            {shown.length} {shown.length === 1 ? 'country' : 'countries'}
                        </span>
                        {shown.length > 0 && (
                            <ResultActions operation={operation} filename="timezones.txt" />
                        )}
                    </>
                }
            >
                <TextBox
                    label="Search countries and zones"
                    icon={Search01Icon}
                    value={search}
                    onChange={setSearch}
                    placeholder="Country, code, zone or offset, e.g. Japan, BR, Paris or +5:30"
                    type="search"
                    className="sm:max-w-md"
                />
                <BarSelect
                    label="Region"
                    value={region}
                    onChange={setRegion}
                    options={[
                        { value: 'all', label: `All · ${found.length}` },
                        ...REGIONS.map((r) => ({ value: r, label: `${r} · ${counts[r] ?? 0}` })),
                    ]}
                />
                <BarSelect label="Group" value={view} onChange={setView} options={VIEWS} />
            </Bar>
            <div
                key={`${query}|${region}|${view}`}
                className="ws-scroll sec-swap min-h-0 flex-1 overflow-y-auto"
            >
                {groups.length ? (
                    groups.map((g) => (
                        <section key={g.key} aria-label={g.title}>
                            <div className="sticky top-0 z-10 flex h-10 items-center gap-3 border-y border-slate-200 bg-slate-50/95 px-4 backdrop-blur first:border-t-0 dark:border-white/10 dark:bg-zinc-800/95">
                                <h3 className="text-xs font-semibold tracking-wide text-slate-700 uppercase dark:text-slate-200">
                                    {g.title}
                                </h3>
                                <span className="truncate text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                    {g.note}
                                </span>
                            </div>
                            <ul className="sec-cascade grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                                {g.tiles.map((t) => (
                                    <CountryTile
                                        key={t.key}
                                        tile={t}
                                        you={now.you}
                                        yourZone={yourZone}
                                        onClock={onClock}
                                        addToClock={addToClock}
                                    />
                                ))}
                            </ul>
                        </section>
                    ))
                ) : (
                    <NoMatches title="No countries match">
                        Try a country name, a city like Paris, or an offset like +5:30
                        {region !== 'all' ? ', or set Region back to All' : ''}.
                    </NoMatches>
                )}
            </div>
        </Card>
    );
}

/** Zones a tile lists before "Show all". */
const FOLD = 3;

function CountryTile({
    tile: { country, zones },
    you,
    yourZone,
    onClock,
    addToClock,
}: {
    tile: Tile;
    you: number;
    yourZone: string;
    onClock: (zone: string) => boolean;
    addToClock: (zone: string, country: Country) => void;
}) {
    const [all, setAll] = useState(false);
    const here = zones.some((z) => z.zone === yourZone);
    // Earliest and latest wall time: one time, or a span for countries across offsets
    const sorted = [...zones].sort((a, b) => a.minutes - b.minutes);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const span = first.minutes !== last.minutes;
    const tod = timeOfDay(first.hour);
    const list = all ? zones : zones.slice(0, FOLD);

    return (
        <li
            className={cn(
                'sec-tile flex flex-col rounded-xl border border-slate-200 dark:border-white/10',
                here &&
                    'border-brand-300 ring-1 ring-brand-200 dark:border-brand-500/40 dark:ring-brand-500/20',
            )}
        >
            <div className="flex items-start gap-3 p-4 pb-3">
                <span
                    className={cn(
                        'grid h-8 min-w-10 shrink-0 place-items-center rounded-md px-1.5 font-mono text-xs font-semibold ring-1 ring-inset',
                        REGION_TONE[regionOf(country)] ?? REGION_TONE.Antarctica,
                    )}
                >
                    {country.code}
                </span>
                <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                        <span className="truncate">{country.name}</span>
                        {here && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">
                                <HugeiconsIcon icon={Location01Icon} size={11} />
                                You’re here
                            </span>
                        )}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {zones.length < country.timezones.length
                            ? `${zones.length} of ${country.timezones.length} time zones`
                            : `${zones.length} time zone${zones.length === 1 ? '' : 's'}`}
                    </p>
                </div>
                <HugeiconsIcon
                    icon={tod.icon}
                    size={18}
                    className={cn('mt-1 shrink-0', tod.tone)}
                    aria-label={tod.name}
                />
            </div>
            <div className="px-4">
                <p className="font-mono text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
                    {span ? `${first.time} – ${last.time}` : first.time}
                </p>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                        {first.weekday === last.weekday
                            ? first.weekday
                            : `${first.weekday} – ${last.weekday}`}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono dark:bg-white/10">
                        {span ? `${first.offset} … ${last.offset.slice(3)}` : first.offset}
                    </span>
                    <span>
                        {span
                            ? `${fromYou(first.minutes, you)} to ${fromYou(last.minutes, you)}`
                            : fromYou(first.minutes, you)}
                    </span>
                </p>
            </div>
            <ul className="mt-3 flex-1 divide-y divide-slate-100 border-t border-slate-100 dark:divide-white/5 dark:border-white/5">
                {list.map((z) => {
                    const added = onClock(z.zone);
                    return (
                        <li key={z.zone} className="flex items-center gap-2 py-1.5 pr-2 pl-4">
                            <div className="min-w-0 flex-1">
                                <p className="truncate font-mono text-xs text-slate-700 dark:text-slate-200">
                                    {z.zone}
                                </p>
                                {zones.length > 1 && (
                                    <p className="text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                                        {z.time} · {z.offset}
                                    </p>
                                )}
                            </div>
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                disabled={added}
                                title={added ? 'On your world clock' : 'Add to world clock'}
                                aria-label={
                                    added
                                        ? `${z.zone} is on your world clock`
                                        : `Add ${z.zone} to your world clock`
                                }
                                onClick={() => addToClock(z.zone, country)}
                            >
                                <HugeiconsIcon icon={added ? Tick02Icon : Add01Icon} size={14} />
                            </Button>
                            <CopyChip text={z.zone} what={z.zone} iconOnly />
                        </li>
                    );
                })}
            </ul>
            {zones.length > FOLD && (
                <button
                    type="button"
                    aria-expanded={all}
                    onClick={() => setAll(!all)}
                    className="flex h-9 items-center justify-center gap-1.5 rounded-b-xl border-t border-slate-100 text-xs font-medium text-slate-600 hover:bg-slate-50 dark:border-white/5 dark:text-slate-300 dark:hover:bg-white/5"
                >
                    {all ? 'Show fewer' : `Show all ${zones.length} zones`}
                    <HugeiconsIcon
                        icon={ArrowDown01Icon}
                        size={14}
                        className={cn('transition-transform', all && 'rotate-180')}
                    />
                </button>
            )}
        </li>
    );
}
