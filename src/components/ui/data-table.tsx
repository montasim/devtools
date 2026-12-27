import type { ReactNode } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { reportCell } from '@/lib/bangla-reports';
import { t, tMeaning } from '@/lib/language';

const MISSING = new Set(['', '—']);
const NEGATIVE = /^[-−][\d.,]+%?$/;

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
    worded,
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
    worded?: boolean;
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
                                aria-label={t('Select')}
                                className="sticky top-0 w-px border-e border-b border-border bg-secondary px-2.5 py-[7px] text-start first:ps-5"
                            >
                                <Checkbox
                                    className="align-[-2.55px]"
                                    aria-label={
                                        checked.some(Boolean)
                                            ? t('Clear selection')
                                            : t('Select all files')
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
                                    'sticky top-0 border-e border-b border-border px-2.5 py-[7px] text-start font-semibold whitespace-nowrap first:ps-5',
                                    column === selectedColumn ? 'bg-primary-soft' : 'bg-secondary',
                                )}
                            >
                                {worded || report ? tMeaning(column, 'column') : column}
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
                                <td className="border-e border-b border-border px-2.5 py-1.5 first:ps-5">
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
                                        aria-label={t('Select {{a}}', { a: row[0] ?? '' })}
                                    />
                                </td>
                            ) : null}
                            {row.map((value, columnIndex) => {
                                const missing = !report && MISSING.has(value);
                                return (
                                    <td
                                        key={columnIndex}
                                        className={cn(
                                            'border-e border-b border-border px-2.5 py-1.5 first:ps-5',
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
                                        {missing && value === '' ? (
                                            t('missing')
                                        ) : worded || report ? (
                                            NEGATIVE.test(value) ? (
                                                <bdi dir="ltr">
                                                    {reportCell(columns[columnIndex] ?? '', value)}
                                                </bdi>
                                            ) : (
                                                reportCell(columns[columnIndex] ?? '', value)
                                            )
                                        ) : (
                                            <bdi dir="auto">{value}</bdi>
                                        )}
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
                                    className="border-e border-b border-border px-2.5 py-1.5 text-muted-foreground first:ps-5"
                                >
                                    {index === 0 ? t(addRow) : null}
                                </td>
                            ))}
                        </tr>
                    ) : null}
                </tbody>
            </table>
            {t(footer)}
        </div>
    );
}

function MoreRows({ children }: { children: ReactNode }) {
    return (
        <div className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm text-muted-foreground">
            {t(children)}
        </div>
    );
}

function ChartImage({ svg }: { svg: string }) {
    return (
        <img
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`}
            alt={/<title>([^<]*)/.exec(svg)?.[1] ?? t('Chart')}
            className="h-auto max-h-full w-full max-w-[900px] rounded-lg border border-border object-contain"
        />
    );
}

function ChartPicture({ svg }: { svg: string }) {
    return (
        <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto bg-card p-5">
            <ChartImage svg={svg} />
        </div>
    );
}

export { ChartImage, ChartPicture, DataTable, MoreRows };
