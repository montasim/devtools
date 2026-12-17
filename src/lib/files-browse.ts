type Get = (key: string) => unknown;

export type BrowseTable = {
    columns: string[];
    rows: string[][];
    status: [string, string];
};

export type BrowseView = BrowseTable & { query: string; total: number };

const UNITS: Record<string, number> = { B: 1e-6, KB: 1e-3, MB: 1, GB: 1e3 };

export function megabytes(size: string) {
    const match = /^([\d.]+)\s*(B|KB|MB|GB)$/.exec(size.trim());
    return match ? Number(match[1]) * (UNITS[match[2]] ?? 1) : 0;
}

export function sizeText(mb: number) {
    if (mb < 1) return `${Number((mb * 1000).toFixed(1))} KB`;
    return `${Number(mb.toFixed(1))} MB`;
}

function text(get: Get, key: string, fallback = '') {
    const value = get(key);
    return value === undefined || value === null ? fallback : String(value);
}

function number(get: Get, key: string, fallback: number) {
    const value = Number(get(key));
    return Number.isFinite(value) ? value : fallback;
}

export function archiveFileName(name: string) {
    const clean = name.trim().replace(/\.zip$/i, '') || 'archive';
    return `${clean}.zip`;
}

function zipCreate(table: BrowseTable, get: Get): BrowseTable {
    const compress = get('compress') !== false;
    const rows = table.rows.map(([name, size, packed]) => {
        const out = compress ? packed : size;
        const saved = Math.round((1 - megabytes(out) / megabytes(size)) * 100);
        return [name, size, out, `${Math.max(0, saved)}%`];
    });
    const before = rows.reduce((sum, row) => sum + megabytes(row[1]), 0);
    const after = rows.reduce((sum, row) => sum + megabytes(row[2]), 0);
    const saved = Math.round((1 - after / before) * 100);
    return {
        columns: table.columns,
        rows,
        status: [
            archiveFileName(text(get, 'archiveName', 'archive')),
            compress
                ? `${sizeText(after)} · ${saved}% smaller`
                : `${sizeText(after)} · stored without compression`,
        ],
    };
}

function splitName(name: string) {
    const dot = name.lastIndexOf('.');
    return dot > 0
        ? { stem: name.slice(0, dot), ext: name.slice(dot + 1) }
        : { stem: name, ext: '' };
}

export function renameFiles(
    names: string[],
    options: {
        pattern: string;
        find: string;
        replacement: string;
        letterCase: string;
        start: number;
        padding: number;
    },
) {
    return names.map((name, index) => {
        const { stem, ext } = splitName(name);
        const base = options.find ? stem.split(options.find).join(options.replacement) : stem;
        const tokens: Record<string, string> = {
            name: base,
            ext,
            dotext: ext ? `.${ext}` : '',
            n: String(index + options.start).padStart(options.padding, '0'),
        };
        const renamed = options.pattern
            .replace(/\{(name|ext|dotext|n)\}/g, (_, key: string) => tokens[key] ?? '')
            .trim();
        if (!renamed || /[{}\\/]/.test(renamed)) return '';
        return options.letterCase === 'Uppercase'
            ? renamed.toUpperCase()
            : options.letterCase === 'Lowercase'
              ? renamed.toLowerCase()
              : renamed;
    });
}

function fileRename(table: BrowseTable, get: Get): BrowseTable {
    const names = table.rows.map((row) => row[0]);
    const find = text(get, 'find');
    const replacement = text(get, 'replacement');
    const start = Math.max(0, Math.round(number(get, 'start', 1)));
    const padding = Math.min(9, Math.max(1, Math.round(number(get, 'padding', 2))));
    const renamed = renameFiles(names, {
        pattern: text(get, 'pattern', '{name}{dotext}'),
        find,
        replacement,
        letterCase: text(get, 'letterCase', 'Keep'),
        start,
        padding,
    });
    const seen = new Map<string, number>();
    for (const name of renamed) seen.set(name, (seen.get(name) ?? 0) + 1);
    const rows = names.map((name, index) => {
        const next = renamed[index] ?? '';
        const status = !next
            ? 'Invalid name'
            : (seen.get(next) ?? 0) > 1
              ? 'Name clash'
              : next === name
                ? 'Unchanged'
                : 'Ready';
        return [name, next || '—', status];
    });
    const changed = rows.filter((row) => row[2] === 'Ready').length;
    const clashes = rows.filter((row) => row[2] === 'Name clash').length;
    const hits = find ? names.filter((name) => splitName(name).stem.includes(find)).length : 0;
    const numbers = `{n} = ${String(start).padStart(padding, '0')}–${String(start + names.length - 1).padStart(padding, '0')}`;
    return {
        columns: table.columns,
        rows,
        status: [
            `${changed} of ${names.length} files renamed`,
            [
                clashes ? `${clashes} name clashes` : 'No name clashes',
                find
                    ? `“${find}” → “${replacement}” in ${hits} ${hits === 1 ? 'name' : 'names'}`
                    : replacement
                      ? 'Replace with needs Find in name'
                      : '',
                numbers,
            ]
                .filter(Boolean)
                .join(' · '),
        ],
    };
}

export function browseView(id: string, table: BrowseTable, get: Get): BrowseView {
    const shaped =
        id === 'zip-creator'
            ? zipCreate(table, get)
            : id === 'batch-rename'
              ? fileRename(table, get)
              : table;
    const query = text(get, 'query').trim().toLowerCase();
    const rows = query
        ? shaped.rows.filter((row) => row.some((cell) => cell.toLowerCase().includes(query)))
        : shaped.rows;
    return {
        ...shaped,
        rows,
        query,
        total: shaped.rows.length,
        status: query
            ? [`${rows.length} of ${shaped.rows.length} shown`, shaped.status[1]]
            : shaped.status,
    };
}

const SAMPLE: BrowseTable = {
    columns: ['Current name', 'New name', 'Status'],
    rows: [
        ['IMG_0101.jpg', '', ''],
        ['notes.txt', '', ''],
    ],
    status: ['', ''],
};
const values: Record<string, unknown> = { pattern: 'trip-{n}{dotext}', letterCase: 'Uppercase' };
const renamed = browseView('batch-rename', SAMPLE, (key) => values[key]);
console.assert(renamed.rows[0][1] === 'TRIP-01.JPG', 'pattern, number and case');
console.assert(renamed.rows[1][1] === 'TRIP-02.TXT', 'numbers count up');
console.assert(
    browseView('batch-rename', SAMPLE, (key) => ({ query: 'notes' })[key]).rows.length === 1,
    'query filters rows',
);
console.assert(megabytes('2 KB') === 0.002 && sizeText(0.0008) === '0.8 KB', 'size units');
console.assert(archiveFileName(' backup.zip ') === 'backup.zip', 'archive name keeps one .zip');
