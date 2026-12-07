import { result, s } from './result';
import { asText, choose, type UtilitySetting, type UtilityValues } from './specs';

const day = 86_400_000;
const date = (key: string, label: string, value: string) => asText(key, label, value, 'date', 10);
export const dateFields = {
    'time-calculator': [
        asText('first', 'First duration', '01:30:00'),
        choose('mode', 'Operation', ['Add', 'Subtract']),
        asText('second', 'Second duration', '00:45:00'),
    ],
    duration: [
        asText(
            'durations',
            'Durations (use +, −, or new lines)',
            'PT1H30M\n-00:15:00\n20m',
            'multiline',
        ),
    ],
    'week-number': [date('date', 'Date', '2026-01-01')],
    'relative-time': [
        asText('date', 'Date and time (UTC)', '2026-01-08T00:00', 'datetime-local', 30),
        asText('reference', 'Reference time (UTC)', '2026-01-01T00:00', 'datetime-local', 30),
        choose('style', 'Style', ['Long', 'Short', 'Narrow']),
    ],
    'working-days': [
        date('start', 'Start date', '2026-01-01'),
        date('end', 'End date', '2026-01-07'),
        choose('inclusive', 'Dates to count', ['Include both', 'Exclude end']),
        asText('holidays', 'Holidays (YYYY-MM-DD)', '', 'multiline'),
    ],
    age: [date('birth', 'Birth date', '1990-01-01'), date('asOf', 'As of', '2026-01-01')],
} satisfies Record<string, UtilitySetting[]>;
type DateTool = keyof typeof dateFields;

