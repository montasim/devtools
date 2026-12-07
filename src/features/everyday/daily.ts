import { describeDuration, durationSeconds } from './date-time';
import { amount, gcd, n, result, s } from './result';
import { asText, choose, num, type UtilitySetting, type UtilityValues } from './specs';
import { generate } from '@/features/sample/fake';

const positive = (key: string, label: string, initial: number) =>
    num(key, label, initial, 0.000001, 1e9);
const integer = (key: string, label: string, initial: number, max = 1000) =>
    num(key, label, initial, 1, max, 1);
const metric = choose('units', 'Units', ['Metric (cm, kg)', 'US (in, lb)']);
const height = positive('height', 'Height', 175);
const weight = positive('weight', 'Weight', 70);
export const dailyFields = {
    resolution: [
        integer('width', 'Width (px)', 1920, 1e7),
        integer('height', 'Height (px)', 1080, 1e7),
        positive('diagonal', 'Diagonal (in)', 24),
    ],
    'random-number': [
        num('min', 'Minimum', 1, -1e9, 1e9, 1),
        num('max', 'Maximum', 100, -1e9, 1e9, 1),
        integer('count', 'Count', 5),
        choose('duplicates', 'Duplicates', ['Allow', 'Unique']),
        choose('order', 'Order', ['Generated', 'Ascending', 'Descending']),
    ],
    'random-color': [integer('count', 'Colors', 5, 100)],
    'random-name': [
        integer('count', 'Names', 5, 100),
        choose('format', 'Format', ['Full name', 'Username']),
    ],
    'random-picker': [
        asText('entries', 'Entries, one per line', 'Apple\nOrange\nPear', 'multiline'),
        choose('mode', 'Operation', ['Pick', 'Shuffle']),
        integer('count', 'Winners', 1),
    ],
    dice: [
        choose('mode', 'Mode', ['Dice', 'Coins']),
        integer('sides', 'Sides', 6, 1e6),
        integer('count', 'Rolls or flips', 2),
    ],
    roman: [asText('number', 'Number or Roman numeral', 'MMXXVI', 'text', 24)],
    'number-words': [asText('number', 'Number', '1234.56', 'text', 24)],
    'amount-words': [
        asText('number', 'Amount', '1234.56', 'text', 24),
        choose('currency', 'Currency', ['USD', 'EUR', 'GBP', 'BDT', 'INR']),
    ],
    bmi: [metric, height, weight],
    tdee: [
        metric,
        height,
        weight,
        integer('age', 'Age (years, 18+)', 30, 120),
        choose('sex', 'Formula coefficient', ['Female', 'Male']),
        choose('activity', 'Activity', [
            'Sedentary',
            'Light',
            'Moderate',
            'Very active',
            'Extra active',
        ]),
        num('adjustment', 'Daily calorie adjustment', 0, -1000, 1000, 1),
    ],
    fuel: [
        choose('units', 'Distance', ['Kilometres', 'Miles']),
        positive('distance', 'Trip distance', 300),
        choose('economyUnit', 'Fuel economy unit', ['L/100 km', 'km/L', 'mpg (US)']),
        positive('economy', 'Fuel economy', 7.5),
        positive('price', 'Price per litre or US gallon', 1.5),
        integer('people', 'People', 1),
    ],
    electricity: [
        positive('watts', 'Power (watts)', 1000),
        num('hours', 'Hours per day', 2, 0, 24),
        integer('count', 'Devices', 1),
        positive('price', 'Price per kWh', 0.15),
        integer('days', 'Days per month', 30, 31),
    ],
    'running-pace': [
        choose('mode', 'Solve for', ['Pace', 'Elapsed time', 'Distance']),
        choose('units', 'Distance units', ['Kilometres', 'Miles']),
        positive('distance', 'Distance', 5),
        asText('time', 'Elapsed time (HH:MM:SS)', '00:25:00'),
        asText('pace', 'Pace (MM:SS)', '5m'),
    ],
} satisfies Record<string, UtilitySetting[]>;
type DailyTool = keyof typeof dailyFields;

