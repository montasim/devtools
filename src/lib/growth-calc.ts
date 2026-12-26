import { fmt, plural, problem, short, type CalcResult } from '@/lib/calc-results';

type Values = Record<string, string | number | boolean | undefined>;

const numberIn = (value: Values[string]) => Number(String(value ?? '').replace(/,/g, '') || NaN);
const rateIn = (value: Values[string]) => (numberIn(value) || 0) / 100;
const share = (part: number) => `${fmt(part * 100)}%`;
const CHECKED_MONTHS = 120;
const CENT = 0.005;

const amountsLike = (...known: number[]) => {
    const digits = Math.max(...known.map((x) => (Number.isFinite(x) ? Math.abs(x) : 0))) < 1000;
    return (x: number) => {
        const rounded = Math.abs(x) < (digits ? CENT : 0.5) ? 0 : x;
        return Math.abs(x) >= 1e15 ? short(x) : fmt(rounded, digits ? 2 : 0);
    };
};

type Plan = { cash: number; revenue: number; expenses: number; growth: number; rise: number };
type CashMonth = { month: number; revenue: number; expenses: number; net: number; cash: number };

function cashMonths(plan: Plan): CashMonth[] {
    let { cash, revenue, expenses } = plan;
    return Array.from({ length: CHECKED_MONTHS }, (_, index) => {
        const net = revenue - expenses;
        cash += net;
        const month = { month: index + 1, revenue, expenses, net, cash };
        revenue *= 1 + plan.growth;
        expenses *= 1 + plan.rise;
        return month;
    });
}

const isShort = (cash: number, plan: Plan) =>
    cash < -1e-9 * Math.max(1, plan.cash, plan.revenue, plan.expenses);

const emptyMonth = (months: CashMonth[], plan: Plan) =>
    months.find(({ cash }) => isShort(cash, plan));

const profitMonth = (months: CashMonth[], plan: Plan) => {
    const month = months[months.findLastIndex(({ net }) => net < 0) + 1]?.month;
    const isOvertaken = month === 1 && plan.expenses > 0 && plan.rise > plan.growth;
    return isOvertaken ? undefined : month;
};

function coveredMonths(months: CashMonth[], profit: number | undefined) {
    if (profit) return profit === 1 ? 'Already' : `From month ${profit}`;
    if ((months[0]?.net ?? -1) < 0) return `Not within ${CHECKED_MONTHS} months`;
    const lossMonth = months.find(({ net }) => net < 0)?.month;
    return lossMonth ? `Until month ${lossMonth - 1}` : `For at least ${CHECKED_MONTHS} months`;
}

function neededGrowth(plan: Plan) {
    const lasts = (growth: number) => {
        const months = cashMonths({ ...plan, growth });
        return !emptyMonth(months, plan) && profitMonth(months, { ...plan, growth }) !== undefined;
    };
    if (!plan.revenue || !lasts(1)) return undefined;
    let [low, high] = [Math.round(plan.growth * 10_000), 10_000];
    while (high - low > 1) {
        const middle = Math.floor((low + high) / 2);
        if (lasts(middle / 10_000)) high = middle;
        else low = middle;
    }
    return high / 10_000;
}

