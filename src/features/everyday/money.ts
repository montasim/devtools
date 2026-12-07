import { choose, num, type UtilitySetting, type UtilityValues } from './specs';
import { amount, displayNumber, n, percent, result, s } from './result';

const principal = num('principal', 'Starting amount', 1000, 0);
const annual = num('rate', 'Annual rate (%)', 5, 0, 100);
const growth = num('rate', 'Annual rate (%)', 5, -99, 100);
const years = num('years', 'Years', 5, 0, 100);
const deposits = num('deposit', 'Monthly contribution', 100, 0);
const term = num('months', 'Term (months)', 12, 1, 1200, 1);
const price = num('price', 'Price', 100, 0);
const tip = num('tip', 'Tip (%)', 15, 0, 1000);
const persons = num('people', 'People', 2, 1, 10000, 1);
const loan = [num('principal', 'Loan amount', 10000, 0), annual, term];
const bill = [num('price', 'Bill amount', 100, 0), tip, persons];
const packUnits = [
    'Pieces',
    'Grams',
    'Kilograms',
    'Millilitres',
    'Litres',
    'Ounces (weight)',
    'Pounds',
    'US fluid ounces',
];
const payPeriods = ['Hourly', 'Weekly', 'Monthly', 'Annual'];
export const moneyFields = {
    compound: [
        principal,
        growth,
        years,
        deposits,
        choose('frequency', 'Compound frequency', ['Monthly', 'Quarterly', 'Annually', 'Daily']),
    ],
    cagr: [
        num('principal', 'Starting value', 100, 0.01),
        num('end', 'Ending value', 121, 0),
        num('years', 'Years', 2, 0.01, 100),
    ],
    loan,
    emi: loan,
    mortgage: [
        num('price', 'Home price', 125000, 0),
        num('down', 'Down payment', 25000, 0),
        num('rate', 'Annual rate (%)', 4, 0, 100),
        num('years', 'Term (years)', 30, 1, 100, 1),
        num('tax', 'Annual property tax', 0, 0),
        num('insurance', 'Annual insurance', 0, 0),
    ],
    discount: [
        price,
        num('discount', 'First discount (%)', 20, 0, 100),
        num('second', 'Second discount (%)', 10, 0, 100),
    ],
    tip: bill,
    'split-bill': bill,
    'simple-interest': [principal, growth, years],
    sip: [
        deposits,
        growth,
        years,
        choose('when', 'Contribution timing', ['End of month', 'Start of month']),
    ],
    inflation: [price, growth, years],
    'savings-goal': [
        num('target', 'Target', 10000, 0.01),
        principal,
        deposits,
        annual,
        num('years', 'Years to reach target', 5, 0.01, 100),
    ],
    'rule-of-72': [num('rate', 'Annual growth (%)', 6, 0.01, 100)],
    'unit-price': [
        num('a', 'Price A', 3.5, 0),
        num('qa', 'Quantity A', 500, 0.000001),
        choose('ua', 'Unit A', packUnits, 'Grams'),
        num('b', 'Price B', 6, 0),
        num('qb', 'Quantity B', 1, 0.000001),
        choose('ub', 'Unit B', packUnits, 'Kilograms'),
    ],
    'sales-tax': [
        price,
        num('rate', 'Tax rate (%)', 10, 0, 1000),
        choose('mode', 'Calculation', ['Add tax', 'Remove included tax']),
    ],
    salary: [
        num('pay', 'Pay', 25, 0),
        choose('period', 'Pay period', payPeriods),
        num('hours', 'Hours per week', 40, 0.01, 168),
        num('weeks', 'Paid weeks per year', 52, 0.01, 53),
    ],
    roi: [
        num('principal', 'Total invested', 1000, 0.01),
        num('end', 'Final value', 1250, 0),
        num('years', 'Years', 2, 0.01, 100),
    ],
    freelance: [
        num('income', 'Annual take-home goal', 60000, 0),
        num('cost', 'Annual business expenses', 5000, 0),
        num('rate', 'Estimated tax (%)', 20, 0, 99),
        num('weeks', 'Working weeks per year', 46, 1, 53),
        num('hours', 'Billable hours a week', 25, 0.01, 168),
        num('day', 'Billable hours a day', 6, 0.01, 24),
    ],
} satisfies Record<string, UtilitySetting[]>;
export type MoneyTask = keyof typeof moneyFields;

