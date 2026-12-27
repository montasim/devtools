export type Grid = { columns: string[]; rows: string[][]; lines?: number[]; open?: number };

export type Get = (key: string) => unknown;

export type ChartBar = { label: string; value: number };

export type ChartData = {
    kind: 'bar' | 'line' | 'histogram' | 'scatter' | 'pie';
    bars: ChartBar[];
    points: { x: number; y: number }[];
    caption: string;
    across: string;
    up: string;
    error?: string;
};

const NAMES: Record<string, string> = { ',': 'comma', ';': 'semicolon', '\t': 'tab', '|': 'pipe' };

export const delimiterName = (delimiter: string) => NAMES[delimiter] ?? `“${delimiter}”`;

const text = (value: unknown) => (value === undefined || value === null ? '' : String(value));
const on = (value: unknown) => value === true || value === 'true';
const count = (value: number, one: string, many = `${one}s`) =>
    `${value.toLocaleString('en-GB')} ${value === 1 ? one : many}`;

const DELIMITERS = [',', ';', '\t', '|'];

export function detectDelimiter(source: string) {
    const start = source.slice(0, 50_000);
    const cut = start.length < source.length ? start.slice(0, start.lastIndexOf('\n') + 1) : start;
    const scores = DELIMITERS.map((delimiter) => {
        const { columns, rows } = parseCsv(cut || start, delimiter);
        const some = rows.filter((row) => row.length > 1 || row[0]).slice(0, 50);
        const same = some.filter((row) => row.length === columns.length).length;
        return columns.length < 2
            ? 0
            : (some.length ? same / some.length : 1) * 100 + columns.length;
    });
    return DELIMITERS[scores.indexOf(Math.max(...scores))] ?? ',';
}

export function parseCsv(source: string, delimiter: string): Grid {
    const records: string[][] = [];
    const starts: number[] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;
    let line = 1;
    let began = 1;
    let opened = 0;
    const endRow = () => {
        row.push(cell);
        records.push(row);
        starts.push(began);
        row = [];
        cell = '';
    };
    for (let index = 0; index < source.length; index++) {
        const char = source.charAt(index);
        const breaks = char === '\n' || (char === '\r' && source.charAt(index + 1) !== '\n');
        if (breaks) line++;
        if (quoted) {
            if (char === '"' && source.charAt(index + 1) === '"') {
                cell += '"';
                index++;
            } else if (char === '"') quoted = false;
            else cell += char;
        } else if (char === '"' && cell.trim() === '') {
            quoted = true;
            cell = '';
            opened = line;
        } else if (char === delimiter) {
            row.push(cell);
            cell = '';
        } else if (breaks) {
            endRow();
            began = line;
        } else if (char !== '\r') cell += char;
    }
    if (cell !== '' || row.length || quoted) endRow();
    const [columns = [], ...rows] = records;
    return { columns, rows, lines: starts.slice(1), ...(quoted ? { open: opened } : {}) };
}

