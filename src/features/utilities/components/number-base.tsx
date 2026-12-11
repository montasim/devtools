import { BinaryCodeIcon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo } from 'react';

import {
    BIT_WIDTHS,
    STANDARD_BASES,
    type NumberBaseState,
} from '@legacy/number-base/utils/number-base-operations';
import { Checkbox } from '@/components/ui/checkbox';
import { useHandedInput } from '@/features/library/paste-input';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import { numberRows, RADIX_NAME, readNumber } from '../convert';
import { usePreference } from '../preferences';
import { rowsReport, TextBox, ValueRows, type ValueRow } from './kit';

/** Number base: a number in the bar, read in a base you pick, shown in every base below. */
export default function NumberBase({ operation }: { operation: Operation }) {
    const [input, setInput] = usePreference('number-base.input', '');
    useHandedInput(operation.initialInput, input, setInput);
    const [radix, setRadix] = usePreference('number-base.radix', '10');
    const [bits, setBits] = usePreference<'8' | '16' | '32' | '64'>('number-base.bits', '32');
    const [signed, setSigned] = usePreference('number-base.signed', false);
    const [custom, setCustom] = usePreference('number-base.custom', '36');

    const read = readNumber(input, Number(radix));
    const { valid, value: readValue, radix: readRadix } = read;

    const rows = useMemo<ValueRow[]>(
        () =>
            valid
                ? numberRows(
                      readValue,
                      readRadix,
                      Number(bits) as NumberBaseState['bitWidth'],
                      signed,
                      Number(custom),
                  )
                : [],
        [valid, readValue, readRadix, signed, bits, custom],
    );

    const { publish } = operation;
    useEffect(() => {
        publish(rows.length ? rowsReport(rows, `Number ${input.trim()}`) : undefined);
    }, [input, publish, rows]);

    return (
        <Card label="Number base converter">
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    rows.length > 0 && (
                        <ResultActions operation={operation} filename="number-bases.txt" />
                    )
                }
            >
                <TextBox
                    label="Number"
                    icon={BinaryCodeIcon}
                    value={input}
                    onChange={setInput}
                    placeholder="255, 0xff, 0b1111_1111 or 0o377"
                    mono
                    className="sm:max-w-sm"
                    invalid={
                        input.trim() && !valid
                            ? `Not a ${RADIX_NAME[read.radix] ?? `base ${read.radix}`} number`
                            : undefined
                    }
                />
                <BarSelect
                    label="Read as"
                    value={radix}
                    onChange={setRadix}
                    options={STANDARD_BASES.map((b) => ({
                        value: String(b.radix),
                        label: b.label,
                    }))}
                />
                <BarSelect
                    label="Bits"
                    value={bits}
                    onChange={setBits}
                    options={BIT_WIDTHS.map((w) => ({
                        value: String(w) as typeof bits,
                        label: `${w}-bit`,
                    }))}
                />
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-700 dark:text-slate-200">
                    <Checkbox checked={signed} onCheckedChange={(c) => setSigned(c === true)} />
                    Signed
                </label>
                <BarSelect
                    label="Also in base"
                    value={custom}
                    onChange={setCustom}
                    options={Array.from({ length: 35 }, (_, i) => ({
                        value: String(i + 2),
                        label: String(i + 2),
                    }))}
                />
                {read.fromPrefix && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                        Read as {RADIX_NAME[read.radix]} (from its prefix)
                    </span>
                )}
            </Bar>
            <Motion
                motionKey={valid ? 'ok' : input.trim() ? 'error' : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {!input.trim() ? (
                    <Empty task="number-base-convert" title="Every base will appear here">
                        Type a number in the bar above. Prefixes work too: 0x for hex, 0b for
                        binary, 0o for octal; underscores are ignored.
                    </Empty>
                ) : !valid ? (
                    <div className="p-4">
                        <ToolError
                            message={`“${input.trim()}” has digits a ${RADIX_NAME[read.radix] ?? `base-${read.radix}`} number can’t have. Pick another base under “Read as”, or check the digits.`}
                        />
                    </div>
                ) : (
                    <ValueRows rows={rows} />
                )}
            </Motion>
        </Card>
    );
}
