import type { ReactNode } from 'react';

import { Checkbox } from '@/components/ui/checkbox';
import type { ChartData } from '@/lib/csv-table';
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
}) {
    return (
        <div className={cn('min-h-0 flex-1 overflow-auto bg-card', separated && 'mt-1')}>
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
                            className={cn(rowIndex === selectedRow && 'bg-primary-soft')}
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
                                const missing = MISSING.has(value);
                                return (
                                    <td
                                        key={columnIndex}
                                        className={cn(
                                            'border-r border-b border-border px-2.5 py-1.5 first:pl-5',
                                            wrap
                                                ? 'break-words whitespace-normal'
                                                : 'whitespace-nowrap',
                                            columnIndex === 0 &&
                                                columns[0] === '#' &&
                                                'text-muted-foreground',
                                            missing && 'bg-warning-soft text-warning',
                                            !missing &&
                                                columns[columnIndex] === selectedColumn &&
                                                'bg-primary-soft',
                                        )}
                                    >
                                        {value === '' ? 'missing' : value}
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
        </div>
    );
}

function MiniHistogram({ values, label }: { values: number[]; label: string }) {
    return (
        <div role="img" aria-label={label} className="flex h-[46px] items-end gap-[3px]">
            {values.map((value, index) => (
                <span
                    key={index}
                    className="flex-1 rounded-[2px] bg-[#85b7eb]"
                    style={{ height: value }}
                />
            ))}
        </div>
    );
}

const CHART_COLORS = ['#85b7eb', '#ef9f27', '#5dcaa5', '#e24b4a', '#afa9ec', '#97c459'];

function DataChart({ chart, compact }: { chart: ChartData; compact?: boolean }) {
    const width = 480;
    const height = compact ? 150 : 260;
    const left = 36;
    const bottom = height - 28;
    const plot = width - left - 8;
    if (chart.error)
        return (
            <div
                className={cn(
                    'flex items-center justify-center bg-card p-4 text-center text-muted-foreground',
                    compact ? 'h-24' : 'min-h-0 flex-1',
                )}
            >
                {chart.error}
            </div>
        );
    const values = chart.bars.map((bar) => bar.value);
    const top = Math.max(1, ...values, ...chart.points.map((point) => point.y));
    const y = (value: number) => bottom - (value / top) * (bottom - 12);
    const short = (label: string) => (label.length > 8 ? `${label.slice(0, 7)}…` : label);
    let body: ReactNode;
    if (chart.kind === 'pie') {
        const total = values.reduce((sum, value) => sum + Math.max(0, value), 0) || 1;
        let angle = -Math.PI / 2;
        const radius = bottom / 2 - 4;
        const cx = width / 2 - 60;
        const cy = bottom / 2 + 6;
        body = chart.bars.map((bar, index) => {
            const sweep = (Math.max(0, bar.value) / total) * Math.PI * 2;
            const start = angle;
            angle += sweep;
            const point = (at: number) =>
                `${cx + radius * Math.cos(at)} ${cy + radius * Math.sin(at)}`;
            const color = CHART_COLORS[index % CHART_COLORS.length];
            return (
                <g key={bar.label}>
                    <path
                        d={`M ${cx} ${cy} L ${point(start)} A ${radius} ${radius} 0 ${sweep > Math.PI ? 1 : 0} 1 ${point(angle)} Z`}
                        fill={color}
                    />
                    <rect
                        x={cx + radius + 30}
                        y={18 + index * 20}
                        width={10}
                        height={10}
                        fill={color}
                    />
                    <text
                        x={cx + radius + 46}
                        y={27 + index * 20}
                        className="fill-foreground text-[11px]"
                    >
                        {`${short(bar.label)} · ${Math.round((bar.value / total) * 100)}%`}
                    </text>
                </g>
            );
        });
    } else if (chart.kind === 'scatter') {
        const xs = chart.points.map((point) => point.x);
        const low = Math.min(...xs);
        const span = Math.max(...xs) - low || 1;
        body = chart.points.map((point, index) => (
            <circle
                key={index}
                cx={left + 8 + ((point.x - low) / span) * (plot - 16)}
                cy={y(point.y)}
                r={4}
                fill={CHART_COLORS[0]}
            />
        ));
    } else {
        const step = plot / Math.max(1, chart.bars.length);
        const labelEvery = Math.ceil(chart.bars.length / (compact ? 6 : 10));
        body = (
            <>
                {chart.kind === 'line' ? (
                    <polyline
                        fill="none"
                        stroke={CHART_COLORS[0]}
                        strokeWidth={2}
                        points={chart.bars
                            .map((bar, index) => `${left + step * (index + 0.5)},${y(bar.value)}`)
                            .join(' ')}
                    />
                ) : null}
                {chart.bars.map((bar, index) => (
                    <g key={`${bar.label}-${index}`}>
                        {chart.kind === 'line' ? (
                            <circle
                                cx={left + step * (index + 0.5)}
                                cy={y(bar.value)}
                                r={3}
                                fill={CHART_COLORS[0]}
                            />
                        ) : (
                            <rect
                                x={
                                    left +
                                    step * index +
                                    (chart.kind === 'histogram' ? 1 : step * 0.15)
                                }
                                width={chart.kind === 'histogram' ? step - 2 : step * 0.7}
                                y={y(bar.value)}
                                height={Math.max(0, bottom - y(bar.value))}
                                rx={2}
                                fill={CHART_COLORS[0]}
                            />
                        )}
                        {index % labelEvery === 0 ? (
                            <text
                                x={left + step * (index + 0.5)}
                                y={height - 10}
                                textAnchor="middle"
                                className="fill-muted-foreground text-[11px]"
                            >
                                {short(bar.label)}
                            </text>
                        ) : null}
                    </g>
                ))}
            </>
        );
    }
    return (
        <div className={cn('flex bg-card', compact ? 'h-[150px]' : 'min-h-0 w-full flex-1 p-4')}>
            <svg
                role="img"
                aria-label={chart.caption}
                viewBox={`0 0 ${width} ${height}`}
                className="h-full w-full"
            >
                {chart.kind === 'pie' ? null : (
                    <>
                        <line
                            x1={left}
                            x2={width - 8}
                            y1={bottom}
                            y2={bottom}
                            className="stroke-border"
                        />
                        <text
                            x={left - 6}
                            y={16}
                            textAnchor="end"
                            className="fill-muted-foreground text-[11px]"
                        >
                            {Number(top.toFixed(2)).toLocaleString('en-GB')}
                        </text>
                        <text
                            x={left - 6}
                            y={bottom}
                            textAnchor="end"
                            className="fill-muted-foreground text-[11px]"
                        >
                            0
                        </text>
                    </>
                )}
                {body}
            </svg>
        </div>
    );
}

export { DataChart, DataTable, MiniHistogram };