export function csvLine(cells: string[], delimiter: string) {
    if (cells.length === 1 && cells[0] === '') return '""';
    return cells
        .map((cell) =>
            /["\n\r]/.test(cell) || cell.includes(delimiter)
                ? `"${cell.replace(/"/g, '""')}"`
                : cell,
        )
        .join(delimiter);
}

export function readGrid(source: string, setting: unknown) {
    const chosen = text(setting) || 'auto';
    const delimiter = chosen === 'auto' ? detectDelimiter(source) : chosen;
    return {
        grid: parseCsv(source, delimiter),
        delimiter,
        note: `${delimiterName(delimiter)}${chosen === 'auto' ? ', detected' : ''}`,
    };
}

export function listOf(value: unknown) {
    const raw = text(value).trim();
    if (raw.startsWith('[')) {
        try {
            const list: unknown = JSON.parse(raw);
            if (Array.isArray(list)) return list.map((item) => text(item).trim()).filter(Boolean);
        } catch {
            return raw
                .replace(/^\[|\]$/g, '')
                .split(/[,\n]/)
                .map((item) => item.replace(/^["'\s]+|["'\s]+$/g, ''))
                .filter(Boolean);
        }
    }
    return raw
        .split(/[,\n]/)
        .map((item) => item.trim())
        .filter(Boolean);
}

export function findColumn(grid: Grid, name: string) {
    const exact = name.trim();
    if (!exact) return -1;
    const same = grid.columns.findIndex((column) => column.trim() === exact);
    const wanted = exact.toLowerCase();
    return same >= 0
        ? same
        : grid.columns.findIndex((column) => column.trim().toLowerCase() === wanted);
}

const MONEY = String.raw`(?:\p{Sc}|R\$|(?:US|CA|AU|HK|NZ|S)\$|Tk\.?|Rs\.?|kr\.?|zł|USD|EUR|GBP|BDT|INR|PKR|LKR|NPR|JPY|CNY|KRW|AUD|CAD|NZD|CHF|SEK|NOK|DKK|PLN|CZK|HUF|TRY|ZAR|BRL|MXN|AED|SAR|SGD|HKD|MYR|THB|IDR|PHP|VND|NGN|KES|EGP)`;
const BEFORE = new RegExp(`^([-−+]?)\\s*${MONEY}\\s*(?=[-−+\\d.,(])`, 'iu');
const AFTER = new RegExp(`(?<=[\\d)])\\s*${MONEY}$`, 'iu');
const POINT =
    /^[-+]?(?:[1-9]\d{0,2}(?:,\d{3})+|[1-9]\d{0,2}(?: \d{3})+|[1-9]\d{0,2}(?:'\d{3})+|[1-9]\d?(?:,\d{2})+,\d{3}|\d+)?(?:\.\d+)?$/;
const COMMA =
    /^[-+]?(?:[1-9]\d{0,2}(?:\.\d{3})+|[1-9]\d{0,2}(?: \d{3})+|[1-9]\d{0,2}(?:'\d{3})+|\d+)?(?:,\d+)?$/;
const IP_ADDRESS = /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?!$)|$)){4}$/;
const POWER_OF_TEN = /^[-+]?\d+(?:\.\d+)?e[-+]?\d{1,2}$/i;
const SPACED = /^\+?\d+(?: \d+)+$/;
const THREES = /^\d{1,3}(?: \d{3})+$/;

function bareNumber(cell: string) {
    if (/^[-+]?\d[\d.,]*$/.test(cell)) return IP_ADDRESS.test(cell) ? undefined : cell;
    if (!/\d/.test(cell) || cell.length > 60) return undefined;
    const unpriced = (text: string) => text.replace(BEFORE, '$1').replace(AFTER, '');
    const value = unpriced(
        cell
            .trim()
            .replace(/[\u00a0\u202f\u2009]/g, ' ')
            .replaceAll('’', "'"),
    );
    const owed = /^\((.+)\)$/.exec(value)?.[1]?.trim();
    const bare = (owed === undefined ? value : unpriced(owed)).replace('−', '-');
    if (owed === undefined) return bare;
    return /^[-+]/.test(bare) ? undefined : `-${bare}`;
}

export type NumberReader = {
    read: (cell: string) => number | undefined;
    form: 'point' | 'comma' | 'mixed';
};

export function numberReader(cells: string[]): NumberReader {
    let points = 0;
    let commas = 0;
    let phones = false;
    let codes = false;
    for (const cell of cells) {
        codes ||= /^\s*0\d{3,}\s*$/.test(cell);
        if (!phones && cell.includes(' ')) {
            const spaced = cell.trim();
            phones = SPACED.test(spaced) && !THREES.test(spaced);
        }
        if (!/[.,]/.test(cell)) continue;
        const bare = bareNumber(cell);
        if (bare === undefined) continue;
        const point = POINT.test(bare);
        const comma = COMMA.test(bare);
        if (point && !comma) points++;
        if (comma && !point) commas++;
    }
    const form = !commas ? 'point' : points ? 'mixed' : 'comma';
    const read = (cell: string) => {
        const bare = bareNumber(cell);
        if (bare === undefined || !(form === 'comma' ? COMMA : POINT).test(bare))
            return POWER_OF_TEN.test(cell.trim()) ? Number(cell) : undefined;
        if (bare.includes(' ') && (phones || bare.startsWith('+'))) return undefined;
        if (codes && /^\+?\d+$/.test(bare)) return undefined;
        const plain = bare.replace(/[ ']/g, '');
        const value = Number(
            form === 'comma'
                ? plain.replaceAll('.', '').replace(',', '.')
                : plain.replaceAll(',', ''),
        );
        return Number.isInteger(value) && !Number.isSafeInteger(value) ? undefined : value;
    };
    return { read, form };
}

const cellsOf = (grid: Grid, at: number) => grid.rows.map((row) => row[at] ?? '');

export function numberNotes(grid: Grid, whole = grid) {
    return grid.columns.flatMap((column, at) => {
        const reader = numberReader(cellsOf(whole, at));
        if (reader.form === 'point' || columnType(cellsOf(grid, at), reader) !== 'number')
            return [];
        return [
            reader.form === 'comma'
                ? `“${column}” read with a decimal comma`
                : `“${column}” mixes decimal commas and points`,
        ];
    });
}
const isEmail = (cell: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cell.trim());
const isDate = (cell: string) => /^\d{4}-\d{2}-\d{2}/.test(cell.trim());

export function missingSet(value: unknown) {
    return new Set(listOf(value).map((item) => item.toLowerCase()));
}

export function isMissing(cell: string, markers: Set<string>) {
    return cell.trim() === '' || markers.has(cell.trim().toLowerCase());
}

function normalizeCell(cell: string, mode: string, reader?: NumberReader) {
    const value = cell.trim();
    if (mode === 'lowercase') return cell.toLowerCase();
    if (mode === 'uppercase') return cell.toUpperCase();
    if (mode === 'number') {
        const kept = value.replace(/\D/g, '').length > 15 || POWER_OF_TEN.test(value);
        const number = kept ? undefined : reader?.read(value);
        return number === undefined ? cell : String(number);
    }
    if (mode === 'boolean') {
        if (/^(true|yes|y|on)$/i.test(value)) return 'true';
        if (/^(false|no|n|off)$/i.test(value)) return 'false';
        return cell;
    }
    return cell;
}

const MONTHS = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
];
const TIME = String.raw`(?:[T,]?\s*(\d{1,2}:\d{2}.*))?$`;
const YEAR_FIRST = new RegExp(String.raw`^(\d{4})([-/.])(\d{1,2})\2(\d{1,2})${TIME}`);
const YEAR_LAST = new RegExp(String.raw`^(\d{1,2})([-/.])(\d{1,2})\2(\d{4}|\d{2})${TIME}`);
const DAY_MONTH = new RegExp(
    String.raw`^(?:[a-z]{3,9},?\s+)?(\d{1,2})(?:st|nd|rd|th)?[-/\s]*([a-z]{3,9})\.?,?[-/\s]*(\d{4}|\d{2})${TIME}`,
    'i',
);
const MONTH_DAY = new RegExp(
    String.raw`^(?:[a-z]{3,9},?\s+)?([a-z]{3,9})\.?[-/\s]*(\d{1,2})(?:st|nd|rd|th)?,?[-/\s]+(\d{4}|\d{2})${TIME}`,
    'i',
);
const YEAR_MONTH_DAY = new RegExp(
    String.raw`^(\d{4})[-/\s]*([a-z]{3,9})\.?[-/\s]*(\d{1,2})${TIME}`,
    'i',
);

type DateOrder = 'day-first' | 'month-first' | undefined;

const monthOf = (name = '') =>
    MONTHS.findIndex((month) => month.startsWith(name.toLowerCase())) + 1;

const yearOf = (text = '') =>
    text.length === 4 ? Number(text) : Number(text) + (Number(text) < 50 ? 2000 : 1900);

function isoDate(year: number, month: number, day: number, time?: string) {
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
        date.getUTCFullYear() !== year ||
        date.getUTCMonth() !== month - 1 ||
        date.getUTCDate() !== day
    )
        return undefined;
    return `${date.toISOString().slice(0, 10)}${time ? ` ${time}` : ''}`;
}

const orderShown = (cell: string): DateOrder => {
    const [, first, mark, second, year] = YEAR_LAST.exec(cell.trim()) ?? [];
    if (Number(first) > 12) return mark === '-' && year?.length === 2 ? undefined : 'day-first';
    return Number(second) > 12 ? 'month-first' : undefined;
};

export function orderOf(cells: string[]): DateOrder {
    const shown = new Set(cells.map(orderShown));
    shown.delete(undefined);
    if (shown.size) return shown.size === 1 ? [...shown][0] : undefined;
    return cells.some((cell) => YEAR_LAST.exec(cell.trim())?.[2] === '.') ? 'day-first' : undefined;
}

export function readDate(cell: string, order: DateOrder) {
    const value = cell.trim();
    const full = YEAR_FIRST.exec(value);
    if (full) return isoDate(+(full[1] ?? 0), +(full[3] ?? 0), +(full[4] ?? 0), full[5]);
    const named = DAY_MONTH.exec(value);
    if (named) return isoDate(yearOf(named[3]), monthOf(named[2]), +(named[1] ?? 0), named[4]);
    const spoken = MONTH_DAY.exec(value);
    if (spoken) return isoDate(yearOf(spoken[3]), monthOf(spoken[1]), +(spoken[2] ?? 0), spoken[4]);
    const filed = YEAR_MONTH_DAY.exec(value);
    if (filed) return isoDate(yearOf(filed[1]), monthOf(filed[2]), +(filed[3] ?? 0), filed[4]);
    const [, a = '', mark, b = '', y = '', time] = YEAR_LAST.exec(value) ?? [];
    const same = +a === +b && (mark !== '-' || y.length === 4);
    const known = order ?? orderShown(value) ?? (same ? 'day-first' : undefined);
    if (!y || !known) return undefined;
    const year = yearOf(y);
    return known === 'day-first' ? isoDate(year, +b, +a, time) : isoDate(year, +a, +b, time);
}

function normalizeDates(grid: Grid, only: number, chosen: string) {
    const orders = grid.columns.map((_, at) =>
        chosen === 'day-first' || chosen === 'month-first'
            ? chosen
            : orderOf(grid.rows.map((row) => row[at] ?? '')),
    );
    let unclear = 0;
    let unread = 0;
    const result = mapCells(grid, only, (cell, at) => {
        if (!cell.trim() || isDate(cell)) return cell;
        const date = readDate(cell, orders[at]);
        if (date) return date;
        if (YEAR_LAST.test(cell.trim()) && !orders[at]) unclear++;
        else unread++;
        return cell;
    });
    const notes = [
        ...(unclear ? [`${count(unclear, 'date')} unclear: set Date order`] : []),
        ...(unread && only >= 0
            ? [unread === 1 ? '1 value isn’t a date' : `${count(unread, 'value')} aren’t dates`]
            : []),
    ];
    return { ...result, notes };
}

function mapCells(grid: Grid, only: number, change: (cell: string, at: number) => string) {
    let changed = 0;
    const rows = grid.rows.map((row) =>
        row.map((cell, index) => {
            if (only >= 0 && index !== only) return cell;
            const next = change(cell, index);
            if (next !== cell) changed++;
            return next;
        }),
    );
    return { grid: { ...grid, rows }, changed };
}

function dedupe(grid: Grid) {
    const seen = new Set<string>();
    const rows = grid.rows.filter((row) => {
        const key = JSON.stringify(row);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });
    return { grid: { ...grid, rows }, removed: grid.rows.length - rows.length };
}

export function duplicateRows(grid: Grid, get: Get) {
    const columns = listOf(get('compareColumns')).map((name) => findColumn(grid, name));
    const loose = on(get('ignoreCaseSpaces'));
    const keep = text(get('keep')) || 'first';
    const groups = new Map<string, number[]>();
    grid.rows.forEach((row, index) => {
        const cells = columns.length ? columns.map((at) => row[at] ?? '') : row;
        const key = JSON.stringify(
            loose ? cells.map((cell) => cell.trim().replace(/\s+/g, ' ').toLowerCase()) : cells,
        );
        const group = groups.get(key);
        if (group) group.push(index);
        else groups.set(key, [index]);
    });
    const like = new Map<number, number>();
    for (const group of groups.values()) {
        const [first = 0, second = 0] = group;
        const kept = keep === 'last' ? (group.at(-1) ?? first) : first;
        for (const index of group)
            if (index !== kept) like.set(index, kept);
            else if (keep === 'none' && group.length > 1) like.set(index, second);
    }
    return like;
}

export const dropRows = (grid: Grid, gone: { has: (index: number) => boolean }): Grid => ({
    ...grid,
    rows: grid.rows.filter((_, index) => !gone.has(index)),
    lines: grid.lines?.filter((_, index) => !gone.has(index)),
});

export function splitColumn(grid: Grid, get: Get) {
    const name = text(get('column'));
    const separator = text(get('splitOn') ?? ' ') || ' ';
    const at = findColumn(grid, name);
    const shown = separator === ' ' ? 'a space' : `“${separator}”`;
    const prefixed = text(get('splitPrefix')).trim();
    const plan = `on ${shown}${prefixed ? ` into ${prefixed}_1…` : ''}${on(get('keepOriginal')) ? ', original kept' : ''}`;
    if (!name.trim()) return { grid, note: `Choose a column to split ${plan}` };
    if (at < 0) return { grid, note: `No column “${name.trim()}” to split ${plan}` };
    const pieces = grid.rows.map((row) => (row[at] ?? '').trim().split(separator));
    const width = pieces.reduce((most, list) => Math.max(most, list.length), 1);
    const prefix = prefixed || grid.columns[at] || 'part';
    const added = Array.from({ length: width }, (_, index) => `${prefix}_${index + 1}`);
    const keep = on(get('keepOriginal'));
    const place = (list: string[], extra: string[]) => [
        ...list.slice(0, at),
        ...(keep ? [list[at] ?? ''] : []),
        ...extra,
        ...list.slice(at + 1),
    ];
    return {
        grid: {
            columns: place(grid.columns, added),
            rows: grid.rows.map((row, index) =>
                place(
                    row,
                    added.map((_, piece) => (pieces[index]?.[piece] ?? '').trim()),
                ),
            ),
        },
        note: `“${grid.columns[at]}” split on ${shown} into ${added[0]}…${added[width - 1]}${keep ? ', original kept' : ''}`,
        added,
    };
}

export function cleanGrid(source: Grid, get: Get) {
    const steps: string[] = [];
    let grid = source;
    const column = text(get('column'));
    const at = findColumn(grid, column);
    if (on(get('trim'))) {
        const result = mapCells(grid, -1, (cell) => cell.trim());
        grid = result.grid;
        steps.push(`Trim spaces · ${count(result.changed, 'cell')}`);
    }
    if (on(get('dropEmpty'))) {
        const rows = grid.rows.filter((row) => row.some((cell) => cell.trim() !== ''));
        steps.push(`Drop empty rows · ${grid.rows.length - rows.length}`);
        grid = { ...grid, rows };
    }
    const mode = text(get('normalize')) || 'keep';
    if (mode !== 'keep') {
        const table = grid;
        const readers = table.columns.map((_, index) =>
            mode === 'number' && (at < 0 || index === at)
                ? numberReader(cellsOf(table, index))
                : undefined,
        );
        const missing = column.trim() && at < 0;
        const result =
            mode === 'date' && !missing
                ? normalizeDates(grid, column.trim() ? at : -1, text(get('dateOrder')))
                : {
                      ...mapCells(grid, column.trim() ? at : -1, (cell, index) =>
                          normalizeCell(cell, mode, readers[index]),
                      ),
                      notes: readers.flatMap((reader, index) =>
                          !reader || reader.form === 'point'
                              ? []
                              : reader.form === 'comma'
                                ? [`“${table.columns[index]}” read with a decimal comma`]
                                : [`“${table.columns[index]}” mixes decimal commas and points`],
                      ),
                  };
        grid = result.grid;
        steps.push(
            missing
                ? `Normalize: no column “${column.trim()}”`
                : `Normalize ${at >= 0 ? `“${grid.columns[at]}”` : 'every column'} to ${mode} · ${count(result.changed, 'cell')}`,
            ...result.notes,
        );
    }
    if (on(get('deduplicate'))) {
        const result = dedupe(grid);
        grid = result.grid;
        steps.push(`Remove duplicates · ${count(result.removed, 'row')}`);
    }
    if (on(get('cleanSplit'))) {
        const result = splitColumn(grid, get);
        grid = result.grid;
        steps.push(result.note);
    }
    const rename = text(get('rename')).trim();
    if (rename) {
        const pairs = rename
            .split(',')
            .map((pair) => pair.split(/=|:|→/).map((part) => part.trim()))
            .filter((pair) => pair.length === 2 && pair[0] && pair[1]);
        if (pairs.length) {
            const columns = grid.columns.map((name) => {
                const pair = pairs.find(([from]) => from?.toLowerCase() === name.toLowerCase());
                return pair?.[1] ?? name;
            });
            const done = columns.filter((name, index) => name !== grid.columns[index]).length;
            grid = { ...grid, columns };
            steps.push(`Rename · ${count(done, 'column')}`);
        } else if (at >= 0) {
            steps.push(`Rename “${grid.columns[at]}” to “${rename}”`);
            grid = {
                ...grid,
                columns: grid.columns.map((name, index) => (index === at ? rename : name)),
            };
        } else
            steps.push(
                column.trim()
                    ? `Rename to “${rename}”: no column “${column.trim()}”`
                    : `Rename to “${rename}”: choose the column`,
            );
    }
    return { grid, steps };
}

export const WORDS = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

function amountsOf(cells: string[]) {
    const percent = /%\s*$/;
    const filled = cells.filter((cell) => /\d/.test(cell));
    const shares = filled.length > 0 && filled.every((cell) => percent.test(cell));
    const bare = (cell: string) => (shares ? cell.replace(percent, '').trim() : cell);
    const { read, form } = numberReader(shares ? filled.map(bare) : cells);
    const other = numberReader(['0,5']).read;
    return {
        read: (cell: string) =>
            read(bare(cell)) ??
            (form === 'mixed' && cell.includes(',') ? other(bare(cell)) : undefined),
    };
}

function byColumn(grid: Grid, at: number, down: boolean, whole: Grid) {
    const { cell: read } = amountReader(cellsOf(whole, at));
    const keys = new Map(
        grid.rows.map((row) => {
            const cell = row[at] ?? '';
            return [row, { cell, blank: !cell.trim(), value: read(cell) }];
        }),
    );
    const none = { cell: '', blank: true, value: undefined };
    return (a: string[], b: string[]) => {
        const left = keys.get(a) ?? none;
        const right = keys.get(b) ?? none;
        if (left.blank || right.blank) return Number(left.blank) - Number(right.blank);
        const order =
            left.value !== undefined && right.value !== undefined
                ? left.value - right.value
                : Number(left.value === undefined) - Number(right.value === undefined) ||
                  WORDS.compare(left.cell, right.cell);
        return down ? -order : order;
    };
}

const DAY = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{1,2})(:\d{2}(?::\d{2})?)\s*([ap])?)?/i;
const VERSION = /^\s*\d{1,2}\.\d{1,2}\.\d{2}(?!\d)/;
const isUnclear = (cells: string[]) =>
    !orderOf(cells) &&
    cells.filter((cell) => YEAR_LAST.test(cell.trim()) && !VERSION.test(cell)).length >
        cells.filter((cell) => cell.trim()).length / 2;
const WHOLE_DAY = 86_399_999;
const BETWEEN = /^(.+?)(?:\s+(?:to|and)\s+|\s*(?:\.\.\.?|–|—|;)\s*|\s+-\s+)(.+)$/i;
const NEEDS_VALUE: Record<string, (value: number, low: number, high: number) => boolean> = {
    'greater-than': (value, _low, high) => value > high,
    'less-than': (value, low) => value < low,
    'at-least': (value, low) => value >= low,
    'at-most': (value, _low, high) => value <= high,
    between: (value, low, high) => value >= low && value <= high,
};
const NO_TEXT = ['empty', 'not-empty', 'outlier', 'not-outlier'];

function amountReader(cells: string[]) {
    const { read } = amountsOf(cells);
    const plain = numberReader([]).read;
    const order = orderOf(cells);
    const day = (cell: string) => {
        const iso = VERSION.test(cell) ? undefined : readDate(cell, order);
        const [, date, hour = '0', rest = ':00', half = ''] = DAY.exec(iso ?? '') ?? [];
        const hours = half ? (Number(hour) % 12) + (half.toLowerCase() === 'p' ? 12 : 0) : hour;
        const value = date ? Date.parse(`${date}T${String(hours).padStart(2, '0')}${rest}Z`) : NaN;
        return Number.isNaN(value) ? undefined : value;
    };
    const amounts = new Map<string, number | undefined>();
    const days = new Map<string, number | undefined>();
    let dates = 0;
    for (const cell of cells) {
        if (!amounts.has(cell)) {
            const amount = read(cell);
            amounts.set(cell, amount);
            days.set(cell, amount === undefined ? day(cell) : undefined);
        }
        dates += Number(days.get(cell) !== undefined) - Number(amounts.get(cell) !== undefined);
    }
    const dated = dates > 0;
    const values = dated ? days : amounts;
    const typed = (cell = ''): [number, number] | undefined => {
        const year = dated ? /^\s*(\d{4})\s*$/.exec(cell)?.[1] : undefined;
        const from = day(year ? `${year}-01-01` : cell);
        const to = year ? day(`${year}-12-31`) : from;
        if (from !== undefined && to !== undefined)
            return [from, year || !/\d:\d/.test(cell) ? to + WHOLE_DAY : to];
        const value = dated ? undefined : (read(cell) ?? plain(cell));
        return value === undefined ? undefined : [value, value];
    };
    return { cell: (cell: string) => values.get(cell), typed };
}

type RowTest = { test: (cell: string) => boolean; note?: string };

function rowTest(
    cells: string[],
    how: string,
    wanted: string,
    sensitive: boolean,
): RowTest | undefined {
    const fold = (value: string) => (sensitive ? value : value.toLowerCase());
    const has = fold(wanted);
    const amounts = NEEDS_VALUE[how];
    if (amounts) {
        const { cell: read, typed } = amountReader(cells);
        const [, from, to] = (how === 'between' && BETWEEN.exec(wanted.trim())) || [];
        const first = typed(how === 'between' ? from : wanted);
        const last = how === 'between' ? typed(to) : first;
        if (!first || !last) return undefined;
        const low = Math.min(first[0], last[0]);
        const high = Math.max(first[1], last[1]);
        const unread = cells.filter((cell) => cell.trim() && read(cell) === undefined).length;
        return {
            test: (cell) => {
                const value = read(cell);
                return value !== undefined && amounts(value, low, high);
            },
            ...(unread ? { note: `${count(unread, 'value')} not read as numbers or dates` } : {}),
        };
    }
    if (how === 'outlier' || how === 'not-outlier') {
        const { read } = amountsOf(cells);
        const far = fence(cells.flatMap((cell) => read(cell) ?? []).sort((a, b) => a - b));
        const unread = cells.filter((cell) => cell.trim() && read(cell) === undefined).length;
        return {
            ...(unread ? { note: `${count(unread, 'value')} not read as numbers` } : {}),
            test: (cell) => {
                const value = read(cell);
                return (value !== undefined && far(value)) === (how === 'outlier');
            },
        };
    }
    const tests: Record<string, (cell: string) => boolean> = {
        empty: (cell) => cell.trim() === '',
        'not-empty': (cell) => cell.trim() !== '',
        equals: (cell) => fold(cell.trim()) === has.trim(),
        'not-equals': (cell) => fold(cell.trim()) !== has.trim(),
        'starts-with': (cell) => fold(cell).startsWith(has),
        'ends-with': (cell) => fold(cell).endsWith(has),
        'does-not-contain': (cell) => !has || !fold(cell).includes(has),
    };
    return {
        test: tests[how] ?? ((cell) => fold(cell).includes(has)),
        ...(sensitive && !NO_TEXT.includes(how) ? { note: 'Match case' } : {}),
    };
}

export function sortFilter(source: Grid, get: Get) {
    let grid = source;
    const notes: string[] = [];
    let hint = '';
    const filterBy = text(get('filterBy')).trim();
    const how = text(get('filter')) || 'contains';
    const wanted = text(get('filterText'));
    const sensitive = on(get('caseSensitive'));
    if (filterBy) {
        const at = findColumn(grid, filterBy);
        const rule =
            how === 'empty'
                ? 'is empty'
                : `${how.replace(/-/g, ' ')}${NO_TEXT.includes(how) ? '' : ` “${wanted}”`}`;
        if (at < 0) notes.push(`No column “${filterBy}” to filter`);
        else {
            const found = rowTest(cellsOf(grid, at), how, wanted, sensitive);
            if (found) {
                grid = { ...grid, rows: grid.rows.filter((row) => found.test(row[at] ?? '')) };
                notes.push(`“${grid.columns[at]}” ${rule}`, ...(found.note ? [found.note] : []));
            } else
                hint =
                    how === 'between'
                        ? 'Not filtered yet: write Filter text like “10 to 20”'
                        : 'Not filtered yet: write a number or a date in Filter text';
        }
    }
    const sortBy = text(get('sortBy')).trim();
    const down = on(get('descending'));
    if (sortBy) {
        const at = findColumn(grid, sortBy);
        if (at < 0)
            notes.unshift(
                `No column “${sortBy}” to sort by (${down ? 'high to low' : 'low to high'})`,
            );
        else {
            const next = findColumn(grid, text(get('thenBy')));
            const nextDown = on(get('thenDescending'));
            const first = byColumn(grid, at, down, source);
            const second = next < 0 ? () => 0 : byColumn(grid, next, nextDown, source);
            const rows = [...grid.rows].sort((a, b) => first(a, b) || second(a, b));
            grid = { ...grid, rows };
            if (next >= 0)
                notes.unshift(
                    `Then by “${grid.columns[next]}”, ${nextDown ? 'high to low' : 'low to high'}`,
                );
            notes.unshift(
                `Sorted by “${grid.columns[at]}”, ${down ? 'high to low' : 'low to high'}`,
            );
            if ([at, next].some((one) => one >= 0 && isUnclear(cellsOf(source, one))))
                notes.push('Dates sorted as text: day or month first isn’t clear');
        }
    } else notes.unshift(down ? 'Original order, reversed' : 'Original order');
    if (!sortBy && down) grid = { ...grid, rows: [...grid.rows].reverse() };
    const limit = Math.floor(Number(get('limit')) || 0);
    if (limit > 0 && grid.rows.length > limit) {
        notes.push(`First ${limit} of ${count(grid.rows.length, 'row')}`);
        grid = { ...grid, rows: grid.rows.slice(0, limit) };
    }
    return { grid, note: notes.join(' · '), hint };
}

export function mergeColumns(grid: Grid, get: Get) {
    const names = listOf(get('mergeColumns'));
    const name = text(get('mergeName')).trim() || 'Merged';
    const separator = text(get('separator') ?? get('mergeWith'));
    const keep = on(get('keep-source-columns'));
    const found = names.map((column) => findColumn(grid, column));
    const missing = names.filter((_, index) => (found[index] ?? -1) < 0);
    if (!names.length) return { grid, note: `Choose the columns to merge into “${name}”` };
    const absent = missing.length
        ? `No column ${missing.map((item) => `“${item}”`).join(', ')} · `
        : '';
    const present = names.filter((_, index) => (found[index] ?? -1) >= 0);
    if (!present.length) return { grid, note: `${absent}nothing to merge into “${name}”` };
    const used = new Set(found.filter((index) => index >= 0));
    const columns = [...grid.columns.filter((_, index) => keep || !used.has(index)), name];
    const rows = grid.rows.map((row) => [
        ...row.filter((_, index) => keep || !used.has(index)),
        found
            .filter((index) => index >= 0)
            .map((index) => row[index] ?? '')
            .join(separator),
    ]);
    const joined =
        separator === ''
            ? 'nothing between'
            : separator === ' '
              ? 'a space between'
              : `“${separator}” between`;
    return {
        grid: { columns, rows },
        note: `${absent}${present.join(' + ')} → ${name}, ${joined}${keep ? ' · sources kept' : ''}`,
    };
}

export function columnType(cells: string[], reader?: NumberReader) {
    const filled = cells.filter((cell) => cell.trim());
    if (!filled.length) return 'empty';
    const share = (test: (cell: string) => boolean) => filled.filter(test).length / filled.length;
    const { read } = reader ?? numberReader(filled);
    if (share((cell) => read(cell) !== undefined) >= 0.8) return 'number';
    if (share(isDate) >= 0.8) return 'date';
    if (share(isEmail) >= 0.8) return 'email';
    if (new Set(filled.map((cell) => cell.toLowerCase())).size <= Math.max(3, filled.length / 3))
        return 'category';
    return 'text';
}

function fence(list: number[]) {
    const rank = (share: number) => {
        const at = share * (list.length - 1);
        const low = list[Math.floor(at)] ?? 0;
        return low + ((list[Math.ceil(at)] ?? 0) - low) * (at - Math.floor(at));
    };
    const [low, high] = [rank(0.25), rank(0.75)];
    const reach = 1.5 * (high - low);
    const slack = 1e-12 * (Math.abs(low) + Math.abs(high));
    return (x: number) => low - reach - x > slack || x - high - reach > slack;
}

function spreadOf(list: number[]) {
    const mean = list.reduce((sum, x) => sum + x, 0) / list.length;
    const same = list[0] === list.at(-1);
    const squares = same ? 0 : list.reduce((sum, x) => sum + (x - mean) ** 2, 0);
    const tidy = (x: number) =>
        String(Math.abs(x) >= 1e5 ? Number(x.toFixed(2)) : Number(x.toPrecision(6)));
    return [
        tidy(mean),
        list.length > 1 ? tidy(Math.sqrt(squares / (list.length - 1))) : '—',
        String(list.filter(fence(list)).length),
    ];
}

function commonest(cells: string[]) {
    const seen = new Map<string, number>();
    for (const cell of cells) seen.set(cell.trim(), (seen.get(cell.trim()) ?? 0) + 1);
    const top = [...seen]
        .filter(([, times]) => times > 1)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
    return top.map(([value, times]) => `${value} ×${times}`).join(', ') || '—';
}

function lengths(cells: string[]) {
    const sizes = cells.map((cell) => [...cell.trim()].length);
    const low = sizes.reduce((least, size) => Math.min(least, size), Infinity);
    const high = sizes.reduce((most, size) => Math.max(most, size), 0);
    return low === high ? String(low) : `${low}–${high}`;
}

function shareOf(part: number, all: number) {
    const share = all ? Number(((part / all) * 100).toFixed(1)) : 0;
    if (part && !share) return '<0.1%';
    return part < all && share === 100 ? '>99.9%' : `${share}%`;
}

export function profile(grid: Grid, markers: Set<string>, whole = grid) {
    return grid.columns.map((column, at) => {
        const cells = grid.rows.map((row) => row[at] ?? '');
        const kept = cells.filter((cell) => !isMissing(cell, markers));
        const reader = numberReader(cellsOf(whole, at));
        const { read } = reader;
        const type = columnType(kept, reader);
        const numbers = kept
            .flatMap((cell) => {
                const value = read(cell);
                return value === undefined ? [] : [{ cell, value }];
            })
            .sort((a, b) => a.value - b.value);
        const { cell: valueOf } = amountReader(kept);
        const known = kept.flatMap((cell) => {
            const value = valueOf(cell);
            return value === undefined ? [] : [{ cell, value }];
        });
        const sorted =
            type === 'number'
                ? numbers.map(({ cell }) => cell)
                : known.length > kept.length / 2
                  ? known.sort((a, b) => a.value - b.value).map(({ cell }) => cell)
                  : [...kept].sort((a, b) => a.localeCompare(b));
        const ranged = type === 'number' || type === 'date' || type === 'text';
        const spread = type === 'number' ? spreadOf(numbers.map(({ value }) => value)) : [];
        return [
            column,
            type,
            shareOf(kept.length, cells.length),
            String(new Set(kept.map((cell) => cell.trim())).size),
            ranged ? (sorted[0] ?? '—') : '—',
            ranged ? (sorted[sorted.length - 1] ?? '—') : '—',
            ...['—', '—', '—'].map((none, index) => spread[index] ?? none),
            commonest(kept),
            kept.length && type !== 'number' && type !== 'date' ? lengths(kept) : '—',
        ];
    });
}

function lineList(lines: number[]) {
    const runs: [number, number][] = [];
    for (const line of lines) {
        const last = runs.at(-1);
        if (last && line === last[1] + 1) last[1] = line;
        else runs.push([line, line]);
    }
    const shown = runs.slice(0, 20);
    const rest = runs.slice(20).reduce((sum, [from, to]) => sum + to - from + 1, 0);
    return `${shown.map(([from, to]) => (from === to ? from : `${from}–${to}`)).join(', ')}${rest ? ` and ${rest} more` : ''}`;
}

export const lineOf = (grid: Grid, index: number) => grid.lines?.[index] ?? index + 2;

export const completeRows = (grid: Grid, markers: Set<string>) =>
    grid.rows.filter((row) => grid.columns.every((_, at) => !isMissing(row[at] ?? '', markers)))
        .length;

export function missingReport(grid: Grid, markers: Set<string>) {
    return grid.columns.map((column, at) => {
        const cells = cellsOf(grid, at);
        const lines = cells.flatMap((cell, index) =>
            isMissing(cell, markers) ? [lineOf(grid, index)] : [],
        );
        const gaps = cells.filter((cell) => isMissing(cell, markers));
        const kinds = [...new Set(gaps.map((cell) => (cell.trim() ? cell.trim() : 'blank')))];
        return [
            column,
            String(gaps.length),
            shareOf(gaps.length, cells.length),
            kinds.join(', '),
            lineList(lines),
        ];
    });
}

export function validate(grid: Grid) {
    const problems: string[][] = [];
    if (grid.open)
        problems.push([String(grid.open), 'whole row', 'A quote opens here and never closes']);
    const names = new Map<string, number>();
    grid.columns.forEach((name, at) => {
        const key = name.trim().toLowerCase();
        if (!key) problems.push(['1', `Column ${at + 1}`, 'The column has no name']);
        else if (names.has(key))
            problems.push(['1', name.trim(), `The name is also used by column ${names.get(key)}`]);
        else names.set(key, at + 1);
    });
    const types = grid.columns.map((_, at) => columnType(cellsOf(grid, at)));
    const readers = grid.columns.map((_, at) => numberReader(cellsOf(grid, at)));
    grid.rows.forEach((row, index) => {
        const line = String(lineOf(grid, index));
        if (row.length === 1 && !row[0]?.trim() && grid.columns.length > 1) {
            problems.push([line, 'whole row', 'The line is empty']);
            return;
        }
        if (row.length !== grid.columns.length) {
            problems.push([
                line,
                'whole row',
                `${count(row.length, 'value')}; the header has ${grid.columns.length}`,
            ]);
            return;
        }
        row.forEach((cell, at) => {
            const value = cell.trim();
            if (!value) return;
            const name = grid.columns[at] ?? '';
            if (types[at] === 'number' && readers[at]?.read(value) === undefined)
                problems.push([line, name, `Not a number: “${value}”`]);
            if (types[at] === 'email' && !isEmail(value))
                problems.push([line, name, `Not an email: “${value}”`]);
            if (types[at] === 'date' && !isDate(value))
                problems.push([line, name, `Not a date: “${value}”`]);
        });
    });
    return problems;
}

function pickColumn(grid: Grid, wanted: string, numeric: boolean, whole: Grid, taken = -1) {
    if (wanted.trim()) return { at: findColumn(grid, wanted), name: wanted.trim() };
    const types = grid.columns.map((_, at) =>
        columnType(cellsOf(grid, at), numberReader(cellsOf(whole, at))),
    );
    const numbers = types.flatMap((type, at) => (type === 'number' ? [at] : []));
    const at = numeric
        ? (numbers.find((index) => index !== taken) ?? numbers[0] ?? -1)
        : ([types.indexOf('category'), types.findIndex((type) => type !== 'number')].find(
              (index) => index >= 0,
          ) ?? 0);
    return { at, name: grid.columns[at] ?? '' };
}

export function chartData(grid: Grid, get: Get, markers: Set<string>, whole = grid): ChartData {
    const kind = (text(get('chartType')) || 'bar') as ChartData['kind'];
    const bins = Math.min(50, Math.max(2, Math.round(Number(get('bins') ?? 10)) || 10));
    const x = pickColumn(grid, text(get('chartX')), kind === 'scatter', whole);
    const y = pickColumn(grid, text(get('chartY')), true, whole, kind === 'histogram' ? -1 : x.at);
    const names = {
        across: grid.columns[kind === 'histogram' ? y.at : x.at] ?? '',
        up: kind === 'histogram' ? 'rows' : (grid.columns[y.at] ?? ''),
    };
    const empty = { kind, bars: [], points: [], ...names };
    const problems = [
        kind !== 'histogram' && x.at < 0 ? `X: no column “${x.name}”` : '',
        y.at < 0 ? `Y: no column “${y.name}”` : '',
    ].filter(Boolean);
    if (problems.length)
        return { ...empty, caption: problems.join(' · '), error: problems.join(' · ') };
    const { read } = numberReader(cellsOf(whole, y.at));
    const rows = grid.rows.flatMap((row) => {
        const cell = row[y.at] ?? '';
        const value = isMissing(cell, markers) ? undefined : read(cell);
        return value === undefined ? [] : [{ x: row[x.at] ?? '', value }];
    });
    const yName = grid.columns[y.at] ?? '';
    const xName = grid.columns[x.at] ?? '';
    if (kind === 'histogram') {
        const values = rows.map((row) => row.value);
        const low = values.reduce((least, value) => Math.min(least, value), Infinity);
        const high = values.reduce((most, value) => Math.max(most, value), -Infinity);
        const step = (high - low) / bins || 1;
        const counts = Array.from({ length: bins }, () => 0);
        for (const value of values) {
            const bin = Math.min(bins - 1, Math.floor((value - low) / step + 1e-9));
            counts[bin] = (counts[bin] ?? 0) + 1;
        }
        const widest = Math.max(Math.abs(low), Math.abs(high)) / step || 1;
        const digits = Math.min(15, Math.max(4, Math.ceil(Math.log10(widest)) + 2));
        const bars = counts.map((value, index) => ({
            label: String(Number((low + step * index).toPrecision(digits))),
            value,
        }));
        return { ...empty, bars, caption: `Histogram · ${yName} in ${bins} bins` };
    }
    if (kind === 'scatter') {
        const across = numberReader(cellsOf(whole, x.at));
        const points = rows.flatMap((row) => {
            const value = across.read(row.x);
            return value === undefined ? [] : [{ x: value, y: row.value }];
        });
        if (!points.length) {
            const error = `X: “${xName}” has no numbers to plot`;
            return { ...empty, caption: error, error };
        }
        return { ...empty, points, caption: `Scatter · ${yName} against ${xName}` };
    }
    if (kind === 'line') {
        const bars = rows.map((row) => ({ label: row.x, value: row.value }));
        return { ...empty, bars, caption: `Line · ${yName} by ${xName}` };
    }
    const sums = new Map<string, number>();
    rows.forEach((row) => {
        const label = row.x.trim() || '(blank)';
        sums.set(label, (sums.get(label) ?? 0) + row.value);
    });
    const bars = [...sums].map(([label, value]) => ({
        label,
        value: Number(value.toPrecision(12)),
    }));
    return {
        ...empty,
        bars,
        caption: `${kind === 'pie' ? 'Pie' : 'Bar'} · ${yName} by ${xName}, summed`,
    };
}

export function gridBytes(grid: Grid, delimiter: string) {
    return [grid.columns, ...grid.rows].map((row) => csvLine(row, delimiter)).join('\n').length;
}

const SAMPLE = parseCsv('a,b\n" x ",1\n" x ",1\n,\n', ',');
console.assert(detectDelimiter('a;b;c\n1;2;3') === ';', 'semicolons detected');
console.assert(
    parseCsv('a,"b,c"\n1,"say ""hi"""', ',').rows[0]?.[1] === 'say "hi"',
    'quotes parsed',
);
console.assert(
    cleanGrid(SAMPLE, (key) => ({ trim: true, dropEmpty: true, deduplicate: true })[key]).grid.rows
        .length === 1,
    'trim, drop and dedupe',
);
console.assert(
    splitColumn(
        parseCsv('n\nAda Lovelace', ','),
        (key) => ({ column: 'n', splitOn: ' ' })[key],
    ).grid.columns.join() === 'n_1,n_2',
    'split replaces the column',
);
console.assert(
    sortFilter(parseCsv('t\n5\n40\n7', ','), (key) => ({ sortBy: 't', descending: true })[key])
        .grid.rows.map((row) => row[0])
        .join() === '40,7,5',
    'numeric sort',
);
const readAll = (...cells: string[]) => cells.map(numberReader(cells).read).join();
console.assert(
    readAll('1.234,56', '1.234', '(2,5) €') === '1234.56,1234,-2.5' &&
        readAll('৳1,00,000', '$1,234.5', '-£3', 'x') === '100000,1234.5,-3,' &&
        readAll('1.234', '1,234', 'SKU 12') === '1.234,1234,' &&
        readAll('0,125', '1,500', '192.168.100.101', '1e3') === '0.125,1.5,,1000' &&
        readAll('612 345 678', '91 234 56 78') === ',' &&
        readAll('02134', '10001', '1’234.5') === ',,1234.5',
    'numbers are read the way their column writes them',
);
const keptBy = (csv: string, filter: string, filterText: string) =>
    sortFilter(parseCsv(csv, ';'), (key) => ({ filterBy: 'v', filter, filterText })[key])
        .grid.rows.map(([name]) => name)
        .join('');
const orderBy = (...cells: string[]) =>
    sortFilter(parseCsv(`v\n${cells.join('\n')}`, ';'), (key) => ({ sortBy: 'v' })[key])
        .grid.rows.map(([cell]) => cell)
        .join();
console.assert(
    orderBy('05/03/2026', '20/01/2025', '28/02/2024') === '28/02/2024,20/01/2025,05/03/2026' &&
        orderBy('1 Mar 2026', '12 Dec 2025', 'TBD') === '12 Dec 2025,1 Mar 2026,TBD' &&
        orderBy('1.10.12', '1.2.13') === '1.2.13,1.10.12' &&
        orderBy('1234567890123456789', '1234567890123456781') ===
            '1234567890123456781,1234567890123456789',
    'dates sort by day, and versions and long ids by their digits',
);
const DATED = 'n;v\na;2025-05-01\nb;2026-01-31 10:00\nc;2026-02-01';
console.assert(
    keptBy(DATED, 'at-most', '2026-01-31') === 'ab' &&
        keptBy(DATED, 'greater-than', '2025') === 'bc' &&
        keptBy('n;v\na;2026-01-31 9:05\nb;2026-01-31 7:00', 'at-least', '2026-01-31 8:00') ===
            'a' &&
        keptBy('n;v\na;9,5%\nb;12%\nc;N/A', 'greater-than', '10') === 'b' &&
        keptBy('n;v\na;2,50\nb;4.75\nc;3.20', 'less-than', '3') === 'a',
    'a day or year typed alone means all of it, and percentages and mixed decimals compare',
);
console.assert(listOf('["a","b"]').length === 2 && listOf('a, b c').join('|') === 'a|b c', 'lists');

export function markerCounts(grid: Grid, markers: Set<string>) {
    if (!markers.size) return 'None set';
    const cells = grid.rows.flat().map((cell) => cell.trim().toLowerCase());
    return [...markers]
        .map((marker) => `${marker} ×${cells.filter((cell) => cell === marker).length}`)
        .join(', ');
}
