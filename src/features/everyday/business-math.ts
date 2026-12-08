import { amount, nonzero, n, percent, result } from './result';
import { num, type UtilitySetting, type UtilityValues } from './specs';

const cost = num('cost', 'Unit cost', 60, 0);
const price = num('price', 'Selling price', 100, 0);
const clicks = num('clicks', 'Clicks', 50, 0, 1e12, 1);
const impressions = num('impressions', 'Impressions', 1000, 0, 1e12, 1);
const spend = num('spend', 'Ad spend', 100, 0);
export const businessFields = {
    margin: [cost, price],
    markup: [cost, num('markup', 'Markup (%)', 25, -100, 10000)],
    'break-even': [
        num('fixed', 'Fixed costs', 1000, 0),
        price,
        num('cost', 'Variable cost per unit', 60, 0),
    ],
    revenue: [
        num('units', 'Monthly units sold', 100, 0, 1e10, 1),
        price,
        num('growth', 'Monthly growth (%)', 5, -100, 1000),
        num('months', 'Projection months', 6, 1, 36, 1),
    ],
    commission: [
        num('sales', 'Sales', 1000, 0),
        num('rate', 'Commission (%)', 10, 0, 100),
        num('base', 'Base pay', 500, 0),
    ],
    roas: [spend, num('revenue', 'Revenue from ads', 400, 0)],
    'conversion-rate': [
        num('visitors', 'Visitors', 1000, 0, 1e12, 1),
        num('conversions', 'Conversions', 25, 0, 1e12, 1),
    ],
    ctr: [impressions, clicks],
    cpm: [impressions, spend],
    cpc: [clicks, spend],
} satisfies Record<string, UtilitySetting[]>;

export function computeBusiness(slug: keyof typeof businessFields, values: UtilityValues) {
    const value = (key: string) => n(values, key);
    switch (slug) {
        case 'margin': {
            const price = value('price');
            const cost = value('cost');
            const profit = price - cost;
            return result({
                Profit: amount(profit),
                'Profit margin': price
                    ? percent((profit / price) * 100)
                    : 'Undefined at zero price',
                Markup: cost ? percent((profit / cost) * 100) : 'Undefined at zero cost',
            });
        }
        case 'markup': {
            const cost = value('cost');
            const profit = (cost * value('markup')) / 100;
            return result({ 'Selling price': amount(cost + profit), Profit: amount(profit) });
        }
        case 'break-even': {
            const contribution = value('price') - value('cost');
            if (contribution <= 0)
                throw new Error('Selling price must exceed variable cost per unit.');
            const exact = value('fixed') / contribution;
            const units = Math.ceil(exact - Number.EPSILON * exact);
            return result({
                'Break-even units': units,
                'Revenue at whole units': amount(units * value('price')),
                'Exact break-even revenue': amount(exact * value('price')),
                'Contribution per unit': amount(contribution),
            });
        }
        case 'revenue': {
            const current = value('units') * value('price');
            const multiplier = 1 + value('growth') / 100;
            const forecast = Array.from(
                { length: value('months') },
                (_, index) => current * multiplier ** (index + 1),
            );
            return result(
                {
                    'Current monthly revenue': amount(current),
                    'Final month revenue': amount(forecast.at(-1)!),
                    'Total projected revenue': amount(
                        forecast.reduce((sum, next) => sum + next, 0),
                    ),
                },
                {
                    columns: ['Month', 'Revenue'],
                    rows: forecast.map((money, index) => [index + 1, amount(money)]),
                },
            );
        }
        case 'commission': {
            const commission = (value('sales') * value('rate')) / 100;
            return result({
                Commission: amount(commission),
                'Total earnings': amount(value('base') + commission),
            });
        }
        case 'roas': {
            const ratio = value('revenue') / nonzero(value('spend'), 'Ad spend');
            return result({
                ROAS: ratio.toFixed(2) + '×',
                'Revenue as a share of ad spend': percent(ratio * 100),
            });
        }
        case 'conversion-rate':
            return result({
                'Conversion rate': percent(
                    (value('conversions') / nonzero(value('visitors'), 'Visitors')) * 100,
                ),
            });
        case 'ctr':
            return result({
                CTR: percent(
                    (value('clicks') / nonzero(value('impressions'), 'Impressions')) * 100,
                ),
            });
        // Ad costs read like money; cents-level rates keep 4 decimals so they don't round to 0.00.
        case 'cpm':
            return result({
                CPM: adCost((value('spend') / nonzero(value('impressions'), 'Impressions')) * 1000),
            });
        case 'cpc':
            return result({
                CPC: adCost(value('spend') / nonzero(value('clicks'), 'Clicks')),
            });
    }
}

const adCost = (cost: number) => cost.toFixed(Math.abs(cost) >= 1 ? 2 : 4);
