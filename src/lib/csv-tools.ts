import {
    chartData,
    cleanGrid,
    delimiterName,
    duplicateRows,
    gridBytes,
    isMissing,
    markerCounts,
    mergeColumns,
    missingReport,
    missingSet,
    profile,
    readGrid,
    sortFilter,
    splitColumn,
    validate,
    type ChartData,
    type Get,
    type Grid,
} from '@/lib/csv-table';

export type TableView = {
    columns: string[];
    rows: string[][];
    column?: string;
    row?: number;
    chart?: ChartData;
    preview?: ChartData;
    summary: string;
    read: string;
    section: string;
    facts: [string, string][];
    steps?: string[];
    histogram?: number[];
    wrap: boolean;
    file: { name: string; detail: string };
};

const ORDERS = [
    'id,customer,email,total,status,date',
    'A1, Rahim Uddin ,rahim@ex.com,120.00,paid,2026-11-02',
    'A2,Lena Vogel,,85.50,N/A,2026-11-02',
    'A3,Kofi Mensah,kofi@ex.com,240.00,PAID,2026-11-03',
    'A4,Mei Chen,mei@ex.com,60.00,refund,3 Nov 2026',
    'A1, Rahim Uddin ,rahim@ex.com,120.00,paid,2026-11-02',
    ',,,,,',
    'A5,Ana Silva,ana@ex.com,110.00,paid,2026-11-04',
    'A6,Ola Berg,ola@ex.com,75.25,n/a,2026-11-05',
    'A7,Ravi Iyer,ravi@ex.com,310.00,Paid,2026-11-05',
    'A8,Sun Li,sun@ex.com,42.00,refund,2026-11-06',
].join('\n');

const CLEAN = [
    'id,customer,email,total,status,date',
    'A1,Rahim Uddin,rahim@ex.com,120.00,paid,2026-11-02',
    'A2,Lena Vogel,lena@ex.com,85.50,pending,2026-11-02',
    'A3,Kofi Mensah,kofi@ex.com,240.00,paid,2026-11-03',
    'A4,Mei Chen,mei@ex.com,60.00,refund,2026-11-03',
    'A5,Ana Silva,ana@ex.com,110.00,paid,2026-11-04',
    'A6,Ola Berg,ola@ex.com,75.25,pending,2026-11-05',
    'A7,Ravi Iyer,ravi@ex.com,310.00,paid,2026-11-05',
    'A8,Sun Li,sun@ex.com,42.00,refund,2026-11-06',
].join('\n');

const MESSY = new Set([
    'csv-studio',
    'csv-analyzer',
    'duplicate-row-finder',
    'missing-value-analyzer',
]);

const CUSTOMERS = [
    'id,customer,email,total,status',
    'A1,Rahim Uddin,rahim@ex.com,120.00,paid',
    'A2,Lena Vogel,lena@,85.50,paid',
    'A3,Kofi Mensah,kofi@ex.com,"12,50",paid',
    'A4,Mei Chen,mei@ex.com,60.00,refund,late',
    'A5,Ana Silva,ana@ex.com,110.00,paid',
].join('\n');

export const TABLE_TOOL_IDS = new Set([
    'csv-studio',
    'csv-analyzer',
    'csv-charts',
    'duplicate-row-finder',
    'missing-value-analyzer',
    'csv-column-splitter',
    'csv-column-merger',
    'sort-and-filter-data',
    'csv-validator',
    'csv-viewer',
]);

const OUTPUT_TOOLS = new Set([
    'csv-studio',
    'duplicate-row-finder',
    'csv-column-splitter',
    'csv-column-merger',
    'sort-and-filter-data',
]);

const rowsText = (grid: Grid) =>
    `${grid.rows.length.toLocaleString('en-GB')} rows · ${grid.columns.length} columns`;

function numbered(grid: Grid, indexes?: number[]): Grid {
    const picked = indexes ?? grid.rows.map((_, index) => index);
    return {
        columns: ['#', ...grid.columns],
        rows: picked.map((index) => [String(index + 1), ...(grid.rows[index] ?? [])]),
    };
}

function blankMarkers(grid: Grid, markers: Set<string>): Grid {
    return {
        ...grid,
        rows: grid.rows.map((row) => row.map((cell) => (isMissing(cell, markers) ? '' : cell))),
    };
}

