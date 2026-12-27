import { fmt, plural, problem, type CalcResult } from '@/lib/calc-results';
import { amountIn } from '@/lib/startup-calc';

type Values = Record<string, string | number | boolean | undefined>;

type Holder = {
    name: string;
    before: number;
    shares: number;
    preference: number;
    rank: number;
    participates: boolean;
    limit: number;
};
type Convertible = {
    name: string;
    amount: number;
    cap: number;
    price: number;
    isNote: boolean;
};
type Round = { pre: number; raise: number; pool: number };

const MOST_LINES = 50;
const CHART_STEPS = 40;
const EVEN = 1e-9;

const numberIn = (value: Values[string]) => Number(String(value ?? '').replace(/,/g, '') || NaN);
const share = (part: number) => `${fmt(part * 100)}%`;
const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
const cash = (amount: number) => fmt(amount, amount < 1000 ? 2 : 0);
const priceText = (price: number) =>
    price.toLocaleString('en-GB', { maximumSignificantDigits: price < 1 ? 4 : 5 });

class LineProblem extends Error {}

type Line = { at: number; name: string; first: string; rest: string[] };

function linesIn(value: Values[string], like: string): Line[] {
    const lines = String(value ?? '')
        .split('\n')
        .map((text, index) => ({ text: text.trim(), at: index + 1 }))
        .filter(({ text }) => text);
    if (lines.length > MOST_LINES) throw new LineProblem(`Enter up to ${MOST_LINES} lines`);
    return lines.map(({ text, at }) => {
        const [, name = '', rest = ''] = /^(.*):([^:]*)$/.exec(text) ?? [];
        const [first = '', ...others] = rest
            .split(/,(?!\d{3}(?!\d))|;/)
            .map((part) => part.trim())
            .filter(Boolean);
        if (!name.trim() || !first) throw new LineProblem(`Line ${at}: write it like ${like}`);
        return { at, name: name.trim(), first, rest: others };
    });
}

const amountAfter = (word: string, text: string) => {
    const match = new RegExp(`^(?:${word})\\s+(\\S+(?:\\s+(?:k|mn?|bn?))?)$`, 'i').exec(text);
    return match?.[1] ? amountIn(match[1].replace(/\s+/g, '')) : undefined;
};
const percentWith = (word: string, text: string) => {
    const match = new RegExp(
        `^(?:(\\d+(?:\\.\\d+)?)\\s*%\\s*(?:${word})|(?:${word})\\s*(\\d+(?:\\.\\d+)?)\\s*%)$`,
        'i',
    ).exec(text);
    return match ? Number(match[1] ?? match[2]) / 100 : undefined;
};
const timesIn = (text: string) => {
    const match = /^(\d+(?:\.\d+)?)\s*[x×]$/i.exec(text);
    return match ? Number(match[1]) : undefined;
};

const unread = (line: Line, term: string) =>
    new LineProblem(`Line ${line.at}: “${term}” can’t be read`);

function readOwners(value: Values[string]): Holder[] {
    return linesIn(value, 'Founders: 8M').map((line, index) => {
        const shares = Math.floor(amountIn(line.first.replace(/\s*shares?$/i, '')));
        if (!(shares > 0) || line.first.includes('%'))
            throw new LineProblem(`Line ${line.at}: write a number of shares, like Founders: 8M`);
        let paid = 0;
        let times: number | undefined;
        let limit: number | undefined;
        let isParticipating = false;
        for (const term of line.rest) {
            const given = amountAfter('paid|invested', term);
            const most = /^up to\s+/i.test(term)
                ? timesIn(term.replace(/^up to\s+/i, ''))
                : undefined;
            if (given !== undefined && given > 0) paid = given;
            else if (most) {
                limit = most;
                isParticipating = true;
            } else if (timesIn(term) !== undefined) times = timesIn(term);
            else if (/^participating$/i.test(term)) isParticipating = true;
            else throw unread(line, term);
        }
        if (!paid && (times !== undefined || isParticipating))
            throw new LineProblem(`Line ${line.at}: add what they paid, like paid 2M`);
        if (limit !== undefined && limit < (times ?? 1))
            throw new LineProblem(`Line ${line.at}: the limit is under the money they get back`);
        return {
            name: line.name,
            before: shares,
            shares,
            preference: paid * (times ?? 1),
            rank: paid ? index + 1 : 0,
            participates: isParticipating,
            limit: limit === undefined ? Infinity : limit * paid,
        };
    });
}