const growthMonths = (rate: number, periods: number) =>
    Math.expm1((Math.log1p(rate / periods) * periods) / 12);
const annuity = (rate: number, months: number) =>
    rate === 0 ? months : Math.expm1(Math.log1p(rate) * months) / rate;

function investment(
    principal: number,
    deposit: number,
    years: number,
    monthlyRate: number,
    timing = 1,
) {
    const totalMonths = Math.round(years * 12);
    const at = (months: number) =>
        principal * Math.exp(Math.log1p(monthlyRate) * months) +
        deposit * annuity(monthlyRate, months) * timing;
    const rows = [];
    for (let month = 12; month < totalMonths; month += 12)
        rows.push([month / 12, amount(principal + deposit * month), amount(at(month))]);
    rows.push([
        totalMonths / 12,
        amount(principal + deposit * totalMonths),
        amount(at(totalMonths)),
    ]);
    const final = at(totalMonths),
        contributed = principal + deposit * totalMonths;
    return result(
        {
            'Future value': amount(final),
            'Total contributed': amount(contributed),
            'Investment growth': amount(final - contributed),
        },
        { columns: ['Years', 'Total contributed', 'Balance'], rows },
    );
}

function amortize(principal: number, rate: number, months: number, annualCosts: number) {
    const monthly = rate / 12;
    const payment =
        monthly === 0
            ? principal / months
            : (principal * monthly) / -Math.expm1(-months * Math.log1p(monthly));
    let balance = principal,
        totalInterest = 0;
    const rows = Array.from({ length: months }, (_, i) => {
        const interest = balance * monthly;
        const paid = i === months - 1 ? balance + interest : payment;
        const towardPrincipal = paid - interest;
        balance = Math.max(0, balance - towardPrincipal);
        totalInterest += interest;
        return [i + 1, amount(paid), amount(towardPrincipal), amount(interest), amount(balance)];
    });
    const fields = {
        'Monthly principal and interest': amount(payment),
        'Total interest': amount(totalInterest),
        'Total principal and interest': amount(principal + totalInterest),
    };
    return result(
        annualCosts
            ? {
                  ...fields,
                  'Monthly taxes and insurance': amount(annualCosts / 12),
                  'Estimated monthly payment': amount(payment + annualCosts / 12),
              }
            : fields,
        { columns: ['Month', 'Payment', 'Principal', 'Interest', 'Balance'], rows },
    );
}

