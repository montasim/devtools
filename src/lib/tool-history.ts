export type HistoryKind = 'open' | 'edit' | 'setting' | 'run' | 'export' | 'ai';

export type HistorySeed = { label: string; kind: HistoryKind; minutesAgo: number };

export type HistoryEntry = { id: number; label: string; kind: HistoryKind; at: Date };

const DAY_MS = 86_400_000;

function startOfDay(date: Date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function historyDay(at: Date, now = new Date()) {
    const days = Math.round((startOfDay(now) - startOfDay(at)) / DAY_MS);
    if (days === 0) return 'Today';
    if (days === 1) return 'Yesterday';
    return at.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        ...(at.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
    });
}

export function historyTime(at: Date) {
    return at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

export function historyStamp(at: Date) {
    return at.toLocaleString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

export function historyGroups<T extends { at: Date }>(entries: T[], now = new Date()) {
    const groups: { day: string; entries: T[] }[] = [];
    for (const entry of entries) {
        const day = historyDay(entry.at, now);
        const last = groups.at(-1);
        if (last?.day === day) last.entries.push(entry);
        else groups.push({ day, entries: [entry] });
    }
    return groups;
}

export function seedHistory(seeds: HistorySeed[], now = Date.now()): HistoryEntry[] {
    return seeds.map((seed, index) => ({
        id: index,
        label: seed.label,
        kind: seed.kind,
        at: new Date(now - seed.minutesAgo * 60_000),
    }));
}

const KINDS = new Set<HistoryKind>(['open', 'edit', 'setting', 'run', 'export', 'ai']);
const MAX_ENTRIES = 100;

export function parseHistory(
    text: string | null,
): { entries: HistoryEntry[]; current: number } | null {
    if (!text) return null;
    try {
        const data: unknown = JSON.parse(text);
        if (typeof data !== 'object' || data === null) return null;
        const { entries, current } = data as { entries?: unknown; current?: unknown };
        if (!Array.isArray(entries) || typeof current !== 'number') return null;
        const parsed = entries.flatMap((item: unknown) => {
            if (typeof item !== 'object' || item === null) return [];
            const { id, label, kind, at } = item as Record<string, unknown>;
            const date = new Date(typeof at === 'string' ? at : Number.NaN);
            if (typeof id !== 'number' || typeof label !== 'string') return [];
            if (!KINDS.has(kind as HistoryKind) || Number.isNaN(date.getTime())) return [];
            return [{ id, label, kind: kind as HistoryKind, at: date }];
        });
        if (parsed.length === 0) return null;
        return { entries: parsed, current: Math.min(parsed.length - 1, Math.max(0, current)) };
    } catch {
        return null;
    }
}

export function serializeHistory(state: { entries: HistoryEntry[]; current: number }) {
    const drop = Math.max(0, state.entries.length - MAX_ENTRIES);
    return JSON.stringify({
        entries: state.entries
            .slice(drop)
            .map((entry) => ({ ...entry, at: entry.at.toISOString() })),
        current: state.current - drop,
    });
}

const NOW = new Date(2026, 11, 12, 10, 45);
console.assert(historyDay(new Date(2026, 11, 12, 8, 0), NOW) === 'Today', 'same day is Today');
console.assert(
    historyDay(new Date(2026, 11, 11, 23, 0), NOW) === 'Yesterday',
    'day before is Yesterday',
);
console.assert(
    historyDay(new Date(2026, 11, 7, 9, 0), NOW) === 'Mon 7 Dec',
    'older days show the date',
);
console.assert(historyTime(new Date(2026, 11, 12, 9, 5)) === '09:05', 'times are 24-hour');
console.assert(
    historyGroups(
        seedHistory(
            [
                { label: 'a', kind: 'open', minutesAgo: 1500 },
                { label: 'b', kind: 'edit', minutesAgo: 5 },
                { label: 'c', kind: 'edit', minutesAgo: 1 },
            ],
            NOW.getTime(),
        ),
        NOW,
    )
        .map((group) => group.entries.length)
        .join() === '1,2',
    'entries group by day in order',
);
console.assert(parseHistory('not json') === null, 'bad JSON is ignored');
console.assert(parseHistory('{"entries":[],"current":0}') === null, 'empty history falls back');
console.assert(
    parseHistory(
        '{"entries":[{"id":1,"label":"a","kind":"edit","at":"2026-12-12T10:00:00Z"},{"id":2,"label":"b","kind":"hack","at":"x"}],"current":9}',
    )?.current === 0,
    'bad entries are dropped and the step is clamped',
);