function readConvertibles(value: Values[string]): Convertible[] {
    return linesIn(value, 'Angel: 200K, cap 4M').map((line) => {
        const principal = amountIn(line.first);
        if (!(principal > 0) || line.first.includes('%'))
            throw new LineProblem(
                `Line ${line.at}: write the money paid, like Angel: 200K, cap 4M`,
            );
        let cap: number | undefined;
        let discount = 0;
        let interest: number | undefined;
        let years: number | undefined;
        for (const term of line.rest) {
            const top = amountAfter('cap', term);
            const off = percentWith('discount|off', term);
            const rate = percentWith('interest', term);
            const [, long, unit = ''] = /^(\d+(?:\.\d+)?)\s*(months?|years?)$/i.exec(term) ?? [];
            if (top !== undefined && top > 0) cap = top;
            else if (off !== undefined && off < 1) discount = off;
            else if (rate !== undefined) interest = rate;
            else if (long) years = Number(long) / (/^m/i.test(unit) ? 12 : 1);
            else throw unread(line, term);
        }
        if ((interest === undefined) !== (years === undefined))
            throw new LineProblem(
                `Line ${line.at}: interest needs a time too, like 6% interest, 18 months`,
            );
        const amount = principal * (1 + (interest ?? 0) * (years ?? 0));
        if (cap !== undefined && amount >= cap)
            throw new LineProblem(`Line ${line.at}: the cap must be more than the money paid`);
        return {
            name: line.name,
            amount,
            cap: cap ?? Infinity,
            price: 1 - discount,
            isNote: interest !== undefined,
        };
    });
}

export function convertAt(base: number, convertibles: Convertible[], perMoney: number) {
    const atPrice = convertibles.map(({ amount, price }) => (amount / price) * perMoney);
    const atCap = convertibles.map(({ amount, cap }) => amount / cap);
    const capped = new Set<number>();
    for (;;) {
        const taken = sum([...capped].map((at) => atCap[at] ?? 0));
        if (taken >= 1 - EVEN) return undefined;
        const fixed = sum(atPrice.filter((_, at) => !capped.has(at)));
        const total = (base + fixed) / (1 - taken);
        const more = atCap.findIndex(
            (part, at) => !capped.has(at) && part * total > (atPrice[at] ?? 0) * (1 + EVEN),
        );
        if (more < 0)
            return {
                total,
                shares: atPrice.map((shares, at) =>
                    capped.has(at) ? (atCap[at] ?? 0) * total : shares,
                ),
            };
        capped.add(more);
    }
}

type Priced = {
    total: number;
    shares: number[];
    sold?: { added: number; price: number; shares: number };
};

const unpriced = (converted: ReturnType<typeof convertAt>): Priced | undefined => converted;

export function priceRound(
    base: number,
    unused: number,
    convertibles: Convertible[],
    { pre, raise, pool }: Round,
): Priced | undefined {
    let perMoney = 0;
    for (let step = 0; step < 20_000; step += 1) {
        const converted = convertAt(base, convertibles, perMoney);
        if (!converted) return undefined;
        const added = Math.max(0, pool * (pre + raise) * perMoney - unused);
        const next = (converted.total + added) / pre;
        if (!Number.isFinite(next) || next * raise > 1e6 * base * (1 + raise / pre))
            return undefined;
        if (Math.abs(next - perMoney) <= next * 1e-14)
            return { ...converted, sold: { added, price: 1 / next, shares: raise * next } };
        perMoney = next;
    }
    return undefined;
}

const paidAt = (holder: Holder, perShare: number) => {
    const asCommon = holder.shares * perShare;
    if (!holder.preference) return asCommon;
    if (!holder.participates) return Math.max(holder.preference, asCommon);
    return Math.max(asCommon, Math.min(holder.limit, holder.preference + asCommon));
};

