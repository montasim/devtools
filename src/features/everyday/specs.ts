import { BUSINESS_CALCULATORS } from '@/features/business/specs';

const businessSpecs = BUSINESS_CALCULATORS.map(
    ([slug, label, description]) => ['business-calculators', slug, label, description] as const,
);

const list = [
    ...businessSpecs,
    [
        'units',
        'measure',
        'Unit Converter',
        'Convert between units of length, mass, temperature, area, volume, and speed.',
    ],
    ['units', 'length', 'Length Converter', 'Convert between metric and imperial lengths.'],
    [
        'units',
        'weight',
        'Weight Converter',
        'Convert mass between common metric and customary units.',
    ],
    ['units', 'temperature', 'Temperature Converter', 'Convert Celsius, Fahrenheit and Kelvin.'],
    [
        'units',
        'speed',
        'Speed Converter',
        'Convert speed between kilometres per hour, miles per hour, metres per second and knots.',
    ],
    ['units', 'area', 'Area Converter', 'Convert square units, acres, and hectares.'],
    [
        'units',
        'volume',
        'Volume Converter',
        'Convert volume between metric, US, and imperial measures.',
    ],
    [
        'math-tools',
        'scientific',
        'Scientific Calculator Pro',
        'Evaluate scientific expressions with reusable answers, memory, and history.',
    ],
    [
        'math-tools',
        'percentage',
        'Percentage Calculator',
        'Find a share, a percent, a change, or a percentage difference.',
    ],
    [
        'math-tools',
        'percent-change',
        'Percentage Change',
        'Measure the percentage increase or decrease between two values.',
    ],
    ['math-tools', 'ratio', 'Ratio Calculator', 'Simplify a ratio and solve a proportion.'],
    ['math-tools', 'proportion', 'Proportion Calculator', 'Solve a : b = c : x.'],
    ['math-tools', 'average', 'Average Calculator', 'Find the mean, sum and count of numbers.'],
    [
        'math-tools',
        'weighted-average',
        'Weighted Average',
        'Calculate a mean with a weight for each number.',
    ],
    [
        'math-tools',
        'prime',
        'Prime Number Checker',
        'Test primality, factor an integer, and find the next prime.',
    ],
    [
        'math-tools',
        'gcd-lcm',
        'GCD & LCM Calculator',
        'Find greatest common divisor and least common multiple.',
    ],
    [
        'math-tools',
        'factorial',
        'Factorial Calculator',
        'Calculate exact factorials of large integers.',
    ],
    ['math-tools', 'power-root', 'Exponent & Root Calculator', 'Find powers and nth roots.'],
    [
        'math-tools',
        'logarithm',
        'Logarithm Calculator',
        'Calculate a logarithm in any positive base other than one.',
    ],
    [
        'math-tools',
        'modulo',
        'Modulo Calculator',
        'Find truncated quotient, remainder, and mathematical modulo.',
    ],
    [
        'math-tools',
        'quadratic',
        'Quadratic Equation Solver',
        'Solve quadratic equations with real or complex roots.',
    ],
    [
        'math-tools',
        'fraction',
        'Fraction Calculator',
        'Add, subtract, multiply, and divide fractions exactly.',
    ],
    [
        'money-tools',
        'compound',
        'Compound Interest',
        'Project growth with regular contributions and a year-by-year breakdown.',
    ],
    [
        'money-tools',
        'cagr',
        'CAGR Calculator',
        'Calculate compound annual growth between two values.',
    ],
    [
        'money-tools',
        'loan',
        'Loan Calculator',
        'Calculate monthly payments and export an amortization schedule.',
    ],
    [
        'money-tools',
        'emi',
        'EMI Calculator',
        'Calculate equated monthly installments and total interest.',
    ],
    [
        'money-tools',
        'mortgage',
        'Mortgage Calculator',
        'Estimate payments, taxes, insurance, and principal and interest over time.',
    ],
    [
        'money-tools',
        'discount',
        'Discount Calculator',
        'Calculate sale prices and stacked discounts.',
    ],
    ['money-tools', 'tip', 'Tip Calculator', 'Calculate tips and per-person amounts.'],
    [
        'money-tools',
        'split-bill',
        'Split Bill Calculator',
        'Split a bill and tip evenly between people.',
    ],
    [
        'money-tools',
        'simple-interest',
        'Simple Interest',
        'Calculate interest without compounding.',
    ],
    ['money-tools', 'sip', 'SIP Calculator', 'Project the value of monthly investments.'],
    [
        'money-tools',
        'inflation',
        'Inflation Calculator',
        'Calculate a future cost and purchasing power at a constant inflation rate.',
    ],
    [
        'money-tools',
        'savings-goal',
        'Savings Goal Calculator',
        'Estimate the time and deposits needed to reach a savings target.',
    ],
    [
        'money-tools',
        'rule-of-72',
        'Rule of 72',
        'Approximate investment doubling time and compare with exact compounding.',
    ],
    [
        'money-tools',
        'unit-price',
        'Unit Price Comparison',
        'Compare products by mass, volume or count.',
    ],
    [
        'money-tools',
        'sales-tax',
        'VAT / GST / Sales Tax',
        'Add tax or extract it from a tax-inclusive price.',
    ],
    [
        'money-tools',
        'salary',
        'Hourly ↔ Annual Salary',
        'Convert hourly, weekly, monthly, and annual pay.',
    ],
    ['money-tools', 'roi', 'ROI Calculator', 'Calculate total and annualized return.'],
    [
        'money-tools',
        'freelance',
        'Freelance Rate Calculator',
        'Estimate hourly and daily rates from an income goal and expenses.',
    ],
    [
        'daily-tools',
        'time-calculator',
        'Time Calculator',
        'Add or subtract hours, minutes, and seconds.',
    ],
    [
        'daily-tools',
        'resolution',
        'Resolution Calculator',
        'Calculate megapixels, aspect ratio and pixel density.',
    ],
    [
        'daily-tools',
        'week-number',
        'Week Number',
        'Find ISO week, week-year, ordinal day and the week’s dates.',
    ],
    [
        'daily-tools',
        'relative-time',
        'Relative Time',
        'Describe a date relative to another moment.',
    ],
    [
        'daily-tools',
        'countdown',
        'Countdown',
        'Count down to a date or measure elapsed time since it.',
    ],
    [
        'daily-tools',
        'duration',
        'Duration Calculator',
        'Add or subtract durations and convert to ISO 8601.',
    ],
    [
        'daily-tools',
        'working-days',
        'Working Days Calculator',
        'Count weekdays while excluding selected holidays.',
    ],
    [
        'daily-tools',
        'random-number',
        'Random Number Generator',
        'Generate secure random integers with unique and sorted options.',
    ],
    [
        'daily-tools',
        'random-color',
        'Random Color Generator',
        'Generate colors in HEX, RGB and HSL.',
    ],
    [
        'daily-tools',
        'random-name',
        'Random Name Generator',
        'Generate synthetic names and usernames.',
    ],
    [
        'daily-tools',
        'random-picker',
        'Random Picker',
        'Pick or shuffle entries using secure randomness.',
    ],
    ['daily-tools', 'dice', 'Dice Roller & Coin Flip', 'Roll dice or flip coins.'],
    [
        'daily-tools',
        'roman',
        'Roman Numeral Converter',
        'Convert canonical Roman numerals and whole numbers from 1 to 3999.',
    ],
    ['daily-tools', 'number-words', 'Number to Words', 'Write numbers in English words.'],
    [
        'daily-tools',
        'amount-words',
        'Amount in Words (Cheque Writer)',
        'Write amounts in English with currency units.',
    ],
    [
        'stopwatch',
        'pomodoro',
        'Pomodoro Timer',
        'Run focus, short-break, and long-break intervals.',
    ],
    [
        'daily-tools',
        'bmi',
        'BMI Calculator',
        'Calculate adult BMI and the weight interval for the healthy screening category.',
    ],
    [
        'daily-tools',
        'tdee',
        'Calorie Calculator (TDEE)',
        'Estimate adult resting energy and daily energy expenditure.',
    ],
    [
        'daily-tools',
        'age',
        'Age Calculator',
        'Calculate age in calendar years, months and days and the next birthday.',
    ],
    ['daily-tools', 'fuel', 'Fuel Cost Calculator', 'Estimate fuel and total trip cost.'],
    [
        'daily-tools',
        'electricity',
        'Electricity Cost Calculator',
        'Estimate daily, monthly, and yearly energy use and cost.',
    ],
    [
        'daily-tools',
        'running-pace',
        'Running Pace Calculator',
        'Convert race distance, pace, speed, and elapsed time.',
    ],
    [
        'barcode',
        'barcode',
        'Barcode Generator',
        'Create Code 128, EAN-13, EAN-8, UPC-A or Code 39 barcodes.',
    ],
    [
        'barcode',
        'ean-13',
        'EAN-13 Barcode',
        'Create an EAN-13 barcode with a validated check digit.',
    ],
    ['barcode', 'upc-a', 'UPC-A Barcode', 'Create a UPC-A barcode with a validated check digit.'],
] as const;
export type EverydaySpec = (typeof list)[number];
export type EverydaySlug = EverydaySpec[1];
export type EverydayTask = `utility-${EverydaySlug}`;
export const EVERYDAY_SPECS = list;
export const everydayId = (slug: EverydaySlug): EverydayTask => `utility-${slug}`;
export const EVERYDAY_TASKS = list.map(([, slug]) => everydayId(slug));
export const isEverydayTask = (task: string): task is EverydayTask =>
    EVERYDAY_TASKS.includes(task as EverydayTask);
