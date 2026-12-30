import { z } from 'zod';

import { contrastRatio } from '@/lib/contrast';
import { columnType, findColumn, listOf, numberReader, type Grid } from '@/lib/csv-table';
import { countOf } from '@/lib/text-tools';
import { openTable } from '@/tools/data/csv';
import { defineTool, ToolError } from '@/tools/define';

export type ChartPoint = { x: number; y: number; r?: number; size?: number };

export type ChartDataset = {
    type?: 'line';
    label: string;
    data: (number | null)[] | ChartPoint[];
    [style: string]: unknown;
};

export type ChartConfig = {
    type: 'bar' | 'line' | 'pie' | 'doughnut' | 'radar' | 'polarArea' | 'scatter' | 'bubble';
    data: { labels?: string[]; datasets: ChartDataset[] };
    options: Record<string, unknown> & {
        aspectRatio: number;
        plugins: Record<string, Record<string, unknown>>;
    };
};

export const CHART_COLORS = [
    '#257de0',
    '#f47230',
    '#00b894',
    '#f2a600',
    '#ee7fac',
    '#008a17',
    '#6a4ce2',
    '#ec4647',
];

const TYPES = [
    'bar',
    'line',
    'area',
    'pie',
    'doughnut',
    'radar',
    'polar-area',
    'scatter',
    'bubble',
] as const;
const SHAPES = { '16:9': 16 / 9, '4:3': 4 / 3, '1:1': 1 };
const MOST_BARS = 500;
const MOST_SPOKES = 40;
const MOST_DOTS = 20_000;
const MOST_ON_LINE = 2_000;
const BUCKETS = 400;
const BIGGEST_BUBBLE = 26;
const SMALLEST_BUBBLE = 3;

const text = (most: number, what: string) => z.string().max(most).default('').describe(what);