const isoDate = (time: number) => new Date(time).toISOString().split('T')[0];
function civil(value: string) {
    const time = Date.parse(value + 'T00:00:00.000Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(time) || isoDate(time) !== value) {
        throw new Error('Enter a valid date in YYYY-MM-DD format.');
    }
    return time;
}
function moment(value: string) {
    const time = civil(value.slice(0, 10));
    if (value.length === 10) return time;
    if (!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?Z?$/.test(value))
        throw new Error('Enter a valid date and time in UTC.');
    return Date.parse(value.endsWith('Z') ? value : value + 'Z');
}
export function durationSeconds(input: string) {
    const value = input.trim().toLowerCase();
    const sign = value.startsWith('-') ? -1 : 1;
    const unsigned = value.replace(/^[+-]/, '');
    const clock = /^(\d+):([0-5]\d)(?::([0-5]\d(?:\.\d+)?))?$/.exec(unsigned);
    const iso =
        /^p(?:(\d+(?:\.\d+)?)d)?(?:t(?:(\d+(?:\.\d+)?)h)?(?:(\d+(?:\.\d+)?)m)?(?:(\d+(?:\.\d+)?)s)?)?$/.exec(
            unsigned,
        );
    const tokens = /^(?:(?:\d+(?:\.\d+)?\s*[dhms])\s*)+$/.test(unsigned);
    let total: number;
    if (clock) total = +clock[1] * 3600 + +clock[2] * 60 + Number(clock[3] ?? 0);
    else if (iso && iso.slice(1).some(Boolean))
        total = [86400, 3600, 60, 1].reduce(
            (sum, factor, index) => sum + Number(iso[index + 1] ?? 0) * factor,
            0,
        );
    else if (tokens)
        total = [...unsigned.matchAll(/(\d+(?:\.\d+)?)\s*([dhms])/g)].reduce(
            (sum, match) => sum + +match[1] * ({ d: 86400, h: 3600, m: 60, s: 1 }[match[2]] ?? 0),
            0,
        );
    else if (/^\d+(?:\.\d+)?$/.test(unsigned)) total = Number(unsigned);
    else throw new Error('Enter seconds, HH:MM:SS, an ISO duration, or a duration like 2h 30m.');
    if (!Number.isFinite(total) || total > 1e12) throw new Error('The duration is too large.');
    return total * sign;
}
export function describeDuration(seconds: number) {
    const absolute = Math.round(Math.abs(seconds) * 1000) / 1000;
    const hours = Math.floor(absolute / 3600);
    const minutes = Math.floor(absolute / 60) % 60;
    const second = Number((absolute % 60).toFixed(3));
    const sign = seconds < 0 ? '-' : '';
    const clock = [hours, minutes, second]
        .map((part) => String(part).padStart(part < 10 && part % 1 !== 0 ? 4 : 2, '0'))
        .join(':');
    const iso =
        sign +
        'PT' +
        (hours ? hours + 'H' : '') +
        (minutes ? minutes + 'M' : '') +
        (second || !absolute ? second + 'S' : '');
    return { Duration: sign + clock, 'Total seconds': seconds, 'ISO 8601': iso };
}
const weekday = (time: number) => (new Date(time).getUTCDay() + 6) % 7;
function shiftMonths(time: number, months: number) {
    const shifted = new Date(time);
    const dateOfMonth = shifted.getUTCDate();
    shifted.setUTCDate(1);
    shifted.setUTCMonth(shifted.getUTCMonth() + months + 1, 0);
    shifted.setUTCDate(Math.min(dateOfMonth, shifted.getUTCDate()));
    return shifted.getTime();
}
export function computeDate(slug: DateTool, values: UtilityValues) {
    const text = (key: string) => s(values, key);
    switch (slug) {
        case 'time-calculator':
            return result(
                describeDuration(
                    durationSeconds(text('first')) +
                        (text('mode') === 'Add' ? 1 : -1) * durationSeconds(text('second')),
                ),
            );
        case 'duration': {
            const entries = text('durations')
                .replaceAll('−', '-')
                .split(/\r?\n|(?=[+-])/)
                .filter((line) => line.trim())
                .map((entry) => entry.replace(/^([+-])\s+/, '$1'));
            if (!entries.length) throw new Error('Enter at least one duration.');
            return result(
                describeDuration(entries.reduce((sum, line) => sum + durationSeconds(line), 0)),
            );
        }
        case 'week-number': {
            const time = civil(text('date'));
            const monday = time - weekday(time) * day;
            const weekYear = new Date(monday + 3 * day).getUTCFullYear();
            const january4 = new Date(0).setUTCFullYear(weekYear, 0, 4);
            const weekOne = january4 - weekday(january4) * day;
            const ordinal = (time - civil(text('date').slice(0, 4) + '-01-01')) / day + 1;
            return result({
                'ISO week': Math.floor((monday - weekOne) / (day * 7)) + 1,
                'Week year': weekYear,
                'Day of year': ordinal,
                Monday: isoDate(monday),
                Sunday: isoDate(monday + 6 * day),
            });
        }
        case 'relative-time': {
            const delta = (moment(text('date')) - moment(text('reference'))) / 1000;
            const units = [
                ['year', 365 * 86400],
                ['month', 30 * 86400],
                ['week', 7 * 86400],
                ['day', 86400],
                ['hour', 3600],
                ['minute', 60],
                ['second', 1],
            ] as const;
            const [unit, divisor] = units.find(([, size]) => Math.abs(delta) >= size) ?? units[6];
            const formatter = new Intl.RelativeTimeFormat('en', {
                numeric: 'auto',
                style: text('style').toLowerCase() as Intl.RelativeTimeFormatStyle,
            });
            return result({
                'Relative time': formatter.format(
                    Math.sign(delta) * Math.round(Math.abs(delta) / divisor),
                    unit,
                ),
                'Days from reference': delta / 86400,
            });
        }
        case 'working-days': {
            const start = civil(text('start'));
            const end = civil(text('end'));
            if (end < start) throw new Error('End date must follow the start date.');
            const days = (end - start) / day + Number(text('inclusive') === 'Include both');
            let weekdays = Math.floor(days / 7) * 5;
            for (let offset = 0; offset < days % 7; offset++)
                if (weekday(start + offset * day) < 5) weekdays++;
            const holidays = new Set(
                text('holidays')
                    .split(/[\s,]+/)
                    .filter(Boolean)
                    .map(civil),
            );
            const excluded = [...holidays].filter(
                (time) => time >= start && time < start + days * day && weekday(time) < 5,
            ).length;
            return result({
                'Working days': weekdays - excluded,
                'Calendar days': days,
                'Weekend days': days - weekdays,
                'Weekday holidays': excluded,
            });
        }
        case 'age': {
            const birth = civil(text('birth'));
            const asOf = civil(text('asOf'));
            if (birth > asOf) throw new Error('As of must be on or after the birth date.');
            const from = new Date(birth);
            const to = new Date(asOf);
            let months =
                (to.getUTCFullYear() - from.getUTCFullYear()) * 12 +
                to.getUTCMonth() -
                from.getUTCMonth();
            if (shiftMonths(birth, months) > asOf) months--;
            const years = Math.floor(months / 12);
            const anniversary = shiftMonths(birth, years * 12);
            const next = anniversary === asOf ? asOf : shiftMonths(birth, (years + 1) * 12);
            return result({
                Years: years,
                Months: months % 12,
                Days: (asOf - shiftMonths(birth, months)) / day,
                'Total days': (asOf - birth) / day,
                'Next birthday': isoDate(next),
                'Days until birthday': (next - asOf) / day,
            });
        }
    }
}
