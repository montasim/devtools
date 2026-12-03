import { SquareLock01Icon, TextIcon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useState } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { ResultActions } from '@/features/security/components/security-results';
import { Bar, Card, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import {
    emptyMode,
    explain,
    fromOctal,
    fromSymbolic,
    octalModeError,
    PRESETS,
    RIGHTS,
    symbolicModeError,
    toOctal,
    toSymbolic,
    WHO,
    type Mode,
    type Right,
    type Who,
} from '../chmod';
import { usePreference } from '../preferences';
import { Chips, rowsReport, Section, TextBox, ValueRows, type ValueRow } from './kit';

const WHO_LABEL: Record<Who, string> = { owner: 'Owner', group: 'Group', others: 'Others' };
const RIGHT_LABEL: Record<Right, string> = { read: 'Read', write: 'Write', execute: 'Execute' };
const SPECIAL = [
    { key: 'setuid', label: 'Setuid' },
    { key: 'setgid', label: 'Setgid' },
    { key: 'sticky', label: 'Sticky' },
] as const;

/** chmod: a mode typed (755 or rwxr-xr-x) or ticked, and every way to write it. */
export default function Chmod({ operation }: { operation: Operation }) {
    const [text, setText] = usePreference('chmod.mode', '755');
    // What is typed in the letters box while it is being edited; null: it follows the digits
    const [letters, setLetters] = useState<string | null>(null);
    const mode = useMemo(
        () => (letters === null ? fromOctal(text) : fromSymbolic(letters)),
        [letters, text],
    );
    const octalError = letters === null && text.trim() ? octalModeError(text) : '';
    const lettersError = letters?.trim() ? symbolicModeError(letters) : '';
    const setOctal = (v: string) => {
        setLetters(null);
        setText(v);
    };
    const setSymbolic = (v: string) => {
        setLetters(v);
        const m = fromSymbolic(v);
        if (m) setText(toOctal(m));
    };
    // Ticking a box writes the new mode back as digits
    const toggle = (change: (m: Mode) => Mode) =>
        setOctal(toOctal(change(structuredClone(mode ?? emptyMode()))));

    const rows = useMemo<ValueRow[]>(() => {
        if (!mode) return [];
        const e = explain(mode);
        return [
            { label: 'Octal', value: e.octal, current: true },
            { label: 'Symbolic', value: e.symbolic },
            { label: 'Command', value: e.command },
            { label: 'With letters', value: e.commandSymbolic },
            ...WHO.map((w) => ({ label: WHO_LABEL[w], value: `Can ${e.meaning[w]}`, plain: true })),
            ...(e.warnings.length
                ? [{ label: 'Watch out', value: e.warnings.join(' '), plain: true }]
                : []),
        ];
    }, [mode]);

    const { publish } = operation;
    useEffect(() => {
        publish(rows.length ? { ...rowsReport(rows), text: rows[2].value } : undefined);
    }, [publish, rows]);

    return (
        <Card label="chmod calculator">
            <Bar
                className="gap-x-3"
                actions={
                    rows.length > 0 && (
                        <ResultActions
                            operation={operation}
                            copyLabel="command"
                            filename="chmod.txt"
                        />
                    )
                }
            >
                <TextBox
                    label="Octal"
                    icon={SquareLock01Icon}
                    value={letters === null ? text : mode ? toOctal(mode) : ''}
                    onChange={setOctal}
                    placeholder="755"
                    mono
                    invalid={octalError || undefined}
                    className="sm:max-w-40"
                />
                <TextBox
                    label="Symbolic"
                    icon={TextIcon}
                    value={letters ?? (mode ? toSymbolic(mode) : '')}
                    onChange={setSymbolic}
                    placeholder="rwxr-xr-x"
                    mono
                    invalid={lettersError || undefined}
                    className="sm:max-w-48"
                />
                <Chips
                    label="Common modes"
                    items={PRESETS.map((p) => ({ ...p, label: p.value }))}
                    value={
                        (PRESETS.find((p) => mode && p.value === toOctal(mode))?.value ??
                            null) as never
                    }
                    onChange={setOctal}
                />
            </Bar>
            <div className="ws-scroll min-h-0 flex-1 overflow-y-auto">
                <Section title="Permissions">
                    <div className="grid grid-cols-2 gap-x-6 gap-y-4 p-4 sm:grid-cols-4">
                        {WHO.map((w) => (
                            <fieldset key={w} className="grid gap-2">
                                <legend className="mb-2 text-sm font-medium">{WHO_LABEL[w]}</legend>
                                {RIGHTS.map((r) => (
                                    <label key={r} className="flex items-center gap-2 text-sm">
                                        <Checkbox
                                            checked={!!mode?.[w][r]}
                                            onCheckedChange={(on) =>
                                                toggle((m) => ((m[w][r] = on), m))
                                            }
                                        />
                                        {RIGHT_LABEL[r]}
                                    </label>
                                ))}
                            </fieldset>
                        ))}
                        <fieldset className="grid gap-2">
                            <legend className="mb-2 text-sm font-medium">Special</legend>
                            {SPECIAL.map((s) => (
                                <label key={s.key} className="flex items-center gap-2 text-sm">
                                    <Checkbox
                                        checked={!!mode?.[s.key]}
                                        onCheckedChange={(on) =>
                                            toggle((m) => ((m[s.key] = on), m))
                                        }
                                    />
                                    {s.label}
                                </label>
                            ))}
                        </fieldset>
                    </div>
                </Section>
                <Section title="Result">
                    <Motion motionKey={mode ? 'mode' : 'error'}>
                        {mode ? (
                            <ValueRows rows={rows} />
                        ) : (
                            <p className="p-4 text-sm text-slate-600 dark:text-slate-300">
                                {octalError || lettersError
                                    ? 'Fix the mode above to see it written every way.'
                                    : 'Type a mode above, pick a common one, or tick the boxes.'}
                            </p>
                        )}
                    </Motion>
                </Section>
            </div>
        </Card>
    );
}
