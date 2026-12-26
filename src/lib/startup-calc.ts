import { capTable } from '@/lib/cap-table';
import {
    addMonths,
    checkDates,
    date,
    dateText,
    fmt,
    orNow,
    partsOf,
    plural,
    problem,
    type CalcResult,
} from '@/lib/calc-results';

type Values = Record<string, string | number | boolean | undefined>;

const numberIn = (value: Values[string]) => Number(String(value ?? '').replace(/,/g, '') || NaN);
const share = (part: number) => `${fmt(part * 100)}%`;

const STEPS: Record<string, number> = { Month: 1, Quarter: 3, Year: 12 };

function vestingSchedule(v: Values): CalcResult {
    const isLeaving = String(v.leave ?? '').trim() !== '';
    const dates = { ...v, asOf: orNow(v.asOf, 10) };
    const wrong = checkDates(dates, {
        start: 'Start date',
        asOf: 'As of',
        ...(isLeaving ? { leave: 'Leaving date' } : {}),
    });
    if (wrong) return wrong;
    const shares = numberIn(v.shares);
    const months = Math.round(numberIn(v.years) * 12);
    const cliff = Math.round(numberIn(v.cliff) || 0);
    const step = STEPS[String(v.every)] ?? 1;
    if (!Number.isInteger(shares) || shares < 1) return problem('Enter whole shares');
    if (!(months > 0)) return problem('Enter at least one month of vesting');
    if (cliff > months) return problem('The cliff is longer than the whole vesting time');
    const start = date(v.start);
    const leaves = isLeaving ? date(v.leave) : undefined;
    const asOf = date(dates.asOf);
    if (leaves && leaves < start) return problem('The leaving date is before the start date');

    const ends = [
        ...Array.from({ length: Math.ceil(months / step) - 1 }, (_, index) => (index + 1) * step),
        months,
    ];
    const totalAt = (month: number) => Math.floor((shares * month) / months);
    const waiting = ends.filter((month) => month <= cliff);
    const blocks = [
        ...(waiting.length ? [{ month: cliff, total: totalAt(waiting.at(-1) ?? 0) }] : []),
        ...ends.filter((month) => month > cliff).map((month) => ({ month, total: totalAt(month) })),
    ].map((block, index, all) => ({
        when: addMonths(start, block.month),
        total: block.total,
        vests: block.total - (all[index - 1]?.total ?? 0),
    }));
    const vestedOn = (day: Date) => blocks.filter(({ when }) => when <= day).at(-1)?.total ?? 0;

    const until = leaves && leaves < asOf ? leaves : asOf;
    const atLeaving = leaves ? vestedOn(leaves) : 0;
    const extra = leaves
        ? Math.floor(((shares - atLeaving) * (numberIn(v.acceleration) || 0)) / 100 + 1e-6)
        : 0;
    const hasLeft = leaves !== undefined && leaves <= asOf;
    const vested = vestedOn(until) + (hasLeft ? extra : 0);
    const next = blocks.find(
        ({ when, vests }) => vests > 0 && when > until && (!leaves || when <= leaves),
    );
    const rows: [string, string][] = [['As of', dateText(asOf)]];
    if (!hasLeft) rows.push(['Not vested yet', plural(shares - vested, 'share')]);
    if (!hasLeft && next)
        rows.push(['Next vesting', `${dateText(next.when)} · ${plural(next.vests, 'share')}`]);
    if (cliff) rows.push(['End of the cliff', dateText(addMonths(start, cliff))]);
    if (leaves) {
        rows.push(['Vested when leaving', plural(atLeaving + extra, 'share')]);
        if (extra) rows.push(['Vested early on leaving', plural(extra, 'share')]);
        rows.push(['Lost on leaving', plural(shares - atLeaving - extra, 'share')]);
    } else rows.push(['Fully vested', dateText(addMonths(start, months))]);
    const kept = blocks.filter(({ when }) => !leaves || when <= leaves);
    return {
        value: `${fmt(vested)} vested`,
        detail: `${share(vested / shares)} of ${plural(shares, 'share')}`,
        rows,
        table: {
            columns: ['Date', 'Vests', 'Vested in all', 'Share of the grant'],
            rows: [
                ...kept.map(({ when, vests, total }) => [
                    dateText(when),
                    fmt(vests),
                    fmt(total),
                    share(total / shares),
                ]),
                ...(leaves && extra
                    ? [
                          [
                              dateText(leaves),
                              fmt(extra),
                              fmt(atLeaving + extra),
                              share((atLeaving + extra) / shares),
                          ],
                      ]
                    : []),
            ],
        },
    };
}

