export type Grid = { columns: string[]; rows: string[][] };

export type Get = (key: string) => unknown;

export type ChartBar = { label: string; value: number };

export type ChartData = {
    kind: 'bar' | 'line' | 'histogram' | 'scatter' | 'pie';
    bars: ChartBar[];
    points: { x: number; y: number }[];
    caption: string;
    error?: string;
};

const NAMES: Record<string, string> = { ',': 'comma', ';': 'semicolon', '\t': 'tab', '|': 'pipe' };

export const delimiterName = (delimiter: string) => NAMES[delimiter] ?? `“${delimiter}”`;

const text = (value: unknown) => (value === undefined || value === null ? '' : String(value));
const on = (value: unknown) => value === true || value === 'true';
const count = (value: number, one: string, many = `${one}s`) =>
    `${value.toLocaleString('en-GB')} ${value === 1 ? one : many}`;

export function detectDelimiter(source: string) {
    const first = source.split('\n')[0] ?? '';
    return [',', ';', '\t', '|'].reduce(
        (best, next) => (first.split(next).length > first.split(best).length ? next : best),
        ',',
    );
}

export function parseCsv(source: string, delimiter: string): Grid {
    const records: string[][] = [];
    let row: string[] = [];
    let cell = '';
    let quoted = false;
    for (let index = 0; index < source.length; index++) {
        const char = source[index];
        if (quoted) {
            if (char === '"' && source[index + 1] === '"') {
                cell += '"';
                index++;
            } else if (char === '"') quoted = false;
            else cell += char;
        } else if (char === '"' && cell === '') quoted = true;
        else if (char === delimiter) {
            row.push(cell);
            cell = '';
        } else if (char === '\n') {
            row.push(cell);
            records.push(row);
            row = [];
            cell = '';
        } else if (char !== '\r') cell += char;
    }
    if (cell !== '' || row.length) {
        row.push(cell);
        records.push(row);
    }
    const [columns = [], ...rows] = records;
    return { columns, rows };
}

export function csvLine(cells: string[], delimiter: string) {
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
    const wanted = name.trim().toLowerCase();
    return wanted ? grid.columns.findIndex((column) => column.trim().toLowerCase() === wanted) : -1;
}

const isNumber = (cell: string) =>
    /^[-+]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?$/.test(cell.trim()) && /\d/.test(cell);
