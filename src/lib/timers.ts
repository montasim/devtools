type Value = string | number | boolean | undefined;

const pad = (x: number, size = 2) => String(Math.floor(x)).padStart(size, '0');

export function clockText(ms: number, hundredths = false) {
    const total = Math.max(0, ms);
    const hours = Math.floor(total / 3_600_000);
    const minutes = Math.floor((total % 3_600_000) / 60_000);
    const seconds = Math.floor((total % 60_000) / 1000);
    const head = hours
        ? `${hours}:${pad(minutes)}:${pad(seconds)}`
        : `${pad(minutes)}:${pad(seconds)}`;
    return hundredths ? `${head}.${pad((total % 1000) / 10)}` : head;
}

export function spanText(ms: number) {
    const total = Math.abs(ms);
    const days = Math.floor(total / 86_400_000);
    const hours = Math.floor((total % 86_400_000) / 3_600_000);
    if (days) return `${days}d ${pad(hours)}:${pad((total % 3_600_000) / 60_000)}`;
    const rest = clockText(total);
    return hours ? rest : `0:${rest}`;
}

export function parseZones(raw: Value) {
    const text = String(raw ?? '').trim();
    try {
        const list: unknown = JSON.parse(text);
        if (Array.isArray(list)) return list.map(String).filter(Boolean);
    } catch {
        return text
            .split(/[\n,]+/)
            .map((zone) => zone.trim().replace(/^["[]+|["\]]+$/g, ''))
            .filter(Boolean);
    }
    return [];
}

const zoneOffset = (zone: string, at: Date) => {
    const part = new Intl.DateTimeFormat('en-GB', { timeZone: zone, timeZoneName: 'longOffset' })
        .formatToParts(at)
        .find((p) => p.type === 'timeZoneName')?.value;
    const m = /([+-])(\d{2}):?(\d{2})?/.exec(part ?? '');
    return m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3] ?? 0)) : 0;
};

export const offsetText = (minutes: number) =>
    `UTC${minutes < 0 ? '−' : '+'}${pad(Math.abs(minutes) / 60)}:${pad(Math.abs(minutes) % 60)}`;

export type ZoneRow = { zone: string; city: string; time: string; day: string; offset: number };

export function zoneRows(zones: string[], at: Date, region: string, group: string) {
    const wanted = region.trim().toLowerCase();
    const rows: ZoneRow[] = [];
    const bad: string[] = [];
    for (const zone of zones) {
        try {
            const time = at.toLocaleTimeString('en-GB', {
                timeZone: zone,
                hour: '2-digit',
                minute: '2-digit',
            });
            if (wanted && !zone.toLowerCase().startsWith(wanted)) continue;
            rows.push({
                zone,
                city: zone.split('/').pop()?.replace(/_/g, ' ') ?? zone,
                time,
                day: at.toLocaleDateString('en-GB', {
                    timeZone: zone,
                    weekday: 'short',
                    day: 'numeric',
                    month: 'short',
                }),
                offset: zoneOffset(zone, at),
            });
        } catch {
            bad.push(zone);
        }
    }
    if (/offset/i.test(group)) rows.sort((a, b) => a.offset - b.offset);
    else if (/region/i.test(group)) rows.sort((a, b) => a.zone.localeCompare(b.zone));
    return { rows, bad };
}

export function parseMoment(raw: Value) {
    const text = String(raw ?? '').trim();
    if (!text) return undefined;
    const date = new Date(text);
    return Number.isNaN(date.getTime()) ? null : date;
}

export function momentText(date: Date) {
    return date.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

const PRESETS: Record<string, number> = {
    '1 min': 1,
    '3 min': 3,
    '5 min': 5,
    '10 min': 10,
    '15 min': 15,
    '20 min': 20,
    '25 min': 25,
    '30 min': 30,
    '45 min': 45,
    '60 min': 60,
};

export type Run = {
    sig: string;
    startedAt: number | null;
    carried: number;
    laps: number[];
    skip: number;
};

export function timerLength(values: Record<string, Value>) {
    const preset = String(values.preset ?? '25 min');
    const minutes =
        preset === 'Custom'
            ? Math.max(0, Number(values.minutes) || 0) +
              Math.max(0, Number(values.seconds) || 0) / 60
            : (PRESETS[preset] ?? 25);
    return Math.round(minutes * 60_000);
}

export type Phase = { name: 'Focus' | 'Short break' | 'Long break'; ms: number; round: number };

export function pomodoroPhase(values: Record<string, Value>, step: number): Phase {
    const rounds = Math.max(1, Math.round(Number(values.rounds) || 4));
    const minutes = (key: string, fallback: number) =>
        Math.max(1, Number(values[key]) || fallback) * 60_000;
    const round = (Math.floor(step / 2) % rounds) + 1;
    if (step % 2 === 0) return { name: 'Focus', ms: minutes('focus', 25), round };
    return round === rounds
        ? { name: 'Long break', ms: minutes('long', 15), round }
        : { name: 'Short break', ms: minutes('short', 5), round };
}

export function beatAt(elapsed: number, bpm: number, beats: number, bars: number) {
    const tick = 60_000 / Math.max(1, bpm);
    const count = Math.floor(Math.max(0, elapsed) / tick);
    return {
        beat: (count % Math.max(1, beats)) + 1,
        bar: (Math.floor(count / Math.max(1, beats)) % Math.max(1, bars)) + 1,
        count,
        tick,
    };
}

console.assert(clockText(252_380, true) === '04:12.38', 'stopwatch hundredths');
console.assert(clockText(3_725_000) === '1:02:05', 'hours show when needed');
console.assert(spanText(2 * 86_400_000 + 3_600_000) === '2d 01:00', 'days and hours');
console.assert(parseZones('["UTC","Asia/Tokyo"]').length === 2, 'zones from JSON');
console.assert(parseZones('UTC\nAsia/Tokyo').join() === 'UTC,Asia/Tokyo', 'zones from lines');
console.assert(
    zoneRows(['Asia/Tokyo', 'UTC'], new Date('2026-01-01T00:00:00Z'), '', 'By UTC offset').rows[0]
        ?.zone === 'UTC',
    'sorted by offset',
);
console.assert(
    zoneRows(['Asia/Tokyo', 'UTC'], new Date('2026-01-01T00:00:00Z'), 'asia', '').rows.length === 1,
    'region filter',
);
console.assert(
    timerLength({ preset: 'Custom', minutes: 1, seconds: 30 }) === 90_000,
    'custom timer',
);
console.assert(pomodoroPhase({ rounds: 2 }, 3).name === 'Long break', 'long break after rounds');
console.assert(beatAt(1500, 120, 4, 2).beat === 4, 'fourth beat at 1.5 s and 120 BPM');

export function stamp() {
    return Date.now();
}
