import { CodeIcon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useState } from 'react';

import {
    configToExpression,
    CRON_FIELDS,
    DAY_SHORT,
    describeExpression,
    fieldConfigToExpression,
    getNextRuns,
    isValidCronExpression,
    MONTH_NAMES,
    parseExpression,
    PRESETS,
    type CronField,
    type CronFieldConfig,
    type FieldMode,
} from '@legacy/cron/utils/cron-operations';
import { useHandedInput } from '@/features/library/paste-input';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { BarSelect, Panel, PICKER_SPLIT } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { SplitMode, StatusNote } from '@/features/security/components/split-mode';
import { StatusSpacer } from '@/components/workspace/mode';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import { CronParts, runRows, useNow } from './cron-view';
import { Chips, NumberField, rowsReport, Section, TextBox, ValueRows, type ValueRow } from './kit';

const MODES = [
    { value: 'every', label: 'Every' },
    { value: 'specific', label: 'Specific' },
    { value: 'range', label: 'Range' },
    { value: 'step', label: 'Step' },
    { value: 'custom', label: 'Custom' },
] as const satisfies readonly { value: FieldMode; label: string }[];

const valueName = (field: CronField, v: number) =>
    field.key === 'month'
        ? MONTH_NAMES[v - 1].slice(0, 3)
        : field.key === 'dayOfWeek'
          ? DAY_SHORT[v]
          : String(v);

/** One field's editor: its mode, then what that mode needs. */
function FieldEditor({
    field,
    config,
    onChange,
}: {
    field: CronField;
    config: CronFieldConfig;
    onChange: (c: CronFieldConfig) => void;
}) {
    const range = Array.from({ length: field.max - field.min + 1 }, (_, i) => field.min + i);
    const clampN = (n: number) =>
        Number.isFinite(n) ? Math.min(field.max, Math.max(field.min, Math.round(n))) : field.min;
    return (
        <Section
            title={field.label}
            actions={
                <>
                    <code className="rounded bg-white px-1.5 py-0.5 font-mono text-xs text-slate-700 ring-1 ring-slate-200 dark:bg-zinc-900 dark:text-slate-200 dark:ring-white/10">
                        {fieldConfigToExpression(config)}
                    </code>
                    <BarSelect
                        label="Mode"
                        value={config.mode}
                        onChange={(mode) => onChange({ ...config, mode, values: [] })}
                        options={MODES}
                    />
                </>
            }
        >
            <div className="px-4 py-3">
                {config.mode === 'every' && (
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                        Every {field.label.toLowerCase()}.
                    </p>
                )}
                {config.mode === 'specific' && (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(2.75rem,1fr))] gap-1.5">
                        {range.map((v) => {
                            const on = config.values.includes(v);
                            return (
                                <button
                                    key={v}
                                    type="button"
                                    aria-pressed={on}
                                    onClick={() =>
                                        onChange({
                                            ...config,
                                            values: on
                                                ? config.values.filter((x) => x !== v)
                                                : [...config.values, v].sort((a, b) => a - b),
                                        })
                                    }
                                    className={cn(
                                        'h-8 rounded-md border text-xs font-medium transition-colors',
                                        on
                                            ? 'border-brand-300 bg-brand-50 text-brand-700 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-300'
                                            : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/10 dark:text-slate-300 dark:hover:bg-white/5',
                                    )}
                                >
                                    {valueName(field, v)}
                                </button>
                            );
                        })}
                    </div>
                )}
                {config.mode === 'range' && (
                    <div className="flex flex-wrap items-center gap-3">
                        <NumberField
                            label="From"
                            value={config.rangeStart}
                            min={field.min}
                            max={field.max}
                            onChange={(n) => onChange({ ...config, rangeStart: clampN(n) })}
                        />
                        <NumberField
                            label="to"
                            value={config.rangeEnd}
                            min={field.min}
                            max={field.max}
                            onChange={(n) => onChange({ ...config, rangeEnd: clampN(n) })}
                        />
                    </div>
                )}
                {config.mode === 'step' && (
                    <div className="flex flex-wrap items-center gap-3">
                        <NumberField
                            label="Every"
                            value={config.stepValue}
                            min={1}
                            max={field.max - field.min + 1}
                            onChange={(n) =>
                                onChange({ ...config, stepValue: Math.max(1, Math.round(n) || 1) })
                            }
                        />
                        <NumberField
                            label={`${field.label.toLowerCase()}s, starting at`}
                            value={config.stepFrom}
                            min={field.min}
                            max={field.max}
                            onChange={(n) => onChange({ ...config, stepFrom: clampN(n) })}
                        />
                    </div>
                )}
                {config.mode === 'custom' && (
                    <TextBox
                        label={`${field.label} expression`}
                        icon={CodeIcon}
                        value={config.customValue}
                        onChange={(customValue) => onChange({ ...config, customValue })}
                        placeholder="*, 1-5, */15, 1,15"
                        mono
                    />
                )}
            </div>
        </Section>
    );
}

