import { choose, num, type UtilitySetting, type UtilityValues } from './specs';
import { n, result, s } from './result';

const measures = {
    Length: {
        Millimetres: 0.001,
        Centimetres: 0.01,
        Metres: 1,
        Kilometres: 1000,
        Inches: 0.0254,
        Feet: 0.3048,
        Yards: 0.9144,
        Miles: 1609.344,
        'Nautical miles': 1852,
    },
    Mass: {
        Milligrams: 0.000001,
        Grams: 0.001,
        Kilograms: 1,
        Tonnes: 1000,
        Ounces: 0.028349523125,
        Pounds: 0.45359237,
        Stone: 6.35029318,
        'US tons': 907.18474,
    },
    Temperature: { Celsius: 1, Fahrenheit: 1, Kelvin: 1 },
    Speed: {
        'Metres per second': 1,
        'Kilometres per hour': 1 / 3.6,
        'Miles per hour': 0.44704,
        Knots: 1852 / 3600,
        'Feet per second': 0.3048,
    },
    Area: {
        'Square centimetres': 0.0001,
        'Square metres': 1,
        'Square kilometres': 1e6,
        'Square inches': 0.00064516,
        'Square feet': 0.09290304,
        'Square yards': 0.83612736,
        Acres: 4046.8564224,
        Hectares: 10000,
        'Square miles': 2589988.110336,
    },
    Volume: {
        Millilitres: 0.001,
        Litres: 1,
        'Cubic metres': 1000,
        'US fluid ounces': 0.0295735295625,
        'US cups': 0.2365882365,
        'US pints': 0.473176473,
        'US quarts': 0.946352946,
        'US gallons': 3.785411784,
        'Imperial gallons': 4.54609,
        'US tablespoons': 0.01478676478125,
    },
    Time: { Milliseconds: 0.001, Seconds: 1, Minutes: 60, Hours: 3600, Days: 86400, Weeks: 604800 },
    Data: {
        Bytes: 1,
        Kilobytes: 1000,
        Megabytes: 1e6,
        Gigabytes: 1e9,
        Terabytes: 1e12,
        Kibibytes: 1024,
        Mebibytes: 1048576,
        Gibibytes: 1073741824,
        Tebibytes: 1099511627776,
    },
};
const defaultUnits: Record<keyof typeof measures, [string, string]> = {
    Length: ['Metres', 'Feet'],
    Mass: ['Kilograms', 'Pounds'],
    Temperature: ['Celsius', 'Fahrenheit'],
    Speed: ['Kilometres per hour', 'Miles per hour'],
    Area: ['Square metres', 'Square feet'],
    Volume: ['Litres', 'US gallons'],
    Time: ['Hours', 'Minutes'],
    Data: ['Megabytes', 'Mebibytes'],
};
export const measureNames = Object.keys(measures);
export const measureTasks = {
    measure: 'Length',
    length: 'Length',
    weight: 'Mass',
    temperature: 'Temperature',
    speed: 'Speed',
    area: 'Area',
    volume: 'Volume',
} as const;
export type MeasureTask = keyof typeof measureTasks;
export function unitFields(slug: MeasureTask, category?: string): UtilitySetting[] {
    const name = (
        category && Object.hasOwn(measures, category) ? category : measureTasks[slug]
    ) as keyof typeof measures;
    const units = Object.keys(measures[name]);
    const [from, to] = defaultUnits[name];
    return [
        ...(slug === 'measure' ? [choose('category', 'Quantity', measureNames, name)] : []),
        num('value', 'Value', 1, name === 'Temperature' ? -1e12 : 0),
        choose('from', 'From', units, from),
        choose('to', 'To', units, to),
    ];
}
export function convertMeasure(slug: MeasureTask, values: UtilityValues) {
    const name = (
        slug === 'measure' ? s(values, 'category') : measureTasks[slug]
    ) as keyof typeof measures;
    const from = s(values, 'from');
    const to = s(values, 'to');
    const input = n(values, 'value');
    if (name === 'Temperature') {
        const c =
            from === 'Kelvin'
                ? input - 273.15
                : from === 'Fahrenheit'
                  ? ((input - 32) * 5) / 9
                  : input;
        if (c < -273.150000001) throw new Error('Temperatures must be at or above absolute zero.');
        const output =
            to === 'Kelvin' ? Math.max(0, c + 273.15) : to === 'Fahrenheit' ? (c * 9) / 5 + 32 : c;
        return result({ [to]: output });
    }
    const factors = measures[name] as Record<string, number>;
    return result({ [to]: (input * factors[from]) / factors[to] });
}