function randomInt(size: number) {
    const word = new Uint32Array(1);
    const limit = Math.floor(2 ** 32 / size) * size;
    do crypto.getRandomValues(word);
    while (word[0] >= limit);
    return word[0] % size;
}
function shuffle<T>(items: T[]) {
    for (let index = items.length - 1; index > 0; index--) {
        const next = randomInt(index + 1);
        [items[index], items[next]] = [items[next], items[index]];
    }
    return items;
}
const romanPairs = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
] as const;
function roman(value: string) {
    let number = 0;
    let rest = value.trim().toUpperCase();
    if (/^\d+$/.test(rest)) number = Number(rest);
    else {
        for (const [unit, symbol] of romanPairs)
            while (rest.startsWith(symbol)) {
                number += unit;
                rest = rest.slice(symbol.length);
            }
        if (rest) throw new Error('Enter a canonical Roman numeral or an integer from 1 to 3999.');
    }
    if (number < 1 || number > 3999)
        throw new Error('Roman numerals are supported from 1 to 3999.');
    let written = '';
    let remaining = number;
    for (const [unit, symbol] of romanPairs) {
        written += symbol.repeat(Math.floor(remaining / unit));
        remaining %= unit;
    }
    if (!/^\d+$/.test(value.trim()) && written !== value.trim().toUpperCase())
        throw new Error('Use canonical Roman numeral notation, such as IV for four.');
    return result({ Number: number, 'Roman numeral': written });
}
const ones = [
    'zero',
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
    'eleven',
    'twelve',
    'thirteen',
    'fourteen',
    'fifteen',
    'sixteen',
    'seventeen',
    'eighteen',
    'nineteen',
];
const tens = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const scales = [
    '',
    ' thousand',
    ' million',
    ' billion',
    ' trillion',
    ' quadrillion',
    ' quintillion',
];
function spell(value: bigint) {
    const chunks: string[] = [];
    for (let scale = 0; value > 0n; scale++, value /= 1000n) {
        const group = Number(value % 1000n);
        const remainder = group % 100;
        const parts = [];
        if (group >= 100) parts.push(ones[Math.floor(group / 100)] + ' hundred');
        if (remainder)
            parts.push(
                remainder < 20
                    ? ones[remainder]
                    : tens[Math.floor(remainder / 10)] +
                          (remainder % 10 ? '-' + ones[remainder % 10] : ''),
            );
        if (parts.length) chunks.unshift(parts.join(' ') + scales[scale]);
    }
    return chunks.join(' ') || 'zero';
}
function numberWords(value: string, currency?: string) {
    const match = /^([+-]?)(\d{1,18})(?:\.(\d{1,8}))?$/.exec(value.trim());
    if (!match) throw new Error('Enter up to 18 whole-number digits and an optional decimal part.');
    const [, sign, whole, decimal = ''] = match;
    const prefix = sign === '-' ? 'minus ' : '';
    let words = prefix + spell(BigInt(whole));
    if (currency) {
        if (decimal.length > 2)
            throw new Error('Enter at most two digits after the decimal point.');
        const units = {
            USD: ['dollar', 'cent'],
            EUR: ['euro', 'cent'],
            GBP: ['pound', 'penny'],
            BDT: ['taka', 'poisha'],
            INR: ['rupee', 'paisa'],
        }[currency] ?? ['unit', 'subunit'];
        const minor = BigInt(decimal.padEnd(2, '0'));
        const plural = (unit: string, count: bigint) =>
            count === 1n
                ? unit
                : ({ penny: 'pence', taka: 'taka', poisha: 'poisha', paisa: 'paise' }[unit] ??
                  unit + 's');
        words +=
            ' ' +
            plural(units[0], BigInt(whole)) +
            ' and ' +
            spell(minor) +
            ' ' +
            plural(units[1], minor);
        return result({
            Words: words + ' only',
            'Cheque format':
                prefix +
                spell(BigInt(whole)) +
                ' and ' +
                String(minor).padStart(2, '0') +
                '/100 ' +
                currency,
        });
    }
    if (decimal) words += ' point ' + [...decimal].map((digit) => ones[Number(digit)]).join(' ');
    return result({ Words: words });
}
const colorHex = (value: number) => value.toString(16).padStart(2, '0');
function randomColor(index: number) {
    const rgb = Array.from({ length: 3 }, () => randomInt(256));
    const [r, g, b] = rgb.map((channel) => channel / 255);
    const low = Math.min(r, g, b);
    const high = Math.max(r, g, b);
    const delta = high - low;
    const lightness = (high + low) / 2;
    const saturation = delta ? delta / (1 - Math.abs(2 * lightness - 1)) : 0;
    const hue = delta
        ? (high === r ? (g - b) / delta : high === g ? (b - r) / delta + 2 : (r - g) / delta + 4) *
          60
        : 0;
    return [
        index + 1,
        '#' + rgb.map(colorHex).join('').toUpperCase(),
        'rgb(' + rgb.join(', ') + ')',
        'hsl(' +
            (Math.round((hue + 360) % 360) % 360) +
            ', ' +
            Math.round(saturation * 100) +
            '%, ' +
            Math.round(lightness * 100) +
            '%)',
    ];
}