function runway(v: Values): CalcResult {
    const plan: Plan = {
        cash: numberIn(v.cash),
        revenue: numberIn(v.revenue) || 0,
        expenses: numberIn(v.expenses),
        growth: rateIn(v.growth),
        rise: rateIn(v.expenseGrowth),
    };
    if (!(plan.cash >= 0 && plan.expenses >= 0 && plan.revenue >= 0))
        return problem('Cash, revenue and expenses can’t be below 0');
    const wanted = Math.round(numberIn(v.target) || 0);
    if (wanted > CHECKED_MONTHS || wanted < 0)
        return problem(`Plan for 1 to ${CHECKED_MONTHS} months of runway`);
    const amount = amountsLike(plan.cash, plan.revenue, plan.expenses);
    const months = cashMonths(plan);
    const empty = emptyMonth(months, plan);
    const profit = profitMonth(months, plan);
    const burn = plan.expenses - plan.revenue;
    const grows = plan.growth !== 0 || plan.rise !== 0;
    const lowest = months
        .slice(0, profit)
        .reduce((low, month) => (month.cash < low.cash ? month : low), {
            month: 0,
            cash: plan.cash,
        });
    const left = empty && empty.month - 1 + (empty.cash - empty.net) / -empty.net;

    const rows: [string, string][] = [
        burn > 0 ? ['Net burn this month', amount(burn)] : ['Left over this month', amount(-burn)],
    ];
    if (grows && burn > 0)
        rows.push([
            'Runway without growth',
            plural(Number((plan.cash / burn).toFixed(1)), 'month'),
        ]);
    rows.push(['Revenue covers expenses', coveredMonths(months, profit)]);
    if (empty) {
        if (profit !== undefined)
            rows.push(['Extra cash needed to get there', amount(Math.max(0, -lowest.cash))]);
        const growth = neededGrowth(plan);
        if (plan.revenue)
            rows.push([
                'Growth needed to never run out',
                empty.month === 1
                    ? 'Growth alone can’t fix it'
                    : growth === undefined
                      ? 'More than 100% a month'
                      : `${share(growth)} a month`,
            ]);
    } else if (lowest.month && profit)
        rows.push(['Lowest cash', `${amount(lowest.cash)} · month ${lowest.month}`]);

    if (wanted) {
        const least = months.slice(0, wanted).reduce((low, { cash }) => Math.min(low, cash), 0);
        const raise = isShort(least, plan) ? -least * (1 + rateIn(v.buffer)) : 0;
        rows.push([`To raise for ${plural(wanted, 'month')}`, raise ? amount(raise) : 'Nothing']);
        const sold = rateIn(v.dilution);
        if (raise && sold > 0 && sold < 1) {
            const post = raise / sold;
            rows.push(['Pre-money valuation needed', amount(post - raise)]);
            rows.push(['Post-money valuation needed', amount(post)]);
        }
    }
    const shown = months.slice(
        0,
        Math.min(
            CHECKED_MONTHS,
            Math.max(wanted, empty ? empty.month : Math.max(12, (profit ?? 0) + 3)),
        ),
    );
    return {
        value:
            left !== undefined
                ? `${plural(Number(left.toFixed(1)), 'month')} left`
                : profit === undefined
                  ? `Over ${CHECKED_MONTHS} months left`
                  : 'The cash doesn’t run out',
        detail: empty
            ? `The cash runs out in month ${empty.month}`
            : `Worked out for ${CHECKED_MONTHS} months`,
        rows,
        chart: {
            title: 'Cash month by month',
            across: 'Month',
            up: 'Cash',
            points: [
                ['0', plan.cash],
                ...shown.map(({ month, cash }) => [String(month), cash] as const),
            ],
        },
        table: {
            columns: ['Month', 'Revenue', 'Expenses', 'Net', 'Cash left'],
            rows: shown.map(({ month, revenue, expenses, net, cash }) => [
                String(month),
                ...[revenue, expenses, net, cash].map(amount),
            ]),
        },
    };
}

const UNCAPPED_YEARS = 5;

function unitEconomics(v: Values): CalcResult {
    const revenue = numberIn(v.arpa);
    const margin = numberIn(v.margin) / 100;
    const churn = numberIn(v.churn) / 100;
    const isTotal = v.costFrom === 'Total spend';
    const cost = isTotal ? numberIn(v.spend) / numberIn(v.customers) : numberIn(v.cac);
    if (isTotal && !(numberIn(v.customers) > 0)) return problem('Enter at least one new customer');
    if (!(cost > 0)) return problem('The cost to win a customer must be more than 0');
    if (!(margin >= 0 && margin <= 1 && churn >= 0 && churn <= 1))
        return problem('Gross margin and churn must be from 0% to 100%');
    const profit = revenue * margin;
    if (!(profit >= 0)) return problem('Monthly revenue can’t be below 0');
    const years = numberIn(v.cap) || (churn ? 0 : UNCAPPED_YEARS);
    const stay = 1 - churn;
    const earnedBy = (months: number) =>
        churn ? (profit * (1 - stay ** months)) / churn : profit * months;
    const lifetime = years ? earnedBy(years * 12) : profit / churn;
    const amount = amountsLike(revenue, cost);

    const paysBack = () => {
        if (!(profit > 0) || cost * churn >= profit)
            return cost <= profit ? cost / profit : undefined;
        if (!churn) return cost / profit;
        const whole = Math.floor(Math.log(1 - (cost * churn) / profit) / Math.log(stay) + 1e-9);
        return whole + (cost - earnedBy(whole)) / (profit * stay ** whole);
    };
    const back = paysBack();
    const months = (x: number | undefined) =>
        x === undefined
            ? 'Never'
            : x >= 1200
              ? 'After more than 100 years'
              : `After ${plural(Number(x.toFixed(1)), 'month')}`;
    const kept = lifetime - cost;
    const shown = back === undefined || back > 80 ? 36 : Math.max(12, Math.ceil(back * 1.5));
    const steps = Array.from({ length: shown + 1 }, (_, month) => ({
        month,
        stay: stay ** month,
        earned: earnedBy(month),
    }));
    return {
        value: `${fmt(lifetime / cost)}× back`,
        detail: `${amount(lifetime)} earned · ${amount(cost)} spent`,
        rows: [
            ['Lifetime profit from a customer (LTV)', amount(lifetime)],
            ['Cost to win a customer (CAC)', amount(cost)],
            [
                kept < 0
                    ? `Lost on each customer${years ? ` within ${plural(years, 'year')}` : ''}`
                    : 'Kept from each customer',
                amount(Math.abs(kept)),
            ],
            ['Monthly profit from a customer', amount(profit)],
            [
                'Average time a customer stays',
                churn ? plural(Number((1 / churn).toFixed(1)), 'month') : 'Nobody leaves',
            ],
            ...(years ? ([['Time counted', plural(years, 'year')]] as [string, string][]) : []),
            ['Pays back, counting people who leave', months(back)],
            ['Pays back, if nobody leaves', months(profit > 0 ? cost / profit : undefined)],
            ['Most to spend for 3× back', amount(lifetime / 3)],
        ],
        chart: {
            title: 'Profit from one customer after the cost to win them',
            across: 'Month',
            up: 'Profit',
            points: steps.map(({ month, earned }) => [String(month), earned - cost] as const),
        },
        table: {
            columns: ['Month', 'Customers still here', 'Earned so far', 'After the cost'],
            rows: steps
                .slice(1)
                .map(({ month, stay: part, earned }) => [
                    String(month),
                    share(part),
                    amount(earned),
                    amount(earned - cost),
                ]),
        },
    };
}

