import {
    convertAll,
    convertCustomRadix,
    getAsciiRepresentation,
    getBitRepresentation,
    isValidForRadix,
    type NumberBaseState,
} from '@legacy/number-base/utils/number-base-operations';
import type { ParsedTimestamp } from '@legacy/timestamp/utils/timestamp-operations';
import {
    BINARY_UNITS,
    convertToAllDataSizes,
    convertToAllTimeDurations,
    DECIMAL_UNITS,
    type UnitSystem,
} from '@legacy/unit/utils/unit-operations';

import type { ValueRow } from './components/kit';

/*
 * What the Timestamp, Units and Number base pages show, as rows: the pages and their REST API
 * (src/features/api/convert-endpoints.ts) both build their results here.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/** Every way of writing a moment. `zone` and `locale` are for "Your time" (the page: the browser's). */
export function timestampRows(parsed: ParsedTimestamp, zone: string, locale?: string): ValueRow[] {
    const d = new Date(parsed.unixMs);
    return [
        { label: 'Unix seconds', value: String(parsed.unix) },
        { label: 'Unix milliseconds', value: String(parsed.unixMs) },
        { label: 'ISO 8601', value: parsed.iso, detail: 'UTC' },
        { label: 'RFC 2822', value: parsed.utcString, detail: 'UTC, for headers and email' },
        {
            label: 'Your time',
            value: d.toLocaleString(locale, {
                dateStyle: 'full',
                timeStyle: 'long',
                timeZone: zone,
            }),
            detail: zone,
            plain: true,
        },
        {
            label: 'Date',
            value: `${parsed.year}-${pad(parsed.month)}-${pad(parsed.day)}`,
            detail: 'UTC',
        },
        {
            label: 'Time',
            value: `${pad(parsed.hour)}:${pad(parsed.minute)}:${pad(parsed.second)}`,
            detail: 'UTC',
        },
        { label: 'Day of week', value: parsed.dayOfWeek, plain: true },
    ];
}

// ---------- Number base ----------

const PREFIX_RADIX: Record<string, number> = { '0b': 2, '0o': 8, '0x': 16 };
export const RADIX_NAME: Record<number, string> = {
    2: 'binary',
    8: 'octal',
    10: 'decimal',
    16: 'hex',
};

/**
 * Which base to read the value in: a 0b / 0o / 0x prefix decides, except in hex, where "0b1F" is a
 * hex number. The value is returned so the converter strips only a prefix that matches.
 */
export function readNumber(
    raw: string,
    chosen: number,
): { value: string; radix: number; fromPrefix: boolean; valid: boolean } {
    const v = raw.trim().replace(/\s+/g, '');
    const prefix = v.slice(0, 2).toLowerCase();
    const radix = PREFIX_RADIX[prefix];
    const read =
        radix && !(chosen === 16 && prefix === '0b')
            ? { value: v, radix, fromPrefix: radix !== chosen }
            : // A leading "0b…" in hex is digits, not a prefix: keep it from being stripped
              { value: /^0[box]/i.test(v) ? `0${v}` : v, radix: chosen, fromPrefix: false };
    return { ...read, valid: !!read.value && isValidForRadix(read.value, read.radix) };
}

/** A number (already read) in every base, plus a custom base, its bits and its ASCII character. */
export function numberRows(
    value: string,
    radix: number,
    bits: NumberBaseState['bitWidth'],
    signed: boolean,
    custom: number,
): ValueRow[] {
    const state: NumberBaseState = {
        inputValue: value,
        inputRadix: radix,
        isSigned: signed,
        bitWidth: bits,
    };
    const out: ValueRow[] = convertAll(state).map((r) => ({
        label: r.label,
        value: `${r.prefix}${r.value}`,
        detail: `Base ${r.radix}`,
        current: r.radix === radix,
    }));
    const c = convertCustomRadix(state, custom);
    if (![2, 8, 10, 16].includes(custom))
        out.push({ label: `Base ${custom}`, value: c.value, detail: 'Custom base' });
    const bitView = getBitRepresentation(state);
    if (bitView) out.push({ label: 'Bits', value: bitView, detail: `${bits}-bit` });
    const ascii = getAsciiRepresentation(state);
    if (ascii)
        out.push({
            label: 'ASCII',
            value:
                ascii.charCodeAt(0) < 32 || ascii.charCodeAt(0) === 127
                    ? `control ${ascii.charCodeAt(0)}`
                    : ascii,
            detail: `U+${ascii.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`,
        });
    return out;
}

// ---------- Units ----------

/** A data unit in a system; one from the other system (gb in binary) becomes its equivalent (gib). */
export function dataUnitIn(unit: string, system: UnitSystem) {
    const units = system === 'binary' ? BINARY_UNITS : DECIMAL_UNITS;
    const other = system === 'binary' ? DECIMAL_UNITS : BINARY_UNITS;
    return (
        units.find((u) => u.id === unit) ??
        units[
            Math.max(
                0,
                other.findIndex((u) => u.id === unit),
            )
        ]
    );
}

export const dataRows = (value: number, unit: string, system: UnitSystem): ValueRow[] =>
    convertToAllDataSizes(value, unit, system).map((r) => ({
        label: r.unit.shortLabel,
        value: `${r.formatted} ${r.unit.shortLabel}`,
        detail: r.unit.label,
        current: r.unit.id === unit,
    }));

export const timeRows = (value: number, unit: string): ValueRow[] =>
    convertToAllTimeDurations(value, unit).map((r) => ({
        label: r.unit.shortLabel,
        value: `${r.formatted} ${r.unit.shortLabel}`,
        detail: r.unit.label,
        current: r.unit.id === unit,
    }));

/** "1 d, 2 h, 3 min": the largest four parts. */
export function readable(seconds: number): string {
    if (!seconds) return '0 s';
    if (Math.abs(seconds) < 1) return `${parseFloat((seconds * 1000).toPrecision(4))} ms`;
    const parts: string[] = [];
    let left = Math.abs(seconds);
    for (const [size, name] of [
        [31536000, 'yr'],
        [86400, 'd'],
        [3600, 'h'],
        [60, 'min'],
        [1, 's'],
    ] as const) {
        const n = Math.floor(left / size);
        if (n) parts.push(`${n} ${name}`);
        left -= n * size;
    }
    return (seconds < 0 ? '−' : '') + parts.slice(0, 4).join(', ');
}
