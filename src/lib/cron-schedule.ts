export const WEEK_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const FIELDS = [
    { label: 'Minute', min: 0, max: 59 },
    { label: 'Hour', min: 0, max: 23 },
    { label: 'Day of month', min: 1, max: 31 },
    { label: 'Month', min: 1, max: 12 },
];

const NOW = new Date(2026, 11, 14, 9, 5);

export type CronSchedule =
    | { cron: string; systemd: string; words: string; runs: string[]; nextIn: string }
    | { error: string };

function token(typed: string, index: number): string | undefined {
    const field = FIELDS[index] ?? { min: 0, max: 59 };
    const value = typed.trim().toLowerCase();
    if (value === '' || value === '*') return '*';
    if (value === 'every' || /^every\s+\D+$/.test(value)) return '*';
    const every = /^(?:every\s*|\*\/)(\d+)$/.exec(value);
    if (every) {
        const step = Number(every[1]);
        return step >= 1 && step <= field.max ? `*/${step}` : undefined;
    }
    if (!/^\d+(-\d+)?(,\d+(-\d+)?)*$/.test(value)) return undefined;
    const fits = value
        .split(/[,-]/)
        .map(Number)
        .every((number) => number >= field.min && number <= field.max);
    return fits ? value : undefined;
}

function expand(value: string, index: number) {
    const field = FIELDS[index] ?? { min: 0, max: 59 };
    const all = Array.from({ length: field.max - field.min + 1 }, (_, at) => field.min + at);
    if (value === '*') return all;
    if (value.startsWith('*/')) {
        const step = Number(value.slice(2));
        return all.filter((number) => (number - field.min) % step === 0);
    }
    return value.split(',').flatMap((part) => {
        const [from = 0, to = from] = part.split('-').map(Number);
        return all.filter((number) => number >= from && number <= to);
    });
}

function spans(indexes: number[]) {
    const groups: number[][] = [];
    for (const index of indexes) {
        const last = groups.at(-1);
        if (last && last.at(-1) === index - 1) last.push(index);
        else groups.push([index]);
    }
    return groups;
}

const pad = (value: string) => value.replace(/\d+/g, (number) => number.padStart(2, '0'));
const calendar = (value: string) =>
    value.startsWith('*/') ? `00/${value.slice(2)}` : pad(value).replace(/-/g, '..');