export const everydaySpec = (task: EverydayTask) =>
    list.find(([, slug]) => everydayId(slug) === task)!;
export const isLiveClock = (slug: EverydaySlug) => slug === 'countdown' || slug === 'pomodoro';
export const isBarcode = (slug: EverydaySlug) =>
    slug === 'barcode' || slug === 'ean-13' || slug === 'upc-a';
export const isRandomUtility = (slug: EverydaySlug) =>
    ['random-number', 'random-color', 'random-name', 'random-picker', 'dice'].includes(slug);

export interface NumberSetting {
    kind: 'number';
    key: string;
    label: string;
    initial: number;
    min: number;
    max: number;
    step: number;
}
export interface ChoiceSetting {
    kind: 'choice';
    key: string;
    label: string;
    initial: string;
    choices: readonly string[];
}
export interface TextSetting {
    kind: 'text' | 'multiline' | 'date' | 'datetime-local';
    key: string;
    label: string;
    initial: string;
    max: number;
}
export type UtilitySetting = NumberSetting | ChoiceSetting | TextSetting;
export type UtilityValues = Record<string, string | number>;
export const num = (
    key: string,
    label: string,
    initial: number,
    min = -1e12,
    max = 1e12,
    step = 0.01,
): NumberSetting => ({ kind: 'number', key, label, initial, min, max, step });
export const choose = (
    key: string,
    label: string,
    choices: readonly string[],
    initial = choices[0],
): ChoiceSetting => ({ kind: 'choice', key, label, choices, initial });
export const asText = (
    key: string,
    label: string,
    initial: string,
    kind: TextSetting['kind'] = 'text',
    max = 4000,
): TextSetting => ({ kind, key, label, initial, max });
export function valuesFor(
    fields: readonly UtilitySetting[],
    supplied: UtilityValues = {},
): UtilityValues {
    return Object.fromEntries(
        fields.map((field) => {
            const value = supplied[field.key] ?? field.initial;
            if (field.kind === 'number') {
                if (
                    typeof value !== 'number' ||
                    !Number.isFinite(value) ||
                    value < field.min ||
                    value > field.max ||
                    (field.step === 1 && !Number.isInteger(value))
                )
                    throw new Error(
                        field.label +
                            ' must be ' +
                            (field.step === 1 ? 'a whole number ' : '') +
                            'between ' +
                            field.min +
                            ' and ' +
                            field.max +
                            '.',
                    );
            } else if (field.kind === 'choice') {
                if (typeof value !== 'string' || !field.choices.includes(value))
                    throw new Error('Choose a valid ' + field.label.toLowerCase() + '.');
            } else if (typeof value !== 'string' || value.length > field.max)
                throw new Error(field.label + ' is too long.');
            return [field.key, value];
        }),
    );
}