const toNumber = (cell: string) => Number(cell.trim().replace(/,/g, ''));
const isEmail = (cell: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(cell.trim());
const isDate = (cell: string) => /^\d{4}-\d{2}-\d{2}/.test(cell.trim());

export function missingSet(value: unknown) {
    return new Set(listOf(value).map((item) => item.toLowerCase()));
}

export function isMissing(cell: string, markers: Set<string>) {
    return cell.trim() === '' || markers.has(cell.trim().toLowerCase());
}

function normalizeCell(cell: string, mode: string) {
    const value = cell.trim();
    if (mode === 'lowercase') return cell.toLowerCase();
    if (mode === 'uppercase') return cell.toUpperCase();
    if (mode === 'number') return isNumber(value) ? String(toNumber(value)) : cell;
    if (mode === 'boolean') {
        if (/^(true|yes|y|on)$/i.test(value)) return 'true';
        if (/^(false|no|n|off)$/i.test(value)) return 'false';
        return cell;
    }
    if (mode === 'date' && value && !isDate(value) && !isNumber(value)) {
        const date = new Date(value);
        if (Number.isNaN(date.getTime())) return cell;
        const pad = (part: number) => String(part).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }
    return cell;
}

function mapCells(grid: Grid, only: number, change: (cell: string) => string) {
    let changed = 0;
    const rows = grid.rows.map((row) =>
        row.map((cell, index) => {
            if (only >= 0 && index !== only) return cell;
            const next = change(cell);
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

export function duplicateRows(grid: Grid) {
    const first = new Map<string, number>();
    const found: number[] = [];
    grid.rows.forEach((row, index) => {
        const key = JSON.stringify(row);
        const at = first.get(key);
        if (at === undefined) first.set(key, index);
        else found.push(index);
    });
    return found;
}

export function splitColumn(grid: Grid, get: Get) {
    const name = text(get('column'));
    const separator = text(get('splitOn') ?? ' ') || ' ';
    const at = findColumn(grid, name);
    const shown = separator === ' ' ? 'a space' : `“${separator}”`;
    const prefixed = text(get('splitPrefix')).trim();
    const plan = `on ${shown}${prefixed ? ` into ${prefixed}_1…` : ''}${on(get('keepOriginal')) ? ', original kept' : ''}`;
    if (!name.trim()) return { grid, note: `Choose a column to split ${plan}` };
    if (at < 0) return { grid, note: `No column “${name.trim()}” to split ${plan}` };
    const pieces = grid.rows.map((row) => (row[at] ?? '').split(separator));
    const width = Math.max(1, ...pieces.map((list) => list.length));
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
        const result = mapCells(grid, column.trim() ? at : -1, (cell) => normalizeCell(cell, mode));
        grid = result.grid;
        steps.push(
            column.trim() && at < 0
                ? `Normalize: no column “${column.trim()}”`
                : `Normalize ${at >= 0 ? `“${grid.columns[at]}”` : 'every column'} to ${mode} · ${count(result.changed, 'cell')}`,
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

function compare(left: string, right: string) {
    if (isNumber(left) && isNumber(right)) return toNumber(left) - toNumber(right);
    return left.localeCompare(right, 'en', { sensitivity: 'base', numeric: true });
}

export function sortFilter(source: Grid, get: Get) {
    let grid = source;
    const notes: string[] = [];
    const filterBy = text(get('filterBy')).trim();
    const how = text(get('filter')) || 'contains';
    const wanted = text(get('filterText'));
    const sensitive = on(get('caseSensitive'));
    if (filterBy) {
        const at = findColumn(grid, filterBy);
        const rule = `${how.replace(/-/g, ' ')}${how === 'empty' || how === 'not-empty' ? '' : ` “${wanted}”`}${sensitive ? ', match case' : ''}`;
        if (at < 0) notes.push(`No column “${filterBy}” to filter (${rule})`);
        else {
            const fold = (value: string) => (sensitive ? value : value.toLowerCase());
            const test = (cell: string) => {
                if (how === 'empty') return cell.trim() === '';
                if (how === 'not-empty') return cell.trim() !== '';
                if (how === 'greater-than' || how === 'less-than') {
                    if (!isNumber(cell) || !isNumber(wanted)) return false;
                    return how === 'greater-than'
                        ? toNumber(cell) > toNumber(wanted)
                        : toNumber(cell) < toNumber(wanted);
                }
                if (how === 'equals') return fold(cell.trim()) === fold(wanted.trim());
                if (how === 'starts-with') return fold(cell).startsWith(fold(wanted));
                return fold(cell).includes(fold(wanted));
            };
            grid = { ...grid, rows: grid.rows.filter((row) => test(row[at] ?? '')) };
            notes.push(`${grid.columns[at]} ${rule}`);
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
            const rows = [...grid.rows].sort((a, b) => {
                const left = a[at] ?? '';
                const right = b[at] ?? '';
                if (!left.trim() || !right.trim())
                    return Number(!left.trim()) - Number(!right.trim());
                return down ? compare(right, left) : compare(left, right);
            });
            grid = { ...grid, rows };
            notes.unshift(`Sorted by ${grid.columns[at]}, ${down ? 'high to low' : 'low to high'}`);
        }
    } else notes.unshift(down ? 'Original order, reversed' : 'Original order');
    if (!sortBy && down) grid = { ...grid, rows: [...grid.rows].reverse() };
    return { grid, note: notes.join(' · ') };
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

function columnType(cells: string[]) {
    const filled = cells.filter((cell) => cell.trim());
    if (!filled.length) return 'empty';
    const share = (test: (cell: string) => boolean) => filled.filter(test).length / filled.length;
    if (share(isNumber) >= 0.8) return 'number';
    if (share(isDate) >= 0.8) return 'date';
    if (share(isEmail) >= 0.8) return 'email';
    if (new Set(filled.map((cell) => cell.toLowerCase())).size <= Math.max(3, filled.length / 3))
        return 'category';
    return 'text';
}

export function profile(grid: Grid, markers: Set<string>) {
    return grid.columns.map((column, at) => {
        const cells = grid.rows.map((row) => row[at] ?? '');
        const kept = cells.filter((cell) => !isMissing(cell, markers));
        const type = columnType(kept);
        const sorted =
            type === 'number'
                ? [...kept].sort((a, b) => toNumber(a) - toNumber(b))
                : [...kept].sort((a, b) => a.localeCompare(b));
        const ranged = type === 'number' || type === 'date' || type === 'text';
        const share = cells.length ? (kept.length / cells.length) * 100 : 0;
        return [
            column,
            type,
            `${Number(share.toFixed(1))}%`,
            String(new Set(kept).size),
            ranged ? (sorted[0] ?? '—') : '—',
            ranged ? (sorted[sorted.length - 1] ?? '—') : '—',
        ];
    });
}

export function missingReport(grid: Grid, markers: Set<string>) {
    return grid.columns.map((column, at) => {
        const cells = grid.rows.map((row) => row[at] ?? '');
        const gaps = cells.filter((cell) => isMissing(cell, markers));
        const kinds = [...new Set(gaps.map((cell) => (cell.trim() ? cell.trim() : 'blank')))];
        return [
            column,
            String(gaps.length),
            `${cells.length ? Number(((gaps.length / cells.length) * 100).toFixed(1)) : 0}%`,
            kinds.join(', '),
        ];
    });
}

export function validate(grid: Grid) {
    const problems: string[][] = [];
    const types = grid.columns.map((_, at) => columnType(grid.rows.map((row) => row[at] ?? '')));
    grid.rows.forEach((row, index) => {
        const line = String(index + 2);
        if (row.length !== grid.columns.length) {
            problems.push([
                line,
                '—',
                `${row.length} values; the header has ${grid.columns.length}`,
            ]);
            return;
        }
        row.forEach((cell, at) => {
            const value = cell.trim();
            if (!value) return;
            if (types[at] === 'number' && !isNumber(value))
                problems.push([line, grid.columns[at] ?? '', `Not a number: “${value}”`]);
            if (types[at] === 'email' && !isEmail(value))
                problems.push([line, grid.columns[at] ?? '', `Not an email: “${value}”`]);
            if (types[at] === 'date' && !isDate(value))
                problems.push([line, grid.columns[at] ?? '', `Not a date: “${value}”`]);
        });
    });
    return problems;
}

function pickColumn(grid: Grid, wanted: string, numeric: boolean) {
    if (wanted.trim()) return { at: findColumn(grid, wanted), name: wanted.trim() };
    const types = grid.columns.map((_, at) => columnType(grid.rows.map((row) => row[at] ?? '')));
    const at = numeric
        ? types.indexOf('number')
        : types.indexOf('category') >= 0
          ? types.indexOf('category')
          : types.findIndex((type) => type !== 'number');
    return { at, name: grid.columns[at] ?? '' };
}

export function chartData(grid: Grid, get: Get, markers: Set<string>): ChartData {
    const kind = (text(get('chartType')) || 'bar') as ChartData['kind'];
    const bins = Math.min(50, Math.max(2, Math.round(Number(get('bins') ?? 10)) || 10));
    const x = pickColumn(grid, text(get('chartX')), kind === 'scatter');
    const y = pickColumn(grid, text(get('chartY')), true);
    const empty = { kind, bars: [], points: [] };
    const problems = [
        kind !== 'histogram' && x.at < 0 ? `X: no column “${x.name}”` : '',
        y.at < 0 ? `Y: no column “${y.name}”` : '',
    ].filter(Boolean);
    if (problems.length)
        return { ...empty, caption: problems.join(' · '), error: problems.join(' · ') };
    const rows = grid.rows.filter(
        (row) => !isMissing(row[y.at] ?? '', markers) && isNumber(row[y.at] ?? ''),
    );
    const yName = grid.columns[y.at] ?? '';
    const xName = grid.columns[x.at] ?? '';
    if (kind === 'histogram') {
        const values = rows.map((row) => toNumber(row[y.at] ?? ''));
        const low = Math.min(...values);
        const high = Math.max(...values);
        const step = (high - low) / bins || 1;
        const bars = Array.from({ length: bins }, (_, index) => ({
            label: String(Math.round(low + step * index)),
            value: values.filter(
                (value) => Math.min(bins - 1, Math.floor((value - low) / step)) === index,
            ).length,
        }));
        return { kind, bars, points: [], caption: `Histogram · ${yName} in ${bins} bins` };
    }
    if (kind === 'scatter') {
        const points = rows
            .filter((row) => isNumber(row[x.at] ?? ''))
            .map((row) => ({ x: toNumber(row[x.at] ?? ''), y: toNumber(row[y.at] ?? '') }));
        if (!points.length) {
            const error = `X: “${xName}” has no numbers to plot`;
            return { ...empty, caption: error, error };
        }
        return { kind, bars: [], points, caption: `Scatter · ${yName} against ${xName}` };
    }
    if (kind === 'line') {
        const bars = rows.map((row) => ({
            label: row[x.at] ?? '',
            value: toNumber(row[y.at] ?? ''),
        }));
        return { kind, bars, points: [], caption: `Line · ${yName} by ${xName}` };
    }
    const sums = new Map<string, number>();
    rows.forEach((row) => {
        const label = (row[x.at] ?? '').trim() || '(blank)';
        sums.set(label, (sums.get(label) ?? 0) + toNumber(row[y.at] ?? ''));
    });
    const bars = [...sums].map(([label, value]) => ({
        label,
        value: Math.round(value * 100) / 100,
    }));
    return {
        kind,
        bars,
        points: [],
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
console.assert(listOf('["a","b"]').length === 2 && listOf('a, b c').join('|') === 'a|b c', 'lists');

export function markerCounts(grid: Grid, markers: Set<string>) {
    if (!markers.size) return 'None set';
    const cells = grid.rows.flat().map((cell) => cell.trim().toLowerCase());
    return [...markers]
        .map((marker) => `${marker} ×${cells.filter((cell) => cell === marker).length}`)
        .join(', ');
}