const SIZES: Record<string, number> = { k: 1e3, m: 1e6, mn: 1e6, b: 1e9, bn: 1e9 };

export function amountIn(text: string) {
    const match = /^[^\d\s.,(−-]{0,3}([\d,]*\.?\d+)\s*(k|mn?|bn?)?%?$/i.exec(text);
    if (!match) return NaN;
    return Number(match[1]?.replace(/,/g, '')) * (SIZES[match[2]?.toLowerCase() ?? ''] ?? 1);
}

const DECIMAL_COMMA = /(?<![\d.,])\d{1,3},\d{1,2}\s*(?:k|mn?|bn?)\b/i;

const CROWDED = /\d,\d{3},\d/;

const roundParts = (line: string, at: number) => {
    const [, name = '', rest = line] = /^(.*):([^:]*)$/.exec(line) ?? [];
    const amounts = partsOf(rest.replace(/(\d)\s+(k|mn?|bn?|%)(?=[\s,;]|$)/gi, '$1$2')).map(
        (part, place) => (place < 2 && part.endsWith('%') ? NaN : amountIn(part)),
    );
    return {
        name: name.trim() || `Round ${at + 1}`,
        amounts,
        hasDecimalComma: DECIMAL_COMMA.test(rest),
        isCrowded: CROWDED.test(rest),
    };
};

function fundingRounds(v: Values): CalcResult {
    const isPost = v.valuation === 'Post-money';
    const first = numberIn(v.stake) / 100;
    if (!(first > 0 && first <= 1)) return problem('Your stake must be over 0% and up to 100%');
    const lines = String(v.rounds ?? '')
        .split('\n')
        .map((line, index) => ({ line, number: index + 1 }))
        .filter(({ line }) => line.trim());
    let stake = first;
    let raisedInAll = 0;
    let worth = 0;
    let lastCost = 0;
    let lastRaised = 0;
    let before = first;
    const rows: string[][] = [];
    for (const [at, { line, number }] of lines.entries()) {
        const { name, amounts, hasDecimalComma, isCrowded } = roundParts(line, at);
        if (hasDecimalComma)
            return problem(`Line ${number}: write decimals with a point, like 1.5M`);
        const [raised = NaN, valuation = NaN, pool = 0] = amounts;
        const post = isPost ? valuation : valuation + raised;
        const investors = raised / post;
        const isLost = amounts.length > 3 || !(post > raised) || investors + pool / 100 >= 1;
        if (isCrowded && isLost)
            return problem(
                `Line ${number}: put a space after the comma between two amounts, like Seed: 500,000, 4M`,
            );
        if (amounts.length < 2 || amounts.length > 3 || amounts.some((x) => !(x >= 0)))
            return problem(
                `Line ${number}: write the money raised, then the valuation, like Seed: 1M, 4M`,
            );
        if (!(raised > 0) || !(post > raised))
            return problem(`Line ${number}: the valuation must be more than the money raised`);
        if (investors + pool / 100 >= 1)
            return problem(`Line ${number}: investors and the new pool would take everything`);
        before = stake;
        lastCost = stake * (raised + (pool / 100) * post);
        stake *= 1 - investors - pool / 100;
        lastRaised = raised;
        raisedInAll += raised;
        worth = stake * post;
        rows.push([
            name,
            share(stake),
            fmt(worth, 0),
            fmt(raised),
            fmt(post - raised),
            fmt(post),
            share(investors),
            pool ? `${fmt(pool)}%` : '0%',
        ]);
    }
    if (!rows.length)
        return problem('Write one round on each line, like Seed: 1M, 4M: money raised, valuation');
    return {
        value: `${share(stake)} left`,
        detail: `${share(first)} at the start · ${plural(rows.length, 'round')}`,
        rows: [
            ['Worth at the last round’s price', fmt(worth, 0)],
            ['Money raised in all', fmt(raisedInAll)],
            [
                `Cost to keep ${share(before)} in the last round`,
                lastCost > lastRaised * (1 + 1e-9)
                    ? `Not possible: the whole round is ${fmt(lastRaised, 0)}`
                    : fmt(lastCost, 0),
            ],
        ],
        table: {
            columns: [
                'Funding round',
                'Your stake',
                'Worth',
                'Raised',
                'Pre-money',
                'Post-money',
                'New investors',
                'New pool',
            ],
            rows,
        },
    };
}

export const STARTUP_CALCS: Record<string, (values: Values) => CalcResult> = {
    'vesting-schedule': vestingSchedule,
    'funding-round-calculator': fundingRounds,
    'cap-table-calculator': capTable,
};
