import { businessFields, computeBusiness } from './business-math';
import { computeDaily, dailyFields } from './daily';
import { computeDate, dateFields } from './date-time';
import { computeMath, mathFields } from './math';
import { computeMoney, moneyFields } from './money';
import { result, type UtilityResult } from './result';
import {
    asText,
    choose,
    isBarcode,
    valuesFor,
    type EverydaySlug,
    type UtilitySetting,
    type UtilityValues,
} from './specs';
import { convertMeasure, measureTasks, unitFields } from './units';

const formats = ['Code 128', 'EAN-13', 'EAN-8', 'UPC-A', 'Code 39'] as const;
const encoders = {
    'Code 128': 'code128',
    'EAN-13': 'ean13',
    'EAN-8': 'ean8',
    'UPC-A': 'upca',
    'Code 39': 'code39',
} as const;
type BarcodeFormat = keyof typeof encoders;
const barcodeSamples: Record<BarcodeFormat, string> = {
    'Code 128': 'DEVTOOLS-12345',
    'EAN-13': '400638133393',
    'EAN-8': '9638507',
    'UPC-A': '03600029145',
    'Code 39': 'DEVTOOLS-12345',
};
function barcodeFormat(slug: EverydaySlug, value?: string): BarcodeFormat {
    return slug === 'ean-13'
        ? 'EAN-13'
        : slug === 'upc-a'
          ? 'UPC-A'
          : (formats.find((format) => format === value) ?? 'Code 128');
}
export function utilityFields(
    slug: EverydaySlug,
    state: UtilityValues = {},
): readonly UtilitySetting[] {
    if (Object.hasOwn(measureTasks, slug))
        return unitFields(
            slug as keyof typeof measureTasks,
            typeof state.category === 'string' ? state.category : undefined,
        );
    if (Object.hasOwn(mathFields, slug)) return mathFields[slug as keyof typeof mathFields];
    if (Object.hasOwn(moneyFields, slug)) return moneyFields[slug as keyof typeof moneyFields];
    if (Object.hasOwn(businessFields, slug))
        return businessFields[slug as keyof typeof businessFields];
    if (Object.hasOwn(dateFields, slug)) return dateFields[slug as keyof typeof dateFields];
    if (Object.hasOwn(dailyFields, slug)) return dailyFields[slug as keyof typeof dailyFields];
    if (isBarcode(slug)) {
        const format = barcodeFormat(slug, String(state.format ?? ''));
        return [
            ...(slug === 'barcode' ? [choose('format', 'Barcode format', formats)] : []),
            asText('value', 'Barcode content', barcodeSamples[format], 'text', 80),
            choose('labels', 'Readable text', ['Show', 'Hide']),
        ];
    }
    return [];
}
export function runUtility(slug: EverydaySlug, state: UtilityValues = {}): UtilityResult {
    const values = valuesFor(utilityFields(slug, state), state);
    if (Object.hasOwn(measureTasks, slug))
        return convertMeasure(slug as keyof typeof measureTasks, values);
    if (Object.hasOwn(mathFields, slug))
        return computeMath(slug as keyof typeof mathFields, values);
    if (Object.hasOwn(moneyFields, slug))
        return computeMoney(slug as keyof typeof moneyFields, values);
    if (Object.hasOwn(businessFields, slug))
        return computeBusiness(slug as keyof typeof businessFields, values);
    if (Object.hasOwn(dateFields, slug))
        return computeDate(slug as keyof typeof dateFields, values);
    if (Object.hasOwn(dailyFields, slug))
        return computeDaily(slug as keyof typeof dailyFields, values);
    throw new Error('This tool uses a dedicated workspace.');
}
export async function runBarcode(slug: EverydaySlug, state: UtilityValues) {
    const values = valuesFor(utilityFields(slug, state), state);
    const format = barcodeFormat(slug, String(values.format ?? ''));
    let value = String(values.value).trim();
    const digits = format === 'EAN-13' ? 12 : format === 'EAN-8' ? 7 : format === 'UPC-A' ? 11 : 0;
    if (digits) {
        if (!/^\d+$/.test(value) || (value.length !== digits && value.length !== digits + 1))
            throw new Error('Enter ' + digits + ' digits, optionally followed by the check digit.');
        const body = value.slice(0, digits);
        const sum = [...body]
            .reverse()
            .reduce((total, char, index) => total + Number(char) * (index % 2 ? 1 : 3), 0);
        const check = String((10 - (sum % 10)) % 10);
        if (value.length > digits && value[digits] !== check)
            throw new Error('Invalid check digit. Expected ' + check + '.');
        value = body + check;
    } else if (format === 'Code 39') {
        value = value.toUpperCase();
        if (!/^[A-Z0-9 .$+/%-]{1,80}$/.test(value))
            throw new Error(
                'Code 39 accepts letters, digits, spaces and the characters . $ + / % -',
            );
    } else if (!/^[ -~]{1,80}$/.test(value))
        throw new Error('Enter up to 80 printable ASCII characters.');
    const { toSVG } = await import('@bwip-js/browser');
    const svg = toSVG({
        bcid: encoders[format],
        text: value,
        scale: 3,
        height: 16,
        includetext: values.labels === 'Show',
        padding: 10,
        backgroundcolor: 'ffffff',
    });
    return { format, value, svg, summary: result({ Format: format, Value: value }) };
}
export function utilityText(output: UtilityResult) {
    return output.rows.map(({ label, value }) => label + ': ' + value).join('\n');
}
export function utilityCsv(output: UtilityResult) {
    const table = output.table;
    const quote = (value: string | number) => '"' + String(value).replaceAll('"', '""') + '"';
    return table
        ? [table.columns, ...table.rows].map((row) => row.map(quote).join(',')).join('\r\n')
        : '';
}