function spread(values: number[], bins = 7) {
    if (!values.length) return [];
    const low = Math.min(...values);
    const step = (Math.max(...values) - low) / bins || 1;
    const counts = Array.from(
        { length: bins },
        (_, index) =>
            values.filter((value) => Math.min(bins - 1, Math.floor((value - low) / step)) === index)
                .length,
    );
    const top = Math.max(...counts, 1);
    return counts.map((value) => Math.round((value / top) * 44) + 2);
}

function numberFacts(grid: Grid, markers: Set<string>) {
    const at = grid.columns.findIndex((column) => column.trim().toLowerCase() === 'total');
    const cells = grid.rows.map((row) => row[at] ?? '');
    const values = cells
        .filter((cell) => !isMissing(cell, markers))
        .map(Number)
        .filter(Number.isFinite);
    const mean = values.reduce((sum, value) => sum + value, 0) / (values.length || 1);
    const fixed = (value: number) => (Number.isFinite(value) ? value.toFixed(2) : '—');
    return {
        facts: [
            ['Mean', fixed(mean)],
            ['Min · max', `${fixed(Math.min(...values))} · ${fixed(Math.max(...values))}`],
            ['Missing', String(cells.filter((cell) => isMissing(cell, markers)).length)],
            ['Markers found', markerCounts(grid, markers)],
        ] as [string, string][],
        histogram: spread(values),
    };
}

