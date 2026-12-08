import { Calendar03Icon, CalendarAdd01Icon, Coffee02Icon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Bar, BarSelect, Card, Empty, Motion } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import {
    addedRows,
    addTo,
    difference,
    differenceRows,
    holidaysOf,
    type Unit,
    UNITS,
} from '../dates';
import { usePreference } from '../preferences';
import { NumberField, rowsReport, TextBox, ValueRows, type ValueRow } from './kit';

const UNIT_OPTIONS = UNITS.map((u) => ({ value: u, label: u[0].toUpperCase() + u.slice(1) }));
const DIRECTIONS = [
    { value: 'add', label: 'Add' },
    { value: 'subtract', label: 'Subtract' },
] as const;

type Outcome = { rows: ValueRow[]; heading: string } | { error: string } | null;

/** Date calculator: the time between two dates, or a date plus or minus a duration. */
export default function DateCalc({ operation, task }: { operation: Operation; task: TaskId }) {
    const adding = task === 'timestamp-add';
    const [start, setStart] = usePreference('dates.start', '');
    const [end, setEnd] = usePreference('dates.end', '');
    const [includeEnd, setIncludeEnd] = usePreference('dates.includeEnd', false);
    const [holidayText, setHolidayText] = usePreference('dates.holidays', '');
    const [direction, setDirection] = usePreference<'add' | 'subtract'>('dates.direction', 'add');
    const [amount, setAmount] = usePreference('dates.amount', 30);
    const [unit, setUnit] = usePreference<Unit>('dates.unit', 'days');
    const datesReady = !!start && (adding || !!end);

    const holidays = useMemo(() => holidaysOf(holidayText), [holidayText]);
    const holidaysUsed = !adding || unit === 'business days';
    const badHoliday =
        holidaysUsed && holidays.bad.length
            ? `Not a date: ${holidays.bad.slice(0, 3).join(', ')} (use YYYY-MM-DD)`
            : undefined;

    const outcome = useMemo<Outcome>(() => {
        if (!start || (!adding && !end)) return null;
        try {
            if (adding) {
                if (!Number.isFinite(amount)) return { error: 'Enter how many to add.' };
                const a = addTo(
                    start,
                    direction === 'subtract' ? -amount : amount,
                    unit,
                    holidays.days,
                );
                const rows = addedRows(a).map((r, i) => ({ ...r, current: i === 0 }));
                return {
                    rows,
                    heading: `${a.start} ${direction === 'subtract' ? '−' : '+'} ${amount} ${unit}`,
                };
            }
            const d = difference(start, end, { includeEnd, holidays: holidays.days });
            const rows = differenceRows(d).map((r, i) => ({
                ...r,
                plain: i === 0,
                current: i === 0,
            }));
            return { rows, heading: `From ${d.start} to ${d.end}` };
        } catch (e) {
            return { error: (e as Error).message };
        }
    }, [adding, amount, direction, end, holidays.days, includeEnd, start, unit]);

    const { publish } = operation;
    useEffect(() => {
        publish(
            outcome && 'rows' in outcome ? rowsReport(outcome.rows, outcome.heading) : undefined,
        );
    }, [outcome, publish]);

    const dateBox = (label: string, value: string, set: (v: string) => void) => (
        <TextBox
            label={label}
            type="date"
            icon={adding ? CalendarAdd01Icon : Calendar03Icon}
            value={value}
            onChange={set}
            placeholder="YYYY-MM-DD"
            className="sm:max-w-48"
        />
    );
    return (
        <Card label={adding ? 'Add to a date' : 'Date difference'}>
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    outcome &&
                    'rows' in outcome && (
                        <ResultActions
                            operation={operation}
                            filename={adding ? 'date.txt' : 'date-difference.txt'}
                        />
                    )
                }
            >
                {dateBox('Start date', start, setStart)}
                {adding && datesReady && (
                    <>
                        <BarSelect
                            label="Do"
                            hideLabel
                            value={direction}
                            onChange={setDirection}
                            options={DIRECTIONS}
                        />
                        <NumberField
                            label="Amount"
                            value={amount}
                            onChange={setAmount}
                            min={0}
                            max={100000}
                        />
                        <BarSelect
                            label="Of"
                            value={unit}
                            onChange={setUnit}
                            options={UNIT_OPTIONS}
                        />
                    </>
                )}
                {!adding && dateBox('End date', end, setEnd)}
                {!adding && datesReady && (
                    <label className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <Checkbox
                            checked={includeEnd}
                            onCheckedChange={(c) => setIncludeEnd(c === true)}
                        />
                        Include the end date
                    </label>
                )}
                {datesReady && holidaysUsed && (
                    <TextBox
                        label="Holidays"
                        icon={Coffee02Icon}
                        value={holidayText}
                        onChange={setHolidayText}
                        placeholder="Holidays to skip: 2025-12-25, 2025-12-26"
                        mono
                        invalid={badHoliday}
                        className="sm:max-w-sm"
                    />
                )}
            </Bar>
            <Motion
                motionKey={outcome ? ('rows' in outcome ? 'ok' : 'error') : 'empty'}
                className="ws-scroll min-h-0 flex-1 overflow-y-auto"
            >
                {!outcome ? (
                    <Empty
                        task={task}
                        title={
                            adding
                                ? 'The new date will appear here'
                                : start || end
                                  ? start
                                      ? 'Pick an end date'
                                      : 'Pick a start date'
                                  : 'The difference will appear here'
                        }
                    >
                        {adding
                            ? 'Pick a start date, then how much to add or subtract.'
                            : start || end
                              ? 'The difference updates as soon as both dates are set.'
                              : 'Pick a start date and an end date in the bar above.'}
                    </Empty>
                ) : 'error' in outcome ? (
                    <div className="p-4">
                        <ToolError message={outcome.error} />
                    </div>
                ) : (
                    <ValueRows rows={outcome.rows} />
                )}
            </Motion>
        </Card>
    );
}
