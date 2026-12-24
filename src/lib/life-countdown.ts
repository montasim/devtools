import {
    addMonths,
    checkDates,
    date,
    dateText,
    orNow,
    plural,
    problem,
    type CalcResult,
} from '@/lib/calc-results';

export type LifeTables = Record<string, number[][] | undefined>;
type Values = Record<string, string | number | boolean | undefined>;
type LifeCountdown = { result: CalcResult; lived?: { text: string; percent: number } };

const DAY = 86_400_000;
const YEAR = 365.2425;
const OLDEST = 125;
const AGES = [0, 1, ...Array.from({ length: 20 }, (_, index) => (index + 1) * 5)];
const SEXES = ['Female', 'Male', 'Both'];

export const loadLifeTables = async () =>
    (await import('@/data/life-tables.json')).default as LifeTables;

export const isOwnEstimate = (values: Values) => values.estimate === 'My own';

const rounded = (value: number) => value.toLocaleString('en-GB', { maximumFractionDigits: 1 });

function yearsLeft(column: number[], age: number) {
    const next = AGES.findIndex((from) => from > age);
    if (next < 0) return column.at(-1) ?? 0;
    const [from = 0, to = 0] = AGES.slice(next - 1, next + 1);
    const [before = 0, after = 0] = column.slice(next - 1, next + 1);
    return before + ((after - before) * (age - from)) / (to - from);
}

export function lifeCountdown(values: Values, tables: LifeTables, clock?: number): LifeCountdown {
    const asOfText =
        clock === undefined ? orNow(values.asOf, 10) : new Date(clock).toISOString().slice(0, 10);
    const typed = { birth: values.birth, asOf: asOfText };
    const wrong = checkDates(typed, { birth: 'Birth date', asOf: 'As of' });
    if (wrong) return { result: wrong };
    const birth = date(typed.birth);
    const asOf = date(typed.asOf);
    if (asOf < birth)
        return {
            result: problem(
                String(values.asOf ?? '').trim()
                    ? 'The birth date is after the As of date'
                    : 'The birth date is in the future',
            ),
        };
    const daysLived = Math.round((asOf.getTime() - birth.getTime()) / DAY);
    const age = daysLived / YEAR;
    if (age > OLDEST)
        return { result: problem(`Enter a birth date within the last ${OLDEST} years`) };
    const own = isOwnEstimate(values);
    const years = Number(values.years);
    if (own && !(years >= 1 && years <= 130))
        return { result: problem('Enter your estimate as 1 to 130 years') };
    const place = String(values.country ?? 'World');
    const column = tables[place]?.[SEXES.indexOf(String(values.sex ?? 'Both'))];
    if (!own && !column) return { result: problem('Choose a country and a sex from the lists') };
    const end =
        own || !column
            ? addMonths(birth, Math.round(years * 12))
            : new Date(asOf.getTime() + Math.round(yearsLeft(column, age) * YEAR) * DAY);
    const total = (end.getTime() - birth.getTime()) / DAY;
    const gap = end.getTime() - (clock ?? asOf.getTime());
    const time =
        clock === undefined ? '' : ` ${new Date(Math.abs(gap) % DAY).toISOString().slice(11, 19)}`;
    const percent = (daysLived / total) * 100;
    const lifetime = own ? years : total / YEAR;
    return {
        result: {
            value: `${plural(Math.floor(Math.abs(gap) / DAY), 'day')}${time} ${gap < 0 ? 'of bonus time' : 'left'}`,
            detail: own
                ? `${gap < 0 ? 'You are past' : 'Based on'} your own estimate of ${plural(years, 'year')}`
                : `Based on the UN average for people this age in ${place === 'World' ? 'the world' : place}. It is not a prediction for one person.`,
            rows: [
                ['Estimated date', dateText(end)],
                ['Life expectancy', `${rounded(lifetime)} years`],
                ['Days lived', daysLived.toLocaleString('en-GB')],
                ['Life so far', `${rounded(percent)}%`],
                ...(own
                    ? []
                    : ([
                          [
                              'Source',
                              'UN World Population Prospects 2024 (CC BY 3.0 IGO), year 2026',
                          ],
                      ] satisfies [string, string][])),
            ],
        },
        lived: {
            text: `${rounded(age)} of ${rounded(lifetime)} years`,
            percent: Math.min(100, percent),
        },
    };
}

export const SAMPLE_TABLES: LifeTables = {
    World: Array.from({ length: 3 }, () => AGES.map(() => 40)),
};
const about = (values: Values, clock?: number) =>
    lifeCountdown(values, SAMPLE_TABLES, clock).result;

console.assert(
    about({
        birth: '2000-02-29',
        asOf: '2026-01-01',
        estimate: 'My own',
        years: 81,
    }).rows?.[0]?.[1].replace(',', '') === 'Fri 28 Feb 2081',
    'a leap-day birthday ends on 28 February in other years',
);
console.assert(
    about({ birth: '2000-02-29', asOf: '2026-01-01', estimate: 'My own', years: 20 }).value ===
        '2,133 days of bonus time',
    'time after your own estimate is bonus time',
);
console.assert(
    about({ birth: '2000-01-01', estimate: 'My own', years: 30 }, Date.UTC(2029, 11, 30, 18))
        .value === '1 day 06:00:00 left',
    'the live clock counts to the start of the estimated date',
);
console.assert(
    yearsLeft([10, 20, ...AGES.slice(2).map(() => 0)], 0.5) === 15 &&
        yearsLeft([...AGES.slice(1).map(() => 0), 2], 110) === 2,
    'years left are read between two ages and stay at the last one after 100',
);