export function tableView(id: string, get: Get): TableView {
    const source = id === 'csv-validator' ? CUSTOMERS : MESSY.has(id) ? ORDERS : CLEAN;
    const read = readGrid(source, get('delimiter'));
    const output = String(get('outputDelimiter') ?? ',');
    const readNote = `Read ${read.note}${OUTPUT_TOOLS.has(id) ? ` · save ${delimiterName(output)}-separated` : ''}`;
    const markers = missingSet(get('missingMarkers'));
    const base = read.grid;
    const file = {
        name: id === 'csv-validator' ? 'customers.csv' : 'orders.csv',
        detail: rowsText(base),
    };
    const view = {
        read: readNote,
        file,
        wrap: get('wrap-lines') === true,
    };
    if (id === 'csv-studio') {
        const cleaned = cleanGrid(base, get);
        const sorted = sortFilter(cleaned.grid, get);
        const grid = sorted.grid;
        const chart = chartData(grid, get, markers);
        const mode = String(get('view') ?? 'table');
        const steps = [...cleaned.steps, sorted.note];
        if (markers.size) steps.push(`Count ${[...markers].join(', ')} as missing`);
        const shape =
            mode === 'profile'
                ? {
                      columns: ['column', 'type', 'filled', 'unique', 'min', 'max'],
                      rows: profile(grid, markers),
                  }
                : numbered(blankMarkers(grid, markers));
        return {
            ...view,
            ...shape,
            chart: mode === 'chart' ? chart : undefined,
            preview: mode === 'chart' ? undefined : chart,
            summary: `${rowsText(grid)}${base.rows.length > grid.rows.length ? ` · ${base.rows.length - grid.rows.length} removed or hidden` : ''}`,
            section: 'Steps',
            facts: [],
            steps,
        };
    }
    if (id === 'csv-analyzer') {
        const totals = numberFacts(base, markers);
        return {
            ...view,
            columns: ['column', 'type', 'filled', 'unique', 'min', 'max'],
            rows: profile(base, markers),
            row: base.columns.indexOf('total'),
            summary: `${base.columns.length} columns profiled · ${base.rows.length} rows`,
            section: 'Column: total',
            ...totals,
        };
    }
    if (id === 'csv-charts') {
        const chart = chartData(base, get, markers);
        const values = chart.bars.length || chart.points.length;
        const top = [...chart.bars].sort((a, b) => b.value - a.value)[0];
        return {
            ...view,
            columns: [],
            rows: [],
            chart,
            summary: chart.caption,
            section: 'Chart',
            facts: [
                [chart.kind === 'histogram' ? 'Bins' : 'Points', String(values)],
                ['Largest', top ? `${top.label} · ${top.value.toLocaleString('en-GB')}` : '—'],
            ],
        };
    }
    if (id === 'duplicate-row-finder') {
        const found = duplicateRows(base);
        const remove = get('deduplicate') !== false;
        if (remove) {
            const keep = base.rows
                .map((_, index) => index)
                .filter((index) => !found.includes(index));
            return {
                ...view,
                ...numbered(base, keep),
                summary: `${found.length} duplicate ${found.length === 1 ? 'row' : 'rows'} removed · ${keep.length} rows left`,
                section: 'Duplicates',
                facts: [
                    ['Compared on', 'All columns'],
                    ['Kept', 'First of each'],
                ],
            };
        }
        const keys = new Set(found.map((index) => JSON.stringify(base.rows[index])));
        const shown = base.rows
            .map((row, index) => (keys.has(JSON.stringify(row)) ? index : -1))
            .filter((index) => index >= 0);
        return {
            ...view,
            ...numbered(base, shown),
            row: shown.findIndex((index) => found.includes(index)),
            summary: `${found.length} duplicate ${found.length === 1 ? 'row' : 'rows'} found · nothing removed`,
            section: 'Duplicates',
            facts: [
                ['Compared on', 'All columns'],
                ['Groups', String(keys.size)],
            ],
        };
    }
    if (id === 'missing-value-analyzer') {
        const report = missingReport(base, markers);
        const total = report.reduce((sum, row) => sum + Number(row[1]), 0);
        const affected = base.rows.filter((row) =>
            row.some((cell) => isMissing(cell, markers)),
        ).length;
        return {
            ...view,
            columns: ['column', 'missing', 'share', 'markers found'],
            rows: report,
            column: 'missing',
            summary: `${total} missing values in ${report.filter((row) => row[1] !== '0').length} columns`,
            section: 'Missing values',
            facts: [
                ['Cells checked', String(base.rows.length * base.columns.length)],
                ['Rows affected', String(affected)],
                ['Markers found', markerCounts(base, markers)],
            ],
        };
    }
    if (id === 'csv-column-splitter') {
        const result = splitColumn(base, get);
        return {
            ...view,
            ...numbered(result.grid),
            column: result.added?.[0],
            summary: result.note,
            section: 'Split',
            facts: [
                ['New columns', String(result.added?.length ?? 0)],
                ['Columns now', String(result.grid.columns.length)],
            ],
        };
    }
    if (id === 'csv-column-merger') {
        const result = mergeColumns(base, get);
        return {
            ...view,
            ...numbered(result.grid),
            column:
                result.grid === base
                    ? undefined
                    : result.grid.columns[result.grid.columns.length - 1],
            summary: result.note,
            section: 'Merge',
            facts: [['Columns now', String(result.grid.columns.length)]],
        };
    }
    if (id === 'sort-and-filter-data') {
        const result = sortFilter(base, get);
        return {
            ...view,
            ...numbered(result.grid),
            column: String(get('sortBy') ?? '').trim() || undefined,
            summary: result.note,
            section: 'Sort and filter',
            facts: [
                ['Rows shown', `${result.grid.rows.length} of ${base.rows.length}`],
                ['Hidden', String(base.rows.length - result.grid.rows.length)],
            ],
        };
    }
    if (id === 'csv-validator') {
        const problems = validate(base);
        return {
            ...view,
            columns: ['line', 'column', 'problem'],
            rows: problems,
            summary: `${problems.length} problems in ${base.rows.length} rows`,
            section: 'Result',
            facts: [['Header', `Found, ${base.columns.length} columns`]],
        };
    }
    return {
        ...view,
        ...numbered(base),
        summary: rowsText(base),
        section: 'File',
        facts: [
            ['Encoding', 'UTF-8'],
            ['Line endings', 'LF'],
            ['Size', `${gridBytes(base, read.delimiter)} B`],
        ],
    };
}

const get = (values: Record<string, unknown>) => (key: string) => values[key];
console.assert(tableView('csv-validator', get({})).rows.length === 3, 'three problems found');
console.assert(
    tableView('duplicate-row-finder', get({ deduplicate: false })).summary.startsWith(
        '1 duplicate',
    ),
    'one duplicate',
);
console.assert(
    tableView(
        'csv-column-merger',
        get({ mergeColumns: 'customer, status', separator: '-' }),
    ).rows[0]?.at(-1) === 'Rahim Uddin-paid',
    'merge joins',
);
console.assert(
    tableView('csv-viewer', get({ delimiter: ';' })).columns.length === 2,
    'wrong delimiter',
);
