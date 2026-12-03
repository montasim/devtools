import { Moon02Icon, Sun03Icon, SunriseIcon, SunsetIcon } from '@hugeicons/core-free-icons';

/** A place on the world clock: what it's called and its IANA zone. */
export interface City {
    label: string;
    zone: string;
}

/** The world clock's places until you change them (also its "sample data"). */
export const DEFAULT_CITIES: City[] = [
    { label: 'London', zone: 'Europe/London' },
    { label: 'New York', zone: 'America/New_York' },
    { label: 'Tokyo', zone: 'Asia/Tokyo' },
    { label: 'Dhaka', zone: 'Asia/Dhaka' },
    { label: 'Sydney', zone: 'Australia/Sydney' },
    { label: 'UTC', zone: 'UTC' },
];
export const CLOCK_CITIES_KEY = 'tz.clock.cities';

/** Morning, day, evening or night, from the hour there. */
export const timeOfDay = (h: number) =>
    h >= 6 && h < 8
        ? { icon: SunriseIcon, tone: 'text-amber-500', name: 'Morning' }
        : h >= 8 && h < 18
          ? { icon: Sun03Icon, tone: 'text-amber-500', name: 'Day' }
          : h >= 18 && h < 20
            ? { icon: SunsetIcon, tone: 'text-orange-500', name: 'Evening' }
            : { icon: Moon02Icon, tone: 'text-indigo-400', name: 'Night' };

/** "Kolkata" from Asia/Kolkata, "Buenos Aires" from America/Argentina/Buenos_Aires. */
export const cityOf = (zone: string) => zone.split('/').pop()!.replace(/_/g, ' ');

// One formatter per zone: a page of 400 zones re-reads them every minute
const formatters = new Map<string, Intl.DateTimeFormat>();
const formatter = (zone: string) => {
    let f = formatters.get(zone);
    if (!f) {
        f = new Intl.DateTimeFormat('en-US', {
            timeZone: zone,
            hour: '2-digit',
            minute: '2-digit',
            weekday: 'short',
            timeZoneName: 'longOffset',
            hourCycle: 'h23',
        });
        formatters.set(zone, f);
    }
    return f;
};

/** A zone at a moment: its wall time, weekday, and offset from UTC (minutes and "UTC+5:30"). */
export function zoneAt(zone: string, at: Date) {
    const parts = formatter(zone).formatToParts(at);
    const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    // longOffset is "GMT+05:30", or plain "GMT" at UTC
    const m = /([+-])(\d{2}):(\d{2})/.exec(get('timeZoneName'));
    const minutes = m ? (m[1] === '-' ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : 0;
    return {
        hour: Number(get('hour')),
        time: `${get('hour')}:${get('minute')}`,
        weekday: get('weekday'),
        minutes,
        offset: offsetLabel(minutes),
    };
}

/** 330 → "UTC+5:30", -300 → "UTC−5", 0 → "UTC±0". */
export function offsetLabel(minutes: number) {
    if (!minutes) return 'UTC±0';
    const a = Math.abs(minutes);
    const mm = a % 60;
    return `UTC${minutes < 0 ? '−' : '+'}${Math.floor(a / 60)}${mm ? `:${String(mm).padStart(2, '0')}` : ''}`;
}

/** How far a place is from you: "same time as you", "+4 h", "−9 h 30 min". */
export function fromYou(minutes: number, yours: number) {
    const d = minutes - yours;
    if (!d) return 'same time as you';
    const a = Math.abs(d);
    const h = Math.floor(a / 60);
    const m = a % 60;
    return `${d < 0 ? '−' : '+'}${h ? `${h} h` : ''}${h && m ? ' ' : ''}${m ? `${m} min` : ''}`;
}

/** Minutes a zone is ahead of UTC at a moment. */
export function zoneOffset(at: number, zone: string): number {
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
export function wallTimeIn(local: string, zone: string): Date | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(local);
    if (!m) return null;
    const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    // Twice: the zone's offset can differ at the guess and at the answer (around clock changes)
    let at = guess - zoneOffset(guess, zone) * 60000;
    at = guess - zoneOffset(at, zone) * 60000;
    return new Date(at);
}

/** A country and its zones (the time zone list's entries). */
export interface Country {
    code: string;
    name: string;
    timezones: string[];
}
/** Whether this runtime knows a zone (the list has a few it doesn't, e.g. Asia/Hanoi). */
export const knownZone = (zone: string) => {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone: zone });
        return true;
    } catch {
        return false;
    }
};
/** The list's countries with only the zones this runtime knows. */
export const knownCountries = (list: Country[]) =>
    list
        .map((c) => ({ ...c, timezones: c.timezones.filter(knownZone) }))
        .filter((c) => c.timezones.length);
export const regionOf = (c: Country) => c.timezones[0].split('/')[0];

/** An offset search ("+6", "utc-3") as it's written in the labels ("+6", "−3"), or ''. */
export function offsetQueryOf(query: string) {
    const q = query.replace(/^(utc|gmt)\s*/, '').replace('-', '−');
    return /^[+−]\d/.test(q) ? q : '';
}
/** A lowercased search against a country's name, code, zones and their offsets now. */
export const countryMatches = (
    c: Country,
    zones: { zone: string; offset: string }[],
    query: string,
    offsetQuery: string,
) =>
    !query ||
    c.name.toLowerCase().includes(query) ||
    c.code.toLowerCase() === query ||
    zones.some(
        (z) =>
            z.zone.toLowerCase().includes(query) ||
            (!!offsetQuery && z.offset.slice(3).startsWith(offsetQuery)),
    );

/** A place on the clock at a moment: time with seconds, "Mon, Dec 3" and "GMT+6". */
export const clockAt = (date: Date, zone: string) => {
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
