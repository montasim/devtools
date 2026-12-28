import { americanUnit } from '@/lib/american-units';
import { quantityOf } from '@/lib/calc-results';
import { settingsFor } from '@/lib/tool-settings';

const SHORT: Record<string, string> = {
    Millimeters: 'mm',
    Centimeters: 'cm|cms',
    Meters: 'm|mtr',
    Kilometers: 'km|kms|kilometer',
    Inches: 'in|inch|"|″',
    Feet: 'ft|foot|′',
    Yards: 'yd|yds',
    Miles: 'mi',
    'Nautical miles': 'nmi|nm',
    Milligrams: 'mg',
    Grams: 'g|gm|gms|gr',
    Kilograms: 'kg|kgs|kilo|kilos',
    Tonnes: 't|ton|tons|metric ton|metric tons',
    Ounces: 'oz',
    Pounds: 'lb|lbs',
    Stone: 'st|stones',
    'US tons': 'short ton|short tons',
    Celsius: 'c|°c|centigrade|degrees c|degrees celsius|degree celsius',
    Fahrenheit: 'f|°f|degrees f|degrees fahrenheit|degree fahrenheit',
    Kelvin: 'k|kelvins',
    'Meters per second': 'm/s|mps|meter per second',
    'Kilometers per hour': 'km/h|kmh|kph|kmph|kilometer per hour',
    'Miles per hour': 'mph|mi/h|mile per hour',
    Knots: 'kn|kt|kts',
    'Feet per second': 'ft/s|fps|foot per second',
    'Square centimeters': 'cm2|cm²|sq cm',
    'Square meters': 'm2|m²|sqm|sq m',
    'Square kilometers': 'km2|km²|sq km',
    'Square inches': 'in2|in²|sq in|square inch',
    'Square feet': 'ft2|ft²|sqft|sq ft|square foot',
    'Square yards': 'yd2|yd²|sq yd',
    Acres: 'ac',
    Hectares: 'ha',
    'Square miles': 'mi2|mi²|sq mi',
    Milliliters: 'ml',
    Liters: 'l|ltr',
    'Cubic meters': 'm3|m³',
    'US fluid ounces': 'fl oz|fluid ounce|fluid ounces|oz',
    'US cups': 'cup|cups',
    'US pints': 'pt|pint|pints',
    'US quarts': 'qt|quart|quarts',
    'US gallons': 'gal|gallon|gallons',
    'US tablespoons': 'tbsp|tablespoon|tablespoons',
    Seconds: 'sec|secs|s',
    Minutes: 'min|mins',
    Hours: 'hr|hrs|h',
    Bytes: 'b',
    Kilobytes: 'kb',
    Megabytes: 'mb',
    Gigabytes: 'gb',
    Terabytes: 'tb',
    Pascals: 'pa',
    Kilopascals: 'kpa',
    'Pounds per square inch': 'psi',
    Atmospheres: 'atm',
    'Millimeters of mercury': 'mmhg',
    Joules: 'j',
    Kilojoules: 'kj',
    Calories: 'cal',
    Kilocalories: 'kcal',
    'Watt-hours': 'wh',
    'Kilowatt-hours': 'kwh',
    'British thermal units': 'btu',
    Degrees: 'deg|°',
    Radians: 'rad|rads',
    b: 'byte|bytes',
    kb: 'kilobyte|kilobytes',
    mb: 'megabyte|megabytes',
    gb: 'gigabyte|gigabytes',
    tb: 'terabyte|terabytes',
    pb: 'petabyte|petabytes',
};

const AMOUNT = String.raw`(?<![\w.,])([-−]?(?:\d[\d,]*(?:\.\d+)?|\.\d+))`;

const numberOf = (text: string) => {
    const plain = text.replace('−', '-');
    return Number(
        /^-?\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(plain)
            ? plain.replaceAll(',', '')
            : plain.replace(',', '.'),
    );
};

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

function unitsOf(choices: readonly string[]) {
    const units = new Map<string, string>();
    for (const choice of choices) {
        const name = choice.toLowerCase();
        for (const word of [name, name.replace(/s$/, ''), ...(SHORT[choice]?.split('|') ?? [])])
            if (!units.has(word)) units.set(word, choice);
    }
    return units;
}

type UnitWords = Partial<Record<'from' | 'to' | 'unit' | 'category', string>> & { value?: number };

export function unitWords(toolId: string, ask: string): UnitWords {
    const fields = settingsFor(toolId, '')?.f ?? [];
    const fromKey = fields.some((field) => field.key === 'unit') ? 'unit' : 'from';
    const units = unitsOf(fields.find((field) => field.key === fromKey)?.c ?? []);
    const any = [...units.keys()]
        .sort((a, b) => b.length - a.length)
        .map(escaped)
        .join('|');
    const text = americanUnit(ask).toLowerCase();
    const unit = `(${any})(?![\\w/²³°])`;
    const said = text.match(
        new RegExp(`${AMOUNT}\\s*${unit}(?:\\s*(?:to|in|into|as|=|->|→)\\s*(?:an?\\s+)?${unit})?`),
    );
    if (!said) return {};
    const wanted = said[3] ?? text.match(new RegExp(`how many\\s+${unit}`))?.[1];
    const from = units.get(said[2] ?? '');
    const to = units.get(wanted ?? '');
    return {
        value: numberOf(said[1] ?? ''),
        [fromKey]: from,
        ...(fromKey === 'from' ? { to } : {}),
        ...(fields.some((field) => field.key === 'category') && from
            ? { category: quantityOf(from) }
            : {}),
    };
}

console.assert(
    JSON.stringify(unitWords('length-converter', 'convert 1,500 km to miles')) ===
        '{"value":1500,"from":"Kilometers","to":"Miles"}' &&
        unitWords('length-converter', '10 in in cm').to === 'Centimeters' &&
        unitWords('length-converter', 'how many feet are in 2 metres').to === 'Feet' &&
        unitWords('temperature-converter', '-40°F to C').value === -40 &&
        unitWords('volume-converter', '1,5 litres in cups').value === 1.5 &&
        unitWords('unit-converter', '3 kwh to joules').category === 'Energy' &&
        unitWords('length-converter', 'convert metres to feet').value === undefined,
    'an amount and its units are read from a sentence',
);
