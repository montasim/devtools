import type { UtilityValues } from './specs';

export interface UtilityTable {
    columns: string[];
    rows: (string | number)[][];
}
export interface UtilityResult {
    rows: { label: string; value: string }[];
    table?: UtilityTable;
}
export const displayNumber = (value: number): string => {
    if (!Number.isFinite(value))
        throw new Error('The result is outside the supported numeric range.');
    if (value === 0) return '0';
    return String(Number(value.toPrecision(12)));
};
export const result = (
    entries: Record<string, string | number | bigint>,
    table?: UtilityTable,
): UtilityResult => ({
    rows: Object.entries(entries).map(([label, value]) => ({
        label,
        value: typeof value === 'number' ? displayNumber(value) : String(value),
    })),
    table,
});
export const n = (values: UtilityValues, key: string) => Number(values[key]);
export const s = (values: UtilityValues, key: string) => String(values[key]);
// Two decimals read as a percentage; tiny shares keep three significant digits instead of 0%.
export const percent = (value: number) =>
    displayNumber(Math.abs(value) >= 1 ? Number(value.toFixed(2)) : Number(value.toPrecision(3))) +
    '%';
export const amount = (value: number) => {
    if (!Number.isFinite(value)) throw new Error('The projected amount is too large.');
    return value.toFixed(2);
};
export function nonzero(value: number, label: string) {
    if (!value) throw new Error(label + ' must be different from zero.');
    return value;
}
export const gcd = (a: bigint, b: bigint): bigint => {
    for (; b; [a, b] = [b, a % b]) {
        /* Euclidean division */
    }
    return a < 0n ? -a : a;
};
export const integer = (value: string) => {
    if (!/^[+-]?\d{1,120}$/.test(value.trim()))
        throw new Error('Enter a whole number with up to 120 digits.');
    return BigInt(value);
};