/** Cron builder: presets and the five fields on the left; the expression, what it means and when it runs on the right. */
export default function Cron({ operation }: { operation: Operation }) {
    const [expr, setExpr] = usePreference('cron.expression', '0 9 * * 1-5');
    const [draft, setDraft] = useState<string | null>(null);
    const config = useMemo(() => parseExpression(expr), [expr]);
    const check = isValidCronExpression(expr);
    const typed = draft ?? expr;
    const typedCheck = isValidCronExpression(typed);
    useHandedInput(operation.initialInput, typed, (v) => {
        setDraft(v);
        if (isValidCronExpression(v).valid) setExpr(v.trim().replace(/\s+/g, ' '));
    });

    const now = useNow();

    const runs = useMemo<ValueRow[]>(
        () => (check.valid ? runRows(getNextRuns(expr, 6), now) : []),
        [check.valid, expr, now],
    );
    const description = check.valid ? describeExpression(config) : '';

    const { publish } = operation;
    useEffect(() => {
        publish(
            check.valid
                ? {
                      ...rowsReport(runs, `${expr} — ${description}`),
                      text: `${expr}\n${description}`,
                  }
                : undefined,
        );
    }, [check.valid, description, expr, publish, runs]);

    const setField = (key: string, c: CronFieldConfig) => {
        setDraft(null);
        setExpr(configToExpression({ ...config, [key]: c }));
    };
    return (
        <SplitMode
            split={PICKER_SPLIT}
            options={
                <div data-guide="cron-presets" className="flex min-w-0 flex-1 items-center gap-2">
                    <b>Presets</b>
                    <Chips
                        label="Presets"
                        className="no-scrollbar min-w-0 flex-nowrap overflow-x-auto [&>button]:shrink-0"
                        items={PRESETS.map((p) => ({
                            value: p.expression,
                            label: p.label,
                            title: `${p.expression} — ${p.description}`,
                        }))}
                        value={expr}
                        onChange={(e) => {
                            setDraft(null);
                            setExpr(e);
                        }}
                    />
                </div>
            }
            status={
                <>
                    {check.valid ? (
                        <StatusNote tone="ok">Valid</StatusNote>
                    ) : (
                        <StatusNote tone="err">
                            {check.error ?? 'Not a valid cron expression'}
                        </StatusNote>
                    )}
                    {runs[0] && <span>Next run {runs[0].detail}</span>}
                    <StatusSpacer />
                    <span>Updates as you change it</span>
                </>
            }
        >
            <Panel fill title="Schedule">
                <div data-guide="cron-fields">
                    {CRON_FIELDS.map((f) => (
                        <FieldEditor
                            key={f.key}
                            field={f}
                            config={config[f.key]}
                            onChange={(c) => setField(f.key, c)}
                        />
                    ))}
                </div>
            </Panel>
            <Panel
                fill
                title="Expression"
                actions={
                    check.valid && (
                        <ResultActions
                            operation={operation}
                            copyLabel="expression"
                            filename="cron.txt"
                        />
                    )
                }
            >
                <div data-guide="cron-expression" className="grid gap-3 p-4">
                    <CronParts expr={expr} />
                    {check.valid ? (
                        <p
                            key={description}
                            className="sec-swap text-sm text-slate-700 dark:text-slate-200"
                        >
                            {description}
                        </p>
                    ) : (
                        <ToolError message={check.error ?? 'Not a valid cron expression'} />
                    )}
                    <TextBox
                        label="Cron expression"
                        icon={CodeIcon}
                        value={typed}
                        onChange={(v) => {
                            setDraft(v);
                            if (isValidCronExpression(v).valid)
                                setExpr(v.trim().replace(/\s+/g, ' '));
                        }}
                        placeholder="minute hour day month weekday, e.g. */15 9-17 * * 1-5"
                        mono
                        className="sm:max-w-none"
                        invalid={typed.trim() && !typedCheck.valid ? typedCheck.error : undefined}
                    />
                </div>
                <div
                    data-guide="cron-runs"
                    className="border-t border-slate-200 dark:border-white/10"
                >
                    <Section title="Next runs">
                        {runs.length ? (
                            <ValueRows rows={runs} />
                        ) : (
                            <p className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                                {check.valid
                                    ? 'It doesn’t run in the next four years.'
                                    : 'Fix the expression to see when it runs.'}
                            </p>
                        )}
                    </Section>
                </div>
            </Panel>
        </SplitMode>
    );
}