export function computeDaily(slug: DailyTool, values: UtilityValues) {
    const number = (key: string) => n(values, key);
    const text = (key: string) => s(values, key);
    const count = number('count');
    switch (slug) {
        case 'resolution': {
            const width = number('width');
            const height = number('height');
            const density = Math.hypot(width, height) / number('diagonal');
            const divisor = Number(gcd(BigInt(width), BigInt(height)));
            return result({
                Megapixels: (width * height) / 1e6,
                'Aspect ratio (width:height)': width / divisor + ':' + height / divisor,
                PPI: density,
                'Width (in)': width / density,
                'Height (in)': height / density,
            });
        }
        case 'random-number': {
            const min = number('min');
            const size = number('max') - min + 1;
            if (size < 1) throw new Error('Maximum must be at least the minimum.');
            if (text('duplicates') === 'Unique' && count > size)
                throw new Error('Choose a larger range or generate fewer numbers.');
            const selected = new Set<number>();
            const numbers = Array.from({ length: count }, (_, index) => {
                if (text('duplicates') === 'Allow') return min + randomInt(size);
                const last = size - count + index;
                const candidate = randomInt(last + 1);
                const pick = selected.has(candidate) ? last : candidate;
                selected.add(pick);
                return min + pick;
            });
            if (text('order') === 'Ascending') numbers.sort((a, b) => a - b);
            if (text('order') === 'Descending') numbers.sort((a, b) => b - a);
            if (text('order') === 'Generated' && text('duplicates') === 'Unique') shuffle(numbers);
            return result({ Numbers: numbers.join(', ') });
        }
        case 'random-color':
            return result(
                { Colors: count },
                {
                    columns: ['#', 'HEX', 'RGB', 'HSL'],
                    rows: Array.from({ length: count }, (_, index) => randomColor(index)),
                },
            );
        case 'random-name': {
            const field = text('format') === 'Username' ? 'username' : 'fullName';
            const rows = generate([field], count, randomInt(2 ** 32));
            return result({ Names: rows.map((row) => row[field]).join('\n') });
        }
        case 'random-picker': {
            const entries = text('entries')
                .split(/\r?\n/)
                .map((entry) => entry.trim())
                .filter(Boolean);
            if (!entries.length) throw new Error('Enter at least one item.');
            if (text('mode') === 'Pick' && count > entries.length)
                throw new Error('There are fewer entries than winners.');
            return result({
                [text('mode') === 'Pick' ? 'Winners' : 'Shuffled list']: shuffle(entries)
                    .slice(0, text('mode') === 'Pick' ? count : entries.length)
                    .join('\n'),
            });
        }
        case 'dice': {
            const coins = text('mode') === 'Coins';
            if (coins) {
                const flips = Array.from({ length: count }, () =>
                    randomInt(2) ? 'Heads' : 'Tails',
                );
                const heads = flips.filter((flip) => flip === 'Heads').length;
                return result({ Flips: flips.join(', '), Heads: heads, Tails: count - heads });
            }
            if (number('sides') < 2) throw new Error('A die needs at least two sides.');
            const rolls = Array.from({ length: count }, () => randomInt(number('sides')) + 1);
            return result({
                Rolls: rolls.join(', '),
                Total: rolls.reduce((sum, roll) => sum + roll, 0),
            });
        }
        case 'roman':
            return roman(text('number'));
        case 'number-words':
            return numberWords(text('number'));
        case 'amount-words':
            return numberWords(text('number'), text('currency'));
        case 'bmi':
        case 'tdee': {
            const us = text('units').startsWith('US');
            const cm = number('height') * (us ? 2.54 : 1);
            const kg = number('weight') * (us ? 0.45359237 : 1);
            if (cm < 50 || cm > 300 || kg < 10 || kg > 700)
                throw new Error('Check the selected units and enter adult height and weight.');
            const heightSquared = (cm / 100) ** 2;
            if (slug === 'bmi') {
                const bmi = kg / heightSquared;
                const weightScale = us ? 1 / 0.45359237 : 1;
                const healthy = (low: number, high: number) =>
                    amount(low * heightSquared * weightScale) +
                    '–' +
                    amount(high * heightSquared * weightScale) +
                    (us ? ' lb' : ' kg');
                return result({
                    BMI: bmi.toFixed(1),
                    'Adult screening category':
                        bmi < 18.5
                            ? 'Underweight'
                            : bmi < 25
                              ? 'Healthy weight'
                              : bmi < 30
                                ? 'Overweight'
                                : 'Obesity',
                    'Healthy BMI weight range': healthy(18.5, 24.9),
                });
            }
            const age = number('age');
            if (age < 18)
                throw new Error('This estimate uses an adult formula. Enter an age of 18 or more.');
            const resting = 10 * kg + 6.25 * cm - 5 * age + (text('sex') === 'Male' ? 5 : -161);
            if (resting <= 0)
                throw new Error('The supplied measurements fall outside the formula’s range.');
            const activity =
                {
                    Sedentary: 1.2,
                    Light: 1.375,
                    Moderate: 1.55,
                    'Very active': 1.725,
                    'Extra active': 1.9,
                }[text('activity')] ?? 1.2;
            return result({
                'Resting energy (kcal/day)': Math.round(resting),
                'Estimated maintenance (kcal/day)': Math.round(resting * activity),
                'With adjustment (kcal/day)': Math.round(resting * activity + number('adjustment')),
            });
        }
        case 'fuel': {
            const km = number('distance') * (text('units') === 'Miles' ? 1.609344 : 1);
            const economy = number('economy');
            const gallons = text('economyUnit') === 'mpg (US)';
            const litres = gallons
                ? (km / 1.609344 / economy) * 3.785411784
                : text('economyUnit') === 'km/L'
                  ? km / economy
                  : (km * economy) / 100;
            const cost = (gallons ? litres / 3.785411784 : litres) * number('price');
            return result({
                'Fuel (litres)': litres,
                'Fuel (US gallons)': litres / 3.785411784,
                'Total cost': amount(cost),
                'Cost per person': amount(cost / number('people')),
            });
        }
        case 'electricity': {
            const daily = (number('watts') / 1000) * number('hours') * count;
            const price = number('price');
            const month = number('days');
            return result({
                'Daily energy (kWh)': daily,
                'Monthly energy (kWh)': daily * month,
                'Yearly energy (kWh)': daily * 365,
                'Daily cost': amount(daily * price),
                'Monthly cost': amount(daily * price * month),
                'Yearly cost': amount(daily * price * 365),
            });
        }
        case 'running-pace': {
            const mode = text('mode');
            const miles = text('units') === 'Miles';
            const unit = miles ? 'mi' : 'km';
            const elapsed = mode === 'Elapsed time' ? 0 : durationSeconds(text('time'));
            const pace = text('pace').trim();
            const shortPace = /^(\d+):([0-5]\d)$/.exec(pace);
            const secondsPerUnit =
                mode === 'Pace'
                    ? elapsed / number('distance')
                    : shortPace
                      ? Number(shortPace[1]) * 60 + Number(shortPace[2])
                      : durationSeconds(pace);
            if (secondsPerUnit <= 0 || (mode !== 'Elapsed time' && elapsed <= 0))
                throw new Error('Enter a positive elapsed time or pace.');
            const distance = mode === 'Distance' ? elapsed / secondsPerUnit : number('distance');
            const format = (seconds: number) => describeDuration(seconds).Duration;
            return result(
                {
                    ['Distance (' + unit + ')']: distance,
                    'Elapsed time': format(distance * secondsPerUnit),
                    ['Pace per ' + unit]: format(secondsPerUnit),
                    ['Speed (' + unit + '/h)']: 3600 / secondsPerUnit,
                },
                {
                    columns: ['Distance', 'Projected time'],
                    rows: [5, 10, 21.0975, 42.195].map((km) => [
                        km + ' km',
                        format((km / (miles ? 1.609344 : 1)) * secondsPerUnit),
                    ]),
                },
            );
        }
    }
}
