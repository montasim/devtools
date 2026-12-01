import { Cancel01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo, useState } from 'react';

import countries from '@legacy/timezones/data/countries.json';
import { POPULAR_TIMEZONES } from '@legacy/unit/utils/unit-operations';
import { NoMatches } from '@/features/json/components/result/states';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import { CLOCK_CITIES_KEY, type City, DEFAULT_CITIES, timeOfDay } from '../zones';
import { TextBox } from './kit';

/** Everything you can add: popular cities, then every country's zones ("Paris, France"). */
const PLACES: City[] = (() => {
    const out = new Map<string, City>();
    for (const z of POPULAR_TIMEZONES)
        out.set(`${z.label}|${z.id}`, { label: z.label, zone: z.id });
    for (const c of countries as { name: string; timezones: string[] }[])
        for (const zone of c.timezones) {
            const city = zone.split('/').pop()!.replace(/_/g, ' ');
            out.set(`${city}|${zone}`, { label: `${city}, ${c.name}`, zone });
        }
    return [...out.values()];
})();

const parts = (date: Date, zone: string) => {
    const f = new Intl.DateTimeFormat('en-US', {
        timeZone: zone,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        timeZoneName: 'shortOffset',
        hourCycle: 'h23',
    }).formatToParts(date);
    const get = (t: string) => f.find((p) => p.type === t)?.value ?? '';
    return {
        hour: Number(get('hour')),
        time: `${get('hour')}:${get('minute')}:${get('second')}`,
        date: `${get('weekday')}, ${get('month')} ${get('day')}`,
        offset: get('timeZoneName'),
    };
};
/** World clock: add places in the bar; their time now, ticking, below. Your list stays on this device. */
export default function WorldClock({ operation }: { operation: Operation }) {
    const [cities, setCities] = usePreference<City[]>(CLOCK_CITIES_KEY, DEFAULT_CITIES);
    const [query, setQuery] = useState('');
    const [now, setNow] = useState(() => new Date());
    useEffect(() => {
        const id = window.setInterval(() => setNow(new Date()), 1000);
        return () => window.clearInterval(id);
    }, []);

    const q = query.trim().toLowerCase();
    const matches = q
        ? PLACES.filter(
              (p) => p.label.toLowerCase().includes(q) || p.zone.toLowerCase().includes(q),
          ).slice(0, 12)
        : [];
    const has = (c: City) => cities.some((x) => x.zone === c.zone && x.label === c.label);
    const add = (c: City) => {
        if (!has(c)) setCities([...cities, c]);
        setQuery('');
    };

    // Save / Share: each place and its time when saved
    const minute = Math.floor(+now / 60000);
    const report = useMemo(() => {
        const at = new Date(minute * 60000);
        const rows = cities.map((c) => {
            const p = parts(at, c.zone);
            return {
                label: c.label,
                text: `${p.time.slice(0, 5)} · ${p.date} · ${p.offset}`,
                detail: c.zone,
            };
        });
        return rows.length
            ? {
                  cards: rows,
                  text: rows.map((r) => `${r.label}: ${r.text} (${r.detail})`).join('\n'),
              }
            : undefined;
    }, [cities, minute]);
    const { publish } = operation;
    useEffect(() => publish(report), [publish, report]);

    return (
        <Card label="World clock">
            <Bar
                actions={
                    <>
                        <span className="mr-1 text-xs whitespace-nowrap text-slate-500 tabular-nums">
                            {cities.length} {cities.length === 1 ? 'place' : 'places'}
                        </span>
                        {cities.length > 0 && (
                            <ResultActions operation={operation} filename="world-clock.txt" />
                        )}
                    </>
                }
            >
                <div className="relative w-full sm:max-w-md">
                    <TextBox
                        label="Add a city"
                        icon={Search01Icon}
                        value={query}
                        onChange={setQuery}
                        placeholder="Add a city or zone, e.g. Paris, Kolkata or America/Denver"
                        type="search"
                        onEnter={() => matches[0] && add(matches[0])}
                        className="sm:max-w-none"
                    />
                    {q && (
                        <ul
                            role="listbox"
                            aria-label="Places"
                            className="ws-drop-in absolute inset-x-0 top-full z-20 mt-1 max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-white/10 dark:bg-zinc-900"
                        >
                            {matches.length ? (
                                matches.map((m) => (
                                    <li key={`${m.label}|${m.zone}`}>
                                        <button
                                            type="button"
                                            role="option"
                                            aria-selected={false}
                                            disabled={has(m)}
                                            onClick={() => add(m)}
                                            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 disabled:opacity-50 dark:hover:bg-white/5"
                                        >
                                            <span className="min-w-0 flex-1 truncate">
                                                {m.label}
                                            </span>
                                            <span className="shrink-0 font-mono text-xs text-slate-500">
                                                {has(m) ? 'Added' : m.zone}
                                            </span>
                                        </button>
                                    </li>
                                ))
                            ) : (
                                <li className="px-3 py-6">
                                    <NoMatches title="No places match">
                                        Try a city or a country name.
                                    </NoMatches>
                                </li>
                            )}
                        </ul>
                    )}
                </div>
            </Bar>
            <Motion
                motionKey={cities.length ? 'clocks' : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {cities.length ? (
                    <ul className="sec-cascade grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                        {cities.map((c) => {
                            const p = parts(now, c.zone);
                            const tod = timeOfDay(p.hour);
                            return (
                                <li
                                    key={`${c.label}|${c.zone}`}
                                    className="sec-tile group relative rounded-xl border border-slate-200 p-4 dark:border-white/10"
                                >
                                    <div className="flex items-start gap-3">
                                        <HugeiconsIcon
                                            icon={tod.icon}
                                            size={20}
                                            className={cn('mt-0.5 shrink-0', tod.tone)}
                                            aria-label={tod.name}
                                        />
                                        <div className="min-w-0 flex-1">
                                            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                                {c.label}
                                            </p>
                                            <p className="truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                                                {c.zone}
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            aria-label={`Remove ${c.label}`}
                                            onClick={() => setCities(cities.filter((x) => x !== c))}
                                            className="grid size-7 shrink-0 place-items-center rounded-md text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-slate-100 hover:text-slate-700 focus-visible:opacity-100 dark:hover:bg-white/10"
                                        >
                                            <HugeiconsIcon icon={Cancel01Icon} size={14} />
                                        </button>
                                    </div>
                                    <p className="mt-3 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-white">
                                        {p.time}
                                    </p>
                                    <p className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                        {p.date}
                                        <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono dark:bg-white/10">
                                            {p.offset}
                                        </span>
                                    </p>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <Empty
                        task="tz-world-clock"
                        title="Your clocks will appear here"
                        onSample={() => setCities(DEFAULT_CITIES)}
                    >
                        Add cities or zones with the search in the bar above. Your list stays on
                        this device.
                    </Empty>
                )}
            </Motion>
        </Card>
    );
}