function timeWords(minute: string, hour: string) {
    const single = /^\d+$/;
    if (single.test(minute) && single.test(hour))
        return `At ${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
    if (hour === '*') {
        if (single.test(minute)) return `At minute ${minute} of every hour`;
        if (minute === '*') return 'Every minute';
        if (minute.startsWith('*/')) return `Every ${minute.slice(2)} minutes`;
    }
    const part = (value: string, unit: string) =>
        value === '*'
            ? `every ${unit}`
            : value.startsWith('*/')
              ? `every ${value.slice(2)} ${unit}s`
              : `${unit} ${value}`;
    return `At ${part(minute, 'minute')} past ${part(hour, 'hour')}`;
}

const stamp = (date: Date) =>
    `${SHORT_DAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;

function after(minutes: number) {
    if (minutes < 60) return `${minutes} min`;
    if (minutes < 48 * 60) return `${Math.round(minutes / 60)} h`;
    return `${Math.round(minutes / 1440)} days`;
}

export function cronSchedule(fields: string[], days: string[], now = NOW): CronSchedule {
    const tokens = FIELDS.map((_, index) => token(fields[index] ?? '', index));
    const bad = tokens.findIndex((value) => value === undefined);
    if (bad >= 0) {
        const field = FIELDS[bad] ?? { label: 'Field', min: 0, max: 59 };
        return {
            error: `${field.label}: use ${field.min}–${field.max}, a list like 1,15, a range like 1-5, or “Every 15”.`,
        };
    }
    const [minute = '*', hour = '*', dom = '*', month = '*'] = tokens as string[];
    const picked = WEEK_DAYS.flatMap((day, index) => (days.includes(day) ? [index] : []));
    const anyDay = picked.length === 0 || picked.length === WEEK_DAYS.length;
    const cronDays = [...new Set(picked.map((index) => (index + 1) % 7))].sort((a, b) => a - b);
    const dow = anyDay
        ? '*'
        : spans(cronDays)
              .map((group) => (group.length > 2 ? `${group[0]}-${group.at(-1)}` : group.join(',')))
              .join(',');
    const named = spans(picked).map((group) =>
        group.length > 2
            ? {
                  short: `${SHORT_DAYS[((group[0] ?? 0) + 1) % 7]}..${SHORT_DAYS[((group.at(-1) ?? 0) + 1) % 7]}`,
                  long: `${DAY_NAMES[group[0] ?? 0]} to ${DAY_NAMES[group.at(-1) ?? 0]}`,
              }
            : {
                  short: group.map((index) => SHORT_DAYS[(index + 1) % 7]).join(','),
                  long: group.map((index) => DAY_NAMES[index]).join(', '),
              },
    );
    const dayWords =
        (dom === '*' ? '' : ` on day ${dom}`) +
        (month === '*' ? (dom === '*' ? '' : ' of every month') : ` in month ${month}`) +
        (anyDay ? '' : `, ${named.map((part) => part.long).join(', ')}`);
    const minutes = expand(minute, 0);
    const hours = expand(hour, 1);
    const dates = new Set(expand(dom, 2));
    const months = new Set(expand(month, 3));
    const weekdays = new Set(anyDay ? [0, 1, 2, 3, 4, 5, 6] : cronDays);
    const found: Date[] = [];
    for (let offset = 0; offset < 366 * 5 && found.length < 3; offset += 1) {
        const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
        const dateOk = dates.has(day.getDate());
        const weekOk = weekdays.has(day.getDay());
        const dayOk = dom === '*' ? weekOk : anyDay ? dateOk : dateOk || weekOk;
        if (!dayOk || !months.has(day.getMonth() + 1)) continue;
        for (const h of hours)
            for (const m of minutes) {
                const run = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
                if (run > now && found.length < 3) found.push(run);
            }
    }
    const first = found[0];
    return {
        cron: [minute, hour, dom, month, dow].join(' '),
        systemd: `OnCalendar=${anyDay ? '' : `${named.map((part) => part.short).join(',')} `}*-${calendar(month)}-${calendar(dom)} ${calendar(hour)}:${calendar(minute)}:00`,
        words: timeWords(minute, hour) + dayWords,
        runs: found.map(stamp),
        nextIn: first ? after(Math.round((first.getTime() - now.getTime()) / 60000)) : '',
    };
}

const weekdays = cronSchedule(['0', '9', 'Every day', 'Every month'], WEEK_DAYS.slice(0, 5));
console.assert(
    'cron' in weekdays &&
        weekdays.cron === '0 9 * * 1-5' &&
        weekdays.systemd === 'OnCalendar=Mon..Fri *-*-* 09:00:00' &&
        weekdays.words === 'At 09:00, Monday to Friday' &&
        weekdays.runs[0] === 'Tue 15 Dec 2026 09:00',
    'weekday schedule',
);
const monthly = cronSchedule(['0', '0', '1', 'Every month'], WEEK_DAYS);
console.assert(
    'cron' in monthly &&
        monthly.cron === '0 0 1 * *' &&
        monthly.words === 'At 00:00 on day 1 of every month' &&
        monthly.runs[0] === 'Fri 1 Jan 2027 00:00',
    'monthly schedule',
);
const quarter = cronSchedule(['Every 15', 'Every hour', '', ''], []);
console.assert(
    'cron' in quarter &&
        quarter.cron === '*/15 * * * *' &&
        quarter.runs[0] === 'Mon 14 Dec 2026 09:15',
    'every 15 minutes',
);
const weekend = cronSchedule(['30', '8', '*', '*'], ['sat', 'sun']);
console.assert('cron' in weekend && weekend.cron === '30 8 * * 0,6', 'weekend days');
console.assert('error' in cronSchedule(['61', '9', '*', '*'], []), 'minute out of range');
const never = cronSchedule(['0', '0', '31', '2'], []);
console.assert('runs' in never && never.runs.length === 0, 'impossible date has no runs');