export function computeMoney(slug: MoneyTask, v: UtilityValues) {
    const principal = n(v, 'principal'),
        rate = n(v, 'rate') / 100,
        years = n(v, 'years'),
        deposit = n(v, 'deposit'),
        price = n(v, 'price'),
        end = n(v, 'end');
    switch (slug) {
        case 'compound': {
            const cycles: Record<string, number> = {
                Monthly: 12,
                Quarterly: 4,
                Annually: 1,
                Daily: 365,
            };
            return investment(
                principal,
                deposit,
                years,
                growthMonths(rate, cycles[s(v, 'frequency')]),
            );
        }
        case 'sip':
            return investment(
                0,
                deposit,
                years,
                rate / 12,
                s(v, 'when') === 'Start of month' ? 1 + rate / 12 : 1,
            );
        case 'cagr':
            return result({ CAGR: percent(((end / principal) ** (1 / years) - 1) * 100) });
        case 'loan':
        case 'emi':
            return amortize(principal, rate, n(v, 'months'), 0);
        case 'mortgage': {
            const down = n(v, 'down');
            if (down > price) throw new Error('Down payment cannot exceed the home price.');
            return amortize(price - down, rate, years * 12, n(v, 'tax') + n(v, 'insurance'));
        }
        case 'discount': {
            const multiplier = (1 - n(v, 'discount') / 100) * (1 - n(v, 'second') / 100);
            return result({
                'Sale price': amount(price * multiplier),
                Savings: amount(price * (1 - multiplier)),
                'Effective discount': percent((1 - multiplier) * 100),
            });
        }
        case 'tip':
        case 'split-bill': {
            const tip = (price * n(v, 'tip')) / 100,
                people = n(v, 'people');
            return result({
                Tip: amount(tip),
                Total: amount(price + tip),
                'Each person pays': amount((price + tip) / people),
            });
        }
        case 'simple-interest':
            return result({
                Interest: amount(principal * rate * years),
                'Final balance': amount(principal * (1 + rate * years)),
            });
        case 'inflation': {
            const factor = (1 + rate) ** years;
            return result({
                'Equivalent future price': amount(price * factor),
                'Future amount in today’s money': amount(price / factor),
                'Cumulative change': percent((factor - 1) * 100),
            });
        }
        case 'savings-goal': {
            const target = n(v, 'target'),
                monthly = rate / 12;
            const horizon = Math.max(1, Math.round(years * 12));
            const needed = Math.max(
                0,
                (target - principal * (1 + monthly) ** horizon) / annuity(monthly, horizon),
            );
            let months: number | null = null;
            if (principal >= target) months = 0;
            else if (monthly === 0 && deposit > 0)
                months = Math.ceil((target - principal) / deposit);
            else if (monthly > 0 && (principal > 0 || deposit > 0))
                months = Math.ceil(
                    Math.log1p((target - principal) / (principal + deposit / monthly)) /
                        Math.log1p(monthly) -
                        1e-10,
                );
            return result({
                'Months to target': months ?? 'Unreachable with these inputs',
                'Monthly deposit for selected term': amount(needed),
                'Selected term (months)': horizon,
            });
        }
        case 'rule-of-72':
            return result({
                'Rule of 72 (years)': 72 / (rate * 100),
                'Exact doubling time (years)': Math.LN2 / Math.log1p(rate),
            });
        case 'unit-price': {
            const units: Record<string, [string, number]> = {
                Pieces: ['piece', 1],
                Grams: ['g', 1],
                Kilograms: ['g', 1000],
                Millilitres: ['mL', 1],
                Litres: ['mL', 1000],
                'Ounces (weight)': ['g', 28.349523125],
                Pounds: ['g', 453.59237],
                'US fluid ounces': ['mL', 29.5735295625],
            };
            const [unit, factorA] = units[s(v, 'ua')],
                [other, factorB] = units[s(v, 'ub')];
            if (unit !== other)
                throw new Error('Compare two quantities using the same type of measure.');
            const a = n(v, 'a') / (n(v, 'qa') * factorA),
                b = n(v, 'b') / (n(v, 'qb') * factorB);
            return result({
                ['Pack A per ' + unit]: displayNumber(a),
                ['Pack B per ' + unit]: displayNumber(b),
                'Better value': Math.abs(a - b) < 1e-12 ? 'Equal' : a < b ? 'Pack A' : 'Pack B',
            });
        }
        case 'sales-tax': {
            const included = s(v, 'mode') === 'Remove included tax';
            const before = included ? price / (1 + rate) : price,
                after = included ? price : price * (1 + rate);
            return result({
                'Before tax': amount(before),
                Tax: amount(after - before),
                'Including tax': amount(after),
            });
        }
        case 'salary': {
            const hours = n(v, 'hours'),
                weeks = n(v, 'weeks'),
                pay = n(v, 'pay');
            const multiplier: Record<string, number> = {
                Hourly: hours * weeks,
                Weekly: weeks,
                Monthly: 12,
                Annual: 1,
            };
            const total = pay * multiplier[s(v, 'period')];
            return result({
                Hourly: amount(total / weeks / hours),
                Weekly: amount(total / weeks),
                Monthly: amount(total / 12),
                Annual: amount(total),
            });
        }
        case 'roi':
            return result({
                'Net return': amount(end - principal),
                ROI: percent((end / principal - 1) * 100),
                'Annualized ROI': percent(((end / principal) ** (1 / years) - 1) * 100),
            });
        case 'freelance': {
            const revenue = n(v, 'cost') + n(v, 'income') / (1 - rate);
            const hourly = revenue / n(v, 'weeks') / n(v, 'hours');
            return result({
                'Annual revenue needed': amount(revenue),
                'Hourly rate': amount(hourly),
                'Day rate': amount(hourly * n(v, 'day')),
            });
        }
    }
}