export function splitSale(holders: Holder[], money: number, isStacked: boolean) {
    const owed = sum(holders.map(({ preference }) => preference));
    if (money <= owed) {
        const ranks = isStacked
            ? [...new Set(holders.map(({ rank }) => rank))].sort((a, b) => b - a)
            : [undefined];
        const paid = holders.map(() => 0);
        let left = money;
        for (const rank of ranks) {
            const isNext = (holder: Holder) => rank === undefined || holder.rank === rank;
            const due = sum(holders.filter(isNext).map(({ preference }) => preference));
            const part = due > 0 ? Math.min(1, left / due) : 0;
            holders.forEach((holder, at) => {
                if (isNext(holder)) paid[at] = holder.preference * part;
            });
            left -= due * part;
        }
        return { paid, perShare: 0 };
    }
    let low = 0;
    let high = money / Math.min(...holders.map(({ shares }) => shares).filter(Boolean));
    for (let step = 0; step < 200; step += 1) {
        const middle = (low + high) / 2;
        if (sum(holders.map((holder) => paidAt(holder, middle))) > money) high = middle;
        else low = middle;
    }
    return { paid: holders.map((holder) => paidAt(holder, low)), perShare: low };
}

function saleBeforeRound(
    owners: Holder[],
    convertibles: Convertible[],
    money: number,
    isStacked: boolean,
) {
    const base = sum(owners.map(({ shares }) => shares));
    const top = owners.length + 1;
    const order = convertibles
        .map((_, at) => at)
        .sort((a, b) => (convertibles[a]?.cap ?? 0) - (convertibles[b]?.cap ?? 0));
    const held = new Set<number>();
    const holdersWith = (converted: Set<number>) => {
        const parts = convertibles.map(({ amount, cap }, at) =>
            converted.has(at) ? amount / cap : 0,
        );
        const total = base / (1 - sum(parts));
        return [
            ...owners,
            ...convertibles.map(({ name, amount, isNote }, at) => ({
                name,
                before: 0,
                shares: (parts[at] ?? 0) * total,
                preference: converted.has(at) ? 0 : amount,
                rank: isNote ? top + 1 : top,
                participates: false,
                limit: Infinity,
            })),
        ];
    };
    let result = splitSale(holdersWith(held), money, isStacked);
    for (const at of order) {
        const wider = new Set([...held, at]);
        if (sum([...wider].map((one) => atCapOf(convertibles[one]))) >= 1 - EVEN) break;
        const next = splitSale(holdersWith(wider), money, isStacked);
        if ((next.paid[owners.length + at] ?? 0) <= (convertibles[at]?.amount ?? 0) * (1 + EVEN))
            break;
        held.add(at);
        result = next;
    }
    return result;
}

const atCapOf = (one: Convertible | undefined) => (one ? one.amount / one.cap : 0);

const TERMS = {
    back: 'Money back, or their share',
    both: 'Money back and their share',
    limited: 'Both, up to a limit',
} as const;

