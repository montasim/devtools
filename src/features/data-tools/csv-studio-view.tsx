import { Cancel01Icon, UndoIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { KeyValue } from '@/components/workspace/mode';
import { cn } from '@/lib/utils';

import type { CsvStudioOptions, profileColumns } from './csv-studio';

export type ColumnProfile = ReturnType<typeof profileColumns>[number];
const counts = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

/** The rows as a table: sticky header, row numbers, missing cells tinted; a header picks its column. */
export function CsvTable({
    headers,
    rows,
    picked,
    onPick,
    isMissing,
}: {
    headers: string[];
    rows: string[][];
    picked: number;
    onPick: (column: number) => void;
    isMissing: (cell: string) => boolean;
}) {
    return (
        <div className="min-h-0 flex-1 overflow-auto">
            <table className="w-max min-w-full border-separate border-spacing-0 text-[12.5px] tabular-nums">
                <thead>
                    <tr>
                        <th className="sticky top-0 left-0 z-20 border-r border-b border-line bg-surface-2 px-2.5 py-1.5 text-right font-medium text-subtle">
                            #
                        </th>
                        {headers.map((name, i) => (
                            <th
                                key={i}
                                aria-sort="none"
                                className={cn(
                                    'sticky top-0 z-10 border-b border-line bg-surface-2 p-0 text-left font-semibold text-ink',
                                    i === picked && 'bg-brand-soft text-brand',
                                )}
                            >
                                <button
                                    type="button"
                                    aria-pressed={i === picked}
                                    title={'Show the profile of ' + name}
                                    onClick={() => onPick(i)}
                                    className="w-full px-2.5 py-1.5 text-left whitespace-nowrap hover:text-brand"
                                >
                                    {name || 'Column ' + (i + 1)}
                                </button>
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, r) => (
                        <tr key={r}>
                            <td className="sticky left-0 border-r border-b border-line bg-surface px-2.5 py-1 text-right text-subtle">
                                {r + 1}
                            </td>
                            {headers.map((_, i) => {
                                const cell = row[i] ?? '';
                                const missing = isMissing(cell);
                                return (
                                    <td
                                        key={i}
                                        className={cn(
                                            'max-w-80 truncate border-b border-line px-2.5 py-1 whitespace-nowrap',
                                            i === picked && 'bg-brand-soft/40',
                                            missing && 'bg-warn-soft text-warn italic',
                                        )}
                                    >
                                        {missing ? cell.trim() || 'missing' : cell}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** The picked column's profile: type, numbers, missing count and a small distribution. */
export function ColumnSummary({ column }: { column: ColumnProfile }) {
    const stats = 'stats' in column ? column.stats : undefined;
    const bars = 'distribution' in column ? column.distribution : undefined;
    const peak = Math.max(1, ...(bars ?? []).map((bin) => bin.count));
    return (
        <>
            {'type' in column && <KeyValue name="Type">{column.type}</KeyValue>}
            {stats && (
                <>
                    <KeyValue name="Mean">{counts.format(stats.mean)}</KeyValue>
                    <KeyValue name="Min · max">
                        {counts.format(stats.min)} · {counts.format(stats.max)}
                    </KeyValue>
                </>
            )}
            {'distinct' in column && (
                <KeyValue name="Distinct">{column.distinct.toLocaleString()}</KeyValue>
            )}
            <KeyValue name="Missing">{column.missing.toLocaleString()}</KeyValue>
            {bars && bars.length > 1 && (
                <div className="flex h-12 items-end gap-[3px]" aria-hidden>
                    {bars.map((bin, i) => (
                        <span
                            key={i}
                            className="flex-1 rounded-t-sm bg-brand/70"
                            style={{ height: Math.max(4, (bin.count / peak) * 100) + '%' }}
                        />
                    ))}
                </div>
            )}
            {!stats && 'top' in column && column.top.length > 0 && (
                <p className="m-0 text-xs text-subtle">
                    Most common: {column.top[0].value} ({column.top[0].count.toLocaleString()})
                </p>
            )}
        </>
    );
}

export type CleaningStep = { label: string; undo: Partial<CsvStudioOptions> };

/** The cleaning and sorting now applied, in words, each with what turns it off again. */
export function cleaningSteps(o: CsvStudioOptions, firstColumn: string, duplicates: number) {
    const column = o.column || firstColumn;
    const steps: CleaningStep[] = [];
    if (o.trim) steps.push({ label: 'Trim spaces', undo: { trim: false } });
    if (o.dropEmpty) steps.push({ label: 'Drop empty rows', undo: { dropEmpty: false } });
    if (o.deduplicate)
        steps.push({
            label: 'Remove duplicates · ' + duplicates.toLocaleString(),
            undo: { deduplicate: false },
        });
    if (o.normalize !== 'keep')
        steps.push({ label: `Normalize ${column} · ${o.normalize}`, undo: { normalize: 'keep' } });
    if (o.rename) steps.push({ label: `Rename ${column} to ${o.rename}`, undo: { rename: '' } });
    if (o.cleanSplit)
        steps.push({ label: `Split ${column} on “${o.splitOn}”`, undo: { cleanSplit: false } });
    if (o.sortBy)
        steps.push({
            label: `Sort by ${o.sortBy}${o.descending ? ', descending' : ''}`,
            undo: { sortBy: '', descending: false },
        });
    if (o.filterText.trim() || o.filter === 'empty' || o.filter === 'not-empty')
        steps.push({
            label: `Filter ${o.filterBy || 'all columns'} · ${o.filter.replace('-', ' ')}${
                o.filter === 'empty' || o.filter === 'not-empty' ? '' : ` “${o.filterText}”`
            }`,
            undo: { filterText: '', filter: 'contains', filterBy: '' },
        });
    return steps;
}

export function StepList({
    steps,
    onRemove,
    canUndo,
    onUndo,
}: {
    steps: CleaningStep[];
    onRemove: (step: CleaningStep) => void;
    canUndo: boolean;
    onUndo: () => void;
}) {
    return (
        <>
            {steps.length ? (
                <ol className="m-0 grid list-none gap-1 p-0">
                    {steps.map((step) => (
                        <li
                            key={step.label}
                            className="flex items-center gap-2 rounded-md border border-line px-2 py-1"
                        >
                            <span className="size-1.5 shrink-0 rounded-full bg-brand" />
                            <span className="min-w-0 flex-1 truncate">{step.label}</span>
                            <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={'Remove step: ' + step.label}
                                onClick={() => onRemove(step)}
                            >
                                <HugeiconsIcon icon={Cancel01Icon} />
                            </Button>
                        </li>
                    ))}
                </ol>
            ) : (
                <p className="m-0 text-subtle">
                    No steps yet. Add one below; each change can be undone.
                </p>
            )}
            <Button
                variant="outline"
                size="sm"
                disabled={!canUndo}
                onClick={onUndo}
                className="justify-self-start"
            >
                <HugeiconsIcon icon={UndoIcon} />
                Undo
            </Button>
        </>
    );
}
