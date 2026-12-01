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