function work(v: Values): CalcResult {
    const owners = readOwners(v.owners);
    if (!owners.length) return problem('Write one owner on each line, like Founders: 8M');
    const unused = Math.floor(numberIn(v.unused) || 0);
    const convertibles = readConvertibles(v.convertibles);
    const pre = numberIn(v.pre);
    const raise = numberIn(v.raise);
    const pool = (numberIn(v.pool) || 0) / 100;
    const round = pre > 0 ? { pre, raise, pool } : undefined;
    if (round && !(raise > 0)) return problem('Enter the new money');
    const base = sum(owners.map(({ shares }) => shares)) + unused;
    const names = new Set(['New investors', 'Unused option pool']);
    for (const { name } of [...owners, ...convertibles]) {
        if (names.has(name)) return problem(`The name “${name}” is used twice: write another one`);
        names.add(name);
    }
    const uncapped = convertibles.find(({ cap }) => cap === Infinity);
    if (!round && uncapped)
        return problem(`“${uncapped.name}” has no cap, so its shares depend on the next round`);

    const priced = round
        ? priceRound(base, unused, convertibles, round)
        : unpriced(convertAt(base, convertibles, 0));
    if (!priced)
        return problem(
            round
                ? 'The SAFEs, notes and option pool take more than this valuation leaves'
                : 'The SAFEs and notes would own the whole company',
        );
    const { sold } = priced;
    const added = Math.floor(sold?.added ?? 0);
    const terms = String(v.terms ?? TERMS.back);
    const times = numberIn(v.times) || 1;
    const most = numberIn(v.limit) || Infinity;
    if (round && numberIn(v.sale) > 0 && terms === TERMS.limited && most < times)
        return problem('The limit is under the money they get back');
    const holders: Holder[] = [
        ...owners,
        ...convertibles.map(({ name, amount }, at) => ({
            name,
            before: 0,
            shares: Math.floor((priced.shares[at] ?? 0) + 1e-6),
            preference: amount,
            rank: owners.length + 1,
            participates: false,
            limit: Infinity,
        })),
        ...(round && sold
            ? [
                  {
                      name: 'New investors',
                      before: 0,
                      shares: Math.floor(sold.shares + 1e-6),
                      preference: round.raise * times,
                      rank: owners.length + 3,
                      participates: terms !== TERMS.back,
                      limit: terms === TERMS.limited ? most * round.raise : Infinity,
                  },
              ]
            : []),
    ];
    const poolAfter = unused + added;
    const total = sum(holders.map(({ shares }) => shares)) + poolAfter;

    const money = numberIn(v.sale);
    const isStacked = v.order === 'Newest first';
    const sell = (amount: number) =>
        round
            ? splitSale(holders, amount, isStacked)
            : saleBeforeRound(owners, convertibles, amount, isStacked);
    const sale = money > 0 ? sell(money) : undefined;
    const [first] = holders;
    const stake = (first?.shares ?? 0) / total;
    const rows: [string, string][] = [];
    if (round && sold) {
        rows.push(
            ['Price of a new share', priceText(sold.price)],
            ['Post-money valuation', fmt(round.pre + round.raise, 0)],
        );
        if (convertibles.length)
            rows.push([
                'SAFEs and notes own before the new money',
                share(sum(priced.shares) / priced.total),
            ]);
        if (added)
            rows.push(
                ['Added to the option pool', plural(added, 'share')],
                ['Valuation without the bigger pool', fmt(round.pre - sold.added * sold.price, 0)],
            );
    }
    rows.push(['All shares', fmt(total)]);
    if (sale && first) {
        rows.push([
            'One ordinary share is worth',
            sale.perShare ? priceText(sale.perShare) : 'Nothing',
        ]);
        rows.push(['Share of the sale for the first owner', share((sale.paid[0] ?? 0) / money)]);
    }
    const poolRow =
        poolAfter || unused
            ? [
                  [
                      'Unused option pool',
                      fmt(unused),
                      share(unused / base),
                      fmt(poolAfter),
                      share(poolAfter / total),
                      ...(sale ? ['0', '0%'] : []),
                  ],
              ]
            : [];
    return {
        value: `${first?.name ?? ''}: ${share(stake)}`,
        detail: sale
            ? `${cash(sale.paid[0] ?? 0)} from a sale at ${fmt(money, 0)}`
            : `${share((first?.before ?? 0) / base)} before the round`,
        rows,
        table: {
            columns: [
                'Owner',
                'Shares before',
                'Owned before',
                'Shares after',
                'Owned after',
                ...(sale ? ['From the sale', 'Part of the sale'] : []),
            ],
            rows: [
                ...holders.map((holder, at) => [
                    holder.name,
                    fmt(holder.before),
                    share(holder.before / base),
                    fmt(holder.shares),
                    share(holder.shares / total),
                    ...(sale
                        ? [cash(sale.paid[at] ?? 0), share((sale.paid[at] ?? 0) / money)]
                        : []),
                ]),
                ...poolRow,
            ],
        },
        ...(sale && first
            ? {
                  chart: {
                      title: `What ${first.name} gets at each sale price`,
                      across: 'Sale price',
                      up: 'From the sale',
                      points: Array.from({ length: CHART_STEPS + 1 }, (_, at) => {
                          const amount = (money * 2 * at) / CHART_STEPS;
                          return [
                              amount.toLocaleString('en', {
                                  notation: 'compact',
                                  maximumSignificantDigits: 3,
                              }),
                              amount ? (sell(amount).paid[0] ?? 0) : 0,
                          ] as const;
                      }),
                  },
              }
            : {}),
    };
}

export function capTable(v: Values): CalcResult {
    try {
        return work(v);
    } catch (error) {
        if (error instanceof LineProblem) return problem(error.message);
        throw error;
    }
}
