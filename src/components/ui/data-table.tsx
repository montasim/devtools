import type { ReactNode } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

const MISSING = new Set(['', '—']);

function DataTable({
    columns,
    rows,
    selectedColumn,
    selectedRow,
    checked,
    onCheck,
    addRow,
    separated,
    wrap,
    onRow,
    clip,
    footer,
    report,
    fit,
}: {
    columns: string[];
    rows: string[][];
    selectedColumn?: string;
    selectedRow?: number;
    checked?: boolean[];
    onCheck?: (next: boolean[]) => void;
    addRow?: string;
    separated?: boolean;
    wrap?: boolean;
    onRow?: (index: number) => void;
    clip?: number;
    footer?: ReactNode;
    report?: boolean;
    fit?: boolean;
}) {
    return (
        <div
            className={cn(
                'min-h-0 overflow-auto bg-card',
                fit ? 'max-w-full flex-initial rounded-lg border border-border' : 'flex-1',
                separated && 'mt-1',
            )}
        >
            <table className="w-full border-collapse bg-card text-sm">
                <thead>
                    <tr>
                        {checked ? (
                            <th
                                scope="col"
                                aria-label="Select"
                                className="sticky top-0 w-px border-r border-b border-border bg-secondary px-2.5 py-[7px] text-left first:pl-5"
                            >
                                <Checkbox
                                    className="align-[-2.55px]"
                                    aria-label={
                                        checked.some(Boolean)
                                            ? 'Clear selection'
                                            : 'Select all files'
                                    }
                                    checked={checked.some(Boolean)}
                                    onCheckedChange={(next) =>
                                        onCheck?.(checked.map(() => next === true))
                                    }
                                />
                            </th>
                        ) : null}
                        {columns.map((column) => (
                            <th
                                key={column}
                                scope="col"
                                className={cn(
                                    'sticky top-0 border-r border-b border-border px-2.5 py-[7px] text-left font-semibold whitespace-nowrap first:pl-5',
                                    column === selectedColumn ? 'bg-primary-soft' : 'bg-secondary',
                                )}
                            >
                                {column}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, rowIndex) => (
                        <tr
                            key={rowIndex}
                            aria-selected={onRow ? rowIndex === selectedRow : undefined}
                            tabIndex={onRow ? 0 : undefined}
                            onClick={onRow ? () => onRow(rowIndex) : undefined}
                            onKeyDown={
                                onRow
                                    ? (event) => {
                                          if (event.key !== 'Enter' && event.key !== ' ') return;
                                          event.preventDefault();
                                          onRow(rowIndex);
                                      }
                                    : undefined
                            }
                            className={cn(
                                rowIndex === selectedRow && 'bg-primary-soft',
                                onRow &&
                                    'cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                            )}
                        >
                            {checked ? (
                                <td className="border-r border-b border-border px-2.5 py-1.5 first:pl-5">
                                    <Checkbox
                                        className="align-[-2.55px]"
                                        checked={checked[rowIndex]}
                                        onCheckedChange={(next) =>
                                            onCheck?.(
                                                checked.map((value, index) =>
                                                    index === rowIndex ? next === true : value,
                                                ),
                                            )
                                        }
                                        aria-label={`Select ${row[0] ?? ''}`}
                                    />
                                </td>
                            ) : null}
                            {row.map((value, columnIndex) => {
                                const missing = !report && MISSING.has(value);
                                return (
                                    <td
                                        key={columnIndex}
                                        className={cn(
                                            'border-r border-b border-border px-2.5 py-1.5 first:pl-5',
                                            wrap
                                                ? 'wrap-anywhere whitespace-normal first:whitespace-nowrap'
                                                : 'whitespace-nowrap',
                                            columnIndex === clip &&
                                                'w-full max-w-0 min-w-40 truncate',
                                            columnIndex === 0 &&
                                                columns[0] === '#' &&
                                                'text-muted-foreground',
                                            missing && 'bg-warning-soft text-warning',
                                            !missing &&
                                                columns[columnIndex] === selectedColumn &&
                                                'bg-primary-soft',
                                        )}
                                    >
                                        {missing && value === '' ? 'missing' : value}
                                    </td>
                                );
                            })}
                        </tr>
                    ))}
                    {addRow ? (
                        <tr>
                            {columns.map((column, index) => (
                                <td
                                    key={column}
                                    className="border-r border-b border-border px-2.5 py-1.5 text-muted-foreground first:pl-5"
                                >
                                    {index === 0 ? addRow : null}
                                </td>
                            ))}
                        </tr>
                    ) : null}
                </tbody>
            </table>
            {footer}
        </div>
    );
}

function MoreRows({ children }: { children: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm text-muted-foreground">
            {children}
        </div>
    );
}

function ChartPicture({ svg }: { svg: string }) {
    return (
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-card p-5">
            <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
                alt={/<title>([^<]*)/.exec(svg)?.[1] ?? 'Chart'}
                className="h-auto max-h-full w-full max-w-[900px] rounded-lg border border-border object-contain"
            />
        </div>
    );
}

export { ChartPicture, DataTable, MoreRows };
