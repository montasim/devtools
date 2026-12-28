const MONTHS = 'jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec';
const MONTH = `(${MONTHS})[a-z]*\\.?`;
const DAY = '(\\d{1,2})(?:st|nd|rd|th)?(?!\\d)';
const WRITTEN = new RegExp(
    [
        '(?<![\\w-])(?<iso>\\d{4}-\\d\\d-\\d\\d)(?:[T ](?<clock>\\d\\d:\\d\\d)(?::\\d\\d)?(?:Z|[+-]\\d\\d:?\\d\\d)?)?(?!\\w)',
        `(?<![\\w])${DAY}[ -](?:of )?${MONTH}(?:,?[ -](\\d{4}))?(?!\\w)`,
        `(?<!\\w)${MONTH} ${DAY}(?:,? (\\d{4}))?(?!\\w)`,
        '(?<![\\w/.])(\\d{1,2})([/.])(\\d{1,2})\\10(\\d{4})(?!\\w)',
        '(?<!\\w)(?<word>today|now|tomorrow|yesterday)(?!\\w)',
    ].join('|'),
    'gi',
);
const SHIFT: Record<string, number> = { tomorrow: 1, yesterday: -1 };

export type SaidDate = { value: string; words: string; at: number; yearless: boolean };

const two = (value: number | string) => String(value).padStart(2, '0');

export const localDay = (now = new Date(), days = 0) => {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`;
};

const monthNumber = (name = '') => MONTHS.split('|').indexOf(name.slice(0, 3).toLowerCase()) + 1;

const isReal = (day: string) => {
    const read = new Date(`${day}T00:00Z`);
    return !Number.isNaN(read.getTime()) && read.toISOString().startsWith(day);
};

function dayOf(hit: RegExpExecArray, now: Date) {
    const { iso, clock, word } = hit.groups ?? {};
    if (iso) return clock ? `${iso}T${clock}` : iso;
    if (word) return localDay(now, SHIFT[word.toLowerCase()] ?? 0);
    const [first, second] = [Number(hit[9]), Number(hit[11])];
    if (first && second) {
        if (first < 13 && second < 13 && first !== second) return '';
        const [month, day] = first > 12 ? [second, first] : [first, second];
        return `${hit[12]}-${two(month)}-${two(day)}`;
    }
    const month = monthNumber(hit[4] ?? hit[6]);
    return `${hit[5] ?? hit[8] ?? now.getFullYear()}-${two(month)}-${two(hit[3] ?? hit[7] ?? '')}`;
}

export function datesIn(ask: string, now = new Date()): SaidDate[] {
    return [...ask.matchAll(WRITTEN)].flatMap((hit) => {
        const value = dayOf(hit, now);
        const { iso, word } = hit.groups ?? {};
        return value && isReal(value.slice(0, 10))
            ? [
                  {
                      value,
                      words: hit[0],
                      at: hit.index,
                      yearless: !iso && !word && !hit[5] && !hit[8] && !hit[12],
                  },
              ]
            : [];
    });
}

const NOW = new Date(2026, 11, 28, 10);
const said = (ask: string) =>
    datesIn(ask, NOW)
        .map((date) => date.value)
        .join();

console.assert(
    said('from 5 May 1990 to today') === '1990-05-05,2026-12-28' &&
        said('January 31st, 2026 and 3rd of Feb') === '2026-01-31,2026-02-03' &&
        said('31/12/2026 and 12/31/2026') === '2026-12-31,2026-12-31' &&
        said('03/04/2026') === '' &&
        said('2026-02-31, march 2026, tomorrow') === '2026-12-29' &&
        said('2026-03-15 09:00') === '2026-03-15T09:00',
    'dates are read as people write them, and never guessed when day and month could swap',
);