const LONGEST = 600;

export function subscriptionForecast(v: Values): CalcResult {
    const start = numberIn(v.mrr);
    const months = Math.ceil(numberIn(v.months));
    const churn = rateIn(v.churn);
    const isRate = v.model === 'Subscriptions by growth rate';
    const each = isRate
        ? 0
        : v.model === 'Subscriptions by signups'
          ? numberIn(v.signups) * rateIn(v.conversion) * numberIn(v.plan)
          : numberIn(v.added);
    const rate = isRate ? rateIn(v.gained) : 0;
    if (!(start >= 0 && each >= 0 && rate >= 0))
        return problem('Revenue and growth can’t be below 0');
    if (!(months >= 1)) return problem('Enter at least one month');
    if (churn < 0 || churn > 1) return problem('Churn must be from 0% to 100%');
    const goal = numberIn(v.goal) || 0;
    const step = (now: number) => ({ added: now * rate + each, lost: now * churn });
    let now = start;
    const all = Array.from({ length: Math.max(months, goal ? LONGEST : 0) }, (_, index) => {
        const { added, lost } = step(now);
        now += added - lost;
        return { month: index + 1, added, lost, now };
    });
    const shown = all.slice(0, months);
    const last = shown.at(-1)?.now ?? start;
    const sum = (pick: (one: (typeof all)[number]) => number) =>
        shown.reduce((total, one) => total + pick(one), 0);
    const amount = amountsLike(start, each, last);
    const ceiling = !isRate && churn ? each / churn : undefined;
    const near = goal * (1 - 1e-9);
    const reached = all.find((one) => one.now >= near)?.month;
    const reachable =
        ceiling === undefined
            ? (start > 0 && rate > churn) || each > 0
            : ceiling > goal || (churn === 1 && ceiling >= near);
    const rows: [string, string][] = [
        ['Last month × 12', amount(last * 12)],
        ['Revenue in all', amount(sum((one) => one.now))],
        ['Added in all', amount(sum(({ added }) => added))],
        ['Lost in all', amount(sum(({ lost }) => lost))],
    ];
    if (ceiling !== undefined) rows.push(['Levels off at', amount(ceiling)]);
    if (goal) {
        rows.push([
            `Reaches ${amount(goal)}`,
            start >= near
                ? 'Already'
                : !reachable
                  ? 'Never at this pace'
                  : reached
                    ? `In month ${reached}`
                    : `Not within ${LONGEST} months`,
        ]);
        const worth = rateIn(v.conversion) * numberIn(v.plan);
        if (v.model === 'Subscriptions by signups' && worth > 0) {
            const stay = 1 - churn;
            const weight = churn ? (1 - stay ** months) / churn : months;
            const needed = Math.max(0, (goal - start * stay ** months) / weight / worth);
            rows.push([
                `Signups a month to get there by month ${months}`,
                fmt(Math.ceil(needed - 1e-9), 0),
            ]);
        }
    }
    return {
        value: amount(last),
        detail: `Monthly recurring revenue after ${plural(months, 'month')}`,
        rows,
        chart: {
            title: 'Recurring revenue month by month',
            across: 'Month',
            up: 'Recurring revenue',
            points: [['0', start], ...shown.map((one) => [String(one.month), one.now] as const)],
        },
        table: {
            columns: ['Month', 'Added', 'Lost', 'Recurring revenue'],
            rows: shown.map((one) => [
                String(one.month),
                amount(one.added),
                amount(one.lost),
                amount(one.now),
            ]),
        },
    };
}

export const GROWTH_CALCS: Record<string, (values: Values) => CalcResult> = {
    'runway-calculator': runway,
    'unit-economics-calculator': unitEconomics,
};