const options = z.object({
    type: z.enum(TYPES).default('bar').describe('What kind of chart to draw'),
    labels: text(200, 'The column that names each bar, point or slice; empty takes the first'),
    x: text(200, 'The number column across a scatter or bubble chart; empty takes the first'),
    values: text(
        2000,
        'The number columns to draw, separated by commas; empty draws all, 8 at most',
    ),
    lines: text(2000, 'Columns of a bar chart to draw as lines, separated by commas'),
    size: text(200, 'The number column that sets how big each bubble is'),
    combine: z
        .enum(['sum', 'average', 'count', 'keep'])
        .default('sum')
        .describe('What to do with rows that have the same label; keep draws every row'),
    title: text(200, 'The title above the chart'),
    xTitle: text(100, 'The name under the horizontal axis'),
    yTitle: text(100, 'The name beside the vertical axis'),
    stacked: z.boolean().default(false).describe('Stack the columns of a bar or area chart'),
    horizontal: z.boolean().default(false).describe('Draw the bars from left to right'),
    smooth: z.boolean().default(false).describe('Curve the lines between the points'),
    zero: z.boolean().default(true).describe('Start the value axis of a line chart at zero'),
    legend: z
        .enum(['auto', 'top', 'bottom', 'left', 'right', 'none'])
        .default('auto')
        .describe('Where the names of the colors go; auto shows them when there are several'),
    colors: text(300, 'Your own colors in order, such as #257de0, #f47230'),
    background: z
        .string()
        .regex(/^#[0-9a-f]{6}$/i)
        .default('#ffffff')
        .describe('The color behind the chart, as #rrggbb'),
    shape: z.enum(['16:9', '4:3', '1:1']).default('16:9').describe('Width against height'),
});

type Options = z.infer<typeof options>;
type Column = { at: number; name: string };
type Row = { label: string; cells: (number | null)[] };

const tidy = (value: number) => Number(value.toPrecision(12));

function columnAt(grid: Grid, name: string): Column {
    const at = findColumn(grid, name);
    if (at >= 0) return { at, name: grid.columns[at] ?? '' };
    throw new ToolError(
        `There is no column “${name.trim()}”`,
        `The columns you can choose from are ${grid.columns.slice(0, 20).join(', ')}${grid.columns.length > 20 ? '…' : ''}.`,
    );
}

const cellsAt = (grid: Grid, at: number) => grid.rows.map((row) => row[at] ?? '');

const numberColumns = (grid: Grid) =>
    grid.columns.flatMap((name, at) =>
        columnType(cellsAt(grid, at)) === 'number' ? [{ at, name }] : [],
    );

function readerOf(grid: Grid, { at, name }: Column) {
    const { read } = numberReader(cellsAt(grid, at));
    if (!grid.rows.some((row) => read(row[at] ?? '') !== undefined))
        throw new ToolError(
            `“${name}” has no numbers to draw`,
            'Choose a column that holds numbers.',
        );
    return (row: string[]) => read(row[at] ?? '') ?? null;
}

const LONG_HEX = /^#[0-9a-f]{6}$/i;

function colorsOf(own: string) {
    const chosen = listOf(own).map((color) => {
        const full = /^#[0-9a-f]{3}$/i.test(color)
            ? `#${[...color.slice(1)].map((digit) => digit + digit).join('')}`
            : color;
        if (LONG_HEX.test(full)) return full.toLowerCase();
        throw new ToolError(`“${color}” is not a color`, 'Write colors like #257de0.');
    });
    return [...chosen, ...CHART_COLORS.filter((color) => !chosen.includes(color))].slice(
        0,
        CHART_COLORS.length,
    );
}

const inkOn = (background: string) =>
    contrastRatio('#191919', background) >= contrastRatio('#efefef', background)
        ? '#191919'
        : '#efefef';

function chosenColumns(grid: Grid, chosen: Options, taken: number[]) {
    const named = listOf(chosen.values).map((name) => columnAt(grid, name));
    const lines = listOf(chosen.lines).map((name) => columnAt(grid, name));
    const isBar = chosen.type === 'bar' && !chosen.horizontal;
    const numbers = numberColumns(grid).filter(({ at }) => !taken.includes(at));
    const every = named.length ? [...named, ...(isBar ? lines : [])] : numbers;
    const columns = every.filter(
        ({ at }, place) => every.findIndex((other) => other.at === at) === place,
    );
    if (named.length && columns.length > CHART_COLORS.length)
        throw new ToolError(
            `${columns.length} columns are too many for one chart`,
            'Choose up to 8, so each keeps a color people can tell apart.',
        );
    const kept = columns.slice(0, CHART_COLORS.length);
    return {
        columns: kept,
        lines: new Set(isBar ? lines.map(({ at }) => at) : []),
        notes:
            kept.length < columns.length
                ? [`${kept.length} of ${columns.length} number columns drawn`]
                : [],
    };
}

function combined(rows: Row[], how: Options['combine']): Row[] {
    if (how === 'keep') return rows;
    const groups = new Map<string, Row[]>();
    for (const row of rows) {
        const same = groups.get(row.label);
        if (same) same.push(row);
        else groups.set(row.label, [row]);
    }
    return [...groups].map(([label, same]) => ({
        label,
        cells: (same[0]?.cells ?? []).map((_, at) => {
            const found = same.flatMap(({ cells }) => {
                const cell = cells[at];
                return cell === null || cell === undefined ? [] : [cell];
            });
            if (how === 'count') return found.length;
            if (!found.length) return null;
            const total = found.reduce((sum, cell) => sum + cell, 0);
            return tidy(how === 'average' ? total / found.length : total);
        }),
    }));
}

export function thinned(rows: Row[]) {
    if (rows.length <= MOST_ON_LINE) return rows;
    const kept = new Set([0, rows.length - 1]);
    const width = rows.length / BUCKETS;
    const columns = rows[0]?.cells.length ?? 0;
    for (let bucket = 0; bucket < BUCKETS; bucket++)
        for (let column = 0; column < columns; column++) {
            let low = -1;
            let high = -1;
            for (let at = Math.floor(bucket * width); at < (bucket + 1) * width; at++) {
                const cell = rows[at]?.cells[column];
                if (cell === null || cell === undefined) continue;
                if (low < 0 || cell < (rows[low]?.cells[column] ?? 0)) low = at;
                if (high < 0 || cell > (rows[high]?.cells[column] ?? 0)) high = at;
            }
            if (low >= 0) kept.add(low).add(high);
        }
    return rows.filter((_, at) => kept.has(at));
}

function slices(rows: Row[], name: string) {
    const whole = rows.flatMap(({ label, cells }) =>
        cells[0] ? [{ label, value: cells[0] }] : [],
    );
    const below = whole.find(({ value }) => value < 0);
    if (below)
        throw new ToolError(
            `“${below.label}” is below zero`,
            'A part of a whole can’t be negative. Draw a bar chart instead.',
            { label: 'Draw a bar chart', values: { type: 'bar' } },
        );
    if (!whole.length)
        throw new ToolError(`“${name}” has nothing above zero`, 'There is no part to draw.');
    if (whole.length <= CHART_COLORS.length) return { parts: whole, notes: [] };
    const bySize = whole.toSorted((a, b) => b.value - a.value);
    const large = new Set(bySize.slice(0, CHART_COLORS.length - 1));
    const small = whole.filter((part) => !large.has(part));
    return {
        parts: [
            ...whole.filter((part) => large.has(part)),
            { label: 'Other', value: tidy(small.reduce((sum, { value }) => sum + value, 0)) },
        ],
        notes: [`${small.length} small parts joined as Other`],
    };
}

function lookOf(chosen: Options, several: boolean) {
    const ink = inkOn(chosen.background);
    const soft = `${ink}b3`;
    const line = `${ink}1f`;
    const place = chosen.legend === 'auto' || chosen.legend === 'none' ? 'top' : chosen.legend;
    const heading = (words: string) => ({
        display: Boolean(words.trim()),
        text: words.trim(),
        color: soft,
    });
    return {
        soft,
        line,
        heading,
        base: {
            responsive: true,
            aspectRatio: Number(SHAPES[chosen.shape].toFixed(4)),
            layout: { padding: 16 },
            plugins: {
                title: {
                    ...heading(chosen.title),
                    color: ink,
                    font: { size: 18, weight: 600 },
                    padding: { bottom: 12 },
                },
                legend: {
                    display: chosen.legend === 'none' ? false : chosen.legend !== 'auto' || several,
                    position: place,
                    labels: { color: ink, usePointStyle: true, boxHeight: 8 },
                },
                customCanvasBackgroundColor: { color: chosen.background },
            },
        },
    };
}

function dots(grid: Grid, chosen: Options) {
    const isBubble = chosen.type === 'bubble';
    const numbers = numberColumns(grid);
    const x = chosen.x.trim() ? columnAt(grid, chosen.x) : numbers[0];
    const named = listOf(chosen.values).map((name) => columnAt(grid, name));
    const size = !isBubble
        ? undefined
        : chosen.size.trim()
          ? columnAt(grid, chosen.size)
          : numbers.findLast(({ at }) => at !== x?.at && !named.some((one) => one.at === at));
    const { columns, notes } = chosenColumns(grid, chosen, [x?.at ?? -1, size?.at ?? -1]);
    if (!x || !columns.length || (isBubble && !size))
        throw new ToolError(
            isBubble
                ? 'A bubble chart needs 3 number columns'
                : 'A scatter chart needs 2 number columns',
            isBubble
                ? 'One for across, one for up and one for the size.'
                : 'One for across and one for up.',
        );
    const readX = readerOf(grid, x);
    const readSize = size && readerOf(grid, size);
    const sizes = readSize ? grid.rows.map((row) => readSize(row) ?? 0) : [];
    if (sizes.some((value) => value < 0))
        throw new ToolError(`“${size?.name}” is below zero`, 'A bubble’s size can’t be negative.');
    const largest = sizes.reduce((most, value) => Math.max(most, value), 0);
    const series = columns.map((column) => {
        const readY = readerOf(grid, column);
        const points = grid.rows.flatMap((row): ChartPoint[] => {
            const [across, up] = [readX(row), readY(row)];
            const amount = readSize ? readSize(row) : 0;
            if (across === null || up === null || amount === null) return [];
            if (!readSize) return [{ x: across, y: up }];
            const r = largest ? Math.sqrt(amount / largest) * BIGGEST_BUBBLE : 0;
            return [
                {
                    x: across,
                    y: up,
                    r: Number(Math.max(SMALLEST_BUBBLE, r).toFixed(1)),
                    size: amount,
                },
            ];
        });
        return { name: column.name, points };
    });
    const total = series.reduce((sum, { points }) => sum + points.length, 0);
    if (!total)
        throw new ToolError(
            'No row has every number',
            'Each point needs a number in every column.',
        );
    if (total > MOST_DOTS)
        throw new ToolError(
            `${total.toLocaleString('en')} points are too many to draw`,
            'Draw up to 20,000. Filter or group the rows first.',
        );
    const { soft, line, heading, base } = lookOf(chosen, series.length > 1);
    const colors = colorsOf(chosen.colors);
    const axis = (words: string) => ({
        title: heading(words),
        ticks: { color: soft },
        grid: { color: line },
        border: { display: false },
    });
    const config: ChartConfig = {
        type: isBubble ? 'bubble' : 'scatter',
        data: {
            datasets: series.map(({ name, points }, at) => ({
                label: name,
                data: points,
                backgroundColor: `${colors[at]}${isBubble ? '99' : 'cc'}`,
                borderColor: isBubble ? colors[at] : chosen.background,
                borderWidth: 1,
                ...(isBubble ? {} : { pointRadius: total > 1000 ? 2.5 : 4.5 }),
            })),
        },
        options: {
            ...base,
            scales: {
                x: axis(chosen.xTitle.trim() || x.name),
                y: {
                    ...axis(
                        chosen.yTitle.trim() ||
                            (series.length === 1 ? (series[0]?.name ?? '') : ''),
                    ),
                    beginAtZero: chosen.zero,
                },
            },
        },
    };
    return { config, notes: [countOf(total, 'point'), ...notes] };
}

function labelled(grid: Grid, chosen: Options) {
    const numbers = numberColumns(grid);
    const hasOther = numbers.some(({ at }) => at !== 0);
    const words = grid.columns.findIndex((_, at) => !numbers.some((one) => one.at === at));
    const wanted = listOf(chosen.values);
    const label = chosen.labels.trim()
        ? columnAt(grid, chosen.labels)
        : hasOther || !numbers.length || (wanted.length && findColumn(grid, wanted[0] ?? '') !== 0)
          ? { at: 0, name: grid.columns[0] ?? '' }
          : { at: words, name: grid.columns[words] ?? '' };
    const { columns, lines, notes } = chosenColumns(grid, chosen, [label.at]);
    const counting = chosen.combine === 'count';
    if (!columns.length && !counting)
        throw new ToolError(
            'There are no numbers to draw',
            'Add a column of numbers, or set Repeated labels to Count to count the rows.',
        );
    const readers = columns.map((column) =>
        counting
            ? (row: string[]) => ((row[column.at] ?? '').trim() ? 1 : null)
            : readerOf(grid, column),
    );
    const rows = grid.rows.map((row, at) => ({
        label: label.at < 0 ? String(at + 1) : (row[label.at] ?? '').trim() || '(blank)',
        cells: readers.length ? readers.map((read) => read(row)) : [1],
    }));
    return {
        names: columns.length ? columns.map(({ name }) => name) : ['Rows'],
        lines: columns.map(({ at }) => lines.has(at)),
        rows: combined(rows, chosen.combine),
        notes,
    };
}

function build(input: string, chosen: Options): { config: ChartConfig; notes: string[] } {
    const { grid } = openTable(input, 'auto');
    if (!grid.rows.length)
        throw new ToolError('There are no rows to draw', 'The first line holds the column names.');
    if (chosen.type === 'scatter' || chosen.type === 'bubble') return dots(grid, chosen);
    const { names, lines, rows: all, notes } = labelled(grid, chosen);
    const colors = colorsOf(chosen.colors);

    if (chosen.type === 'pie' || chosen.type === 'doughnut' || chosen.type === 'polar-area') {
        const { parts, notes: joined } = slices(all, names[0] ?? '');
        const { line, soft, base } = lookOf(chosen, true);
        const isPolar = chosen.type === 'polar-area';
        return {
            config: {
                type: chosen.type === 'polar-area' ? 'polarArea' : chosen.type,
                data: {
                    labels: parts.map(({ label }) => label),
                    datasets: [
                        {
                            label: names[0] ?? '',
                            data: parts.map(({ value }) => value),
                            backgroundColor: parts.map(
                                (_, at) => `${colors[at]}${isPolar ? 'b3' : ''}`,
                            ),
                            borderColor: chosen.background,
                            borderWidth: 2,
                        },
                    ],
                },
                options: {
                    ...base,
                    ...(isPolar
                        ? {
                              scales: {
                                  r: {
                                      grid: { color: line },
                                      ticks: { color: soft, backdropColor: 'transparent' },
                                  },
                              },
                          }
                        : {}),
                },
            },
            notes: [
                countOf(parts.length, 'part'),
                ...joined,
                ...(names.length > 1 ? [`Only “${names[0]}” is drawn`] : []),
            ],
        };
    }

    const isRadar = chosen.type === 'radar';
    const isBar = chosen.type === 'bar';
    const isArea = chosen.type === 'area';
    const rows = isBar || isRadar ? all : thinned(all);
    if ((isBar && rows.length > MOST_BARS) || (isRadar && rows.length > MOST_SPOKES))
        throw new ToolError(
            `${rows.length.toLocaleString('en')} labels are too many for this chart`,
            isBar
                ? 'Draw up to 500 bars, or set Chart type to Line.'
                : 'A radar chart is readable up to 40 labels. Set Chart type to Line or Bar.',
            { label: 'Draw a line chart', values: { type: 'line' } },
        );
    const { soft, line, heading, base } = lookOf(chosen, names.length > 1);
    const isStacked = chosen.stacked && (isBar || isArea);
    const radius = rows.length > 60 ? 0 : 3;
    const curve =
        chosen.smooth && !isBar && !isRadar
            ? { tension: 0.4, cubicInterpolationMode: 'monotone' }
            : {};
    const datasets = names.map((name, at): ChartDataset => {
        const color = colors[at] ?? '';
        const data = rows.map(({ cells }) => cells[at] ?? null);
        const drawn = { label: name, data, borderColor: color, backgroundColor: color };
        if (isBar && lines[at])
            return {
                type: 'line',
                ...drawn,
                borderWidth: 2,
                pointRadius: radius,
                order: 0,
                ...(isStacked ? { stack: `line ${name}` } : {}),
            };
        if (isBar)
            return {
                label: name,
                data,
                backgroundColor: color,
                borderColor: chosen.background,
                borderWidth: isStacked ? 1 : 0,
                borderRadius: isStacked ? 0 : 4,
                maxBarThickness: 64,
                order: 1,
                ...(isStacked ? { stack: 'bars' } : {}),
            };
        return {
            ...drawn,
            borderWidth: 2,
            pointRadius: radius,
            ...curve,
            ...(isArea
                ? {
                      backgroundColor: `${color}${isStacked ? '99' : '33'}`,
                      fill: isStacked && at ? '-1' : 'origin',
                  }
                : {}),
            ...(isRadar ? { backgroundColor: `${color}33`, fill: true } : {}),
        };
    });
    const axisNames = { x: heading(chosen.xTitle), y: heading(chosen.yTitle) };
    const labelAxis = {
        title: chosen.horizontal && isBar ? axisNames.y : axisNames.x,
        stacked: isStacked,
        ticks: { color: soft },
        grid: { display: false },
        border: { color: line },
    };
    const valueAxis = {
        title: chosen.horizontal && isBar ? axisNames.x : axisNames.y,
        stacked: isStacked,
        beginAtZero: isBar || isArea || chosen.zero,
        ticks: { color: soft },
        grid: { color: line },
        border: { display: false },
    };
    const isSideways = isBar && chosen.horizontal;
    return {
        config: {
            type: isBar ? 'bar' : isRadar ? 'radar' : 'line',
            data: { labels: rows.map(({ label }) => label), datasets },
            options: {
                ...base,
                ...(isSideways ? { indexAxis: 'y' } : {}),
                interaction: { mode: 'index', intersect: false },
                scales: isRadar
                    ? {
                          r: {
                              beginAtZero: true,
                              grid: { color: line },
                              angleLines: { color: line },
                              pointLabels: { color: soft },
                              ticks: { color: soft, backdropColor: 'transparent' },
                          },
                      }
                    : isSideways
                      ? { x: valueAxis, y: labelAxis }
                      : { x: labelAxis, y: valueAxis },
            },
        },
        notes: [
            countOf(names.length, 'column'),
            countOf(all.length, 'label'),
            ...(rows.length < all.length
                ? [`${rows.length.toLocaleString('en')} points drawn, peaks kept`]
                : []),
            ...notes,
        ],
    };
}

export function chartTable({ data }: ChartConfig) {
    const [first] = data.datasets;
    if (data.labels)
        return {
            columns: ['', ...data.datasets.map(({ label }) => label)],
            rows: data.labels.map((label, at) => [
                label,
                ...data.datasets.map((set) => String((set.data as (number | null)[])[at] ?? '—')),
            ]),
        };
    const sized = (first?.data as ChartPoint[] | undefined)?.some(({ size }) => size !== undefined);
    return {
        columns: ['', 'X', 'Y', ...(sized ? ['Size'] : [])],
        rows: data.datasets.flatMap((set) =>
            (set.data as ChartPoint[]).map(({ x, y, size }) => [
                set.label,
                String(x),
                String(y),
                ...(sized ? [String(size ?? '')] : []),
            ]),
        ),
    };
}

export const chartTitle = ({ options: { plugins } }: ChartConfig) =>
    String(plugins.title?.text ?? '');

export const chartGenerator = defineTool<typeof options, string, ChartConfig>({
    id: 'chart-generator',
    description:
        'Turn a table into a chart as a Chart.js config: bar, line, area, pie, doughnut, radar, polar area, scatter or bubble.',
    input: 'text',
    output: 'json',
    options,
    run: (input, chosen) => build(input, chosen).config,
    summary: (_config, chosen, input) => build(input, chosen).notes,
    downloads: ['PNG', 'HTML', 'JSON'],
    emailText: (config) => {
        const { columns, rows } = chartTable(config);
        return [
            ...(chartTitle(config) ? [chartTitle(config), ''] : []),
            columns.filter(Boolean).join(' · '),
            ...rows.map(([label, ...cells]) => `${label}: ${cells.join(' · ')}`),
        ].join('\n');
    },
    effects: 'none',
    runsIn: 'page',
    api: { group: 'csv', slug: 'chart-config' },
    examples: [
        {
            input: 'Month,Sales,Cost\nJan,120,80\nFeb,95,70\nJan,30,5',
            options: { title: 'Sales by month', values: 'Sales' },
            result: {
                type: 'bar',
                data: {
                    labels: ['Jan', 'Feb'],
                    datasets: [
                        {
                            label: 'Sales',
                            data: [150, 95],
                            backgroundColor: '#257de0',
                            borderColor: '#ffffff',
                            borderWidth: 0,
                            borderRadius: 4,
                            maxBarThickness: 64,
                            order: 1,
                        },
                    ],
                },
                options: {
                    responsive: true,
                    aspectRatio: 1.7778,
                    layout: { padding: 16 },
                    plugins: {
                        title: {
                            display: true,
                            text: 'Sales by month',
                            color: '#191919',
                            font: { size: 18, weight: 600 },
                            padding: { bottom: 12 },
                        },
                        legend: {
                            display: false,
                            position: 'top',
                            labels: { color: '#191919', usePointStyle: true, boxHeight: 8 },
                        },
                        customCanvasBackgroundColor: { color: '#ffffff' },
                    },
                    interaction: { mode: 'index', intersect: false },
                    scales: {
                        x: {
                            title: { display: false, text: '', color: '#191919b3' },
                            stacked: false,
                            ticks: { color: '#191919b3' },
                            grid: { display: false },
                            border: { color: '#1919191f' },
                        },
                        y: {
                            title: { display: false, text: '', color: '#191919b3' },
                            stacked: false,
                            beginAtZero: true,
                            ticks: { color: '#191919b3' },
                            grid: { color: '#1919191f' },
                            border: { display: false },
                        },
                    },
                },
            },
        },
    ],
});
