import { csvLine, delimiterName, listOf, type Get } from '@/lib/csv-table';

type Row = Record<string, string | number | boolean>;

const FIRST = [
    'Ada',
    'Lena',
    'Kofi',
    'Mei',
    'Ravi',
    'Ana',
    'Ola',
    'Sun',
    'Omar',
    'Ines',
    'Yuki',
    'Tariq',
];
const LAST = [
    'Rahman',
    'Vogel',
    'Mensah',
    'Chen',
    'Iyer',
    'Silva',
    'Berg',
    'Li',
    'Haddad',
    'Costa',
    'Sato',
    'Aziz',
];
const PLACES: [string, string, string][] = [
    ['Dhaka', 'Bangladesh', 'bd'],
    ['Berlin', 'Germany', 'de'],
    ['Accra', 'Ghana', 'gh'],
    ['Osaka', 'Japan', 'jp'],
    ['Lisbon', 'Portugal', 'pt'],
    ['Oslo', 'Norway', 'no'],
];
const JOBS = ['Engineer', 'Designer', 'Analyst', 'Nurse', 'Teacher', 'Chef'];
const FIRMS = [
    'Northwind',
    'Bluebird Labs',
    'Kestrel & Co',
    'Riverstone',
    'Brightpath',
    'Lumen Works',
];
const STREETS = ['Mill Road', 'Lake Street', 'Station Lane', 'Park Avenue', 'Hill View'];
const PRODUCTS = ['Desk lamp', 'Notebook', 'Water bottle', 'Backpack', 'Headphones', 'Mug'];
const STATUSES = ['paid', 'shipped', 'refunded', 'pending'];

function random(seed: number) {
    let state = Math.floor(seed) >>> 0 || 1;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
        mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
        return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    };
}

function record(dataset: string, index: number, next: () => number): Row {
    const pick = <T>(list: T[]) => list[Math.floor(next() * list.length)] as T;
    const digits = (count: number) =>
        Array.from({ length: count }, () => Math.floor(next() * 10)).join('');
    const hex = (count: number) =>
        Array.from({ length: count }, () => Math.floor(next() * 16).toString(16)).join('');
    const first = pick(FIRST);
    const last = pick(LAST);
    const [city, country, tld] = pick(PLACES);
    const firm = pick(FIRMS);
    const slug = firm.toLowerCase().replace(/[^a-z]+/g, '');
    const created = new Date(Date.UTC(2026, Math.floor(next() * 12), 1 + Math.floor(next() * 28)));
    const shared = {
        id: index + 1,
        uuid: `${hex(8)}-${hex(4)}-4${hex(3)}-${pick(['8', '9', 'a', 'b'])}${hex(3)}-${hex(12)}`,
        city,
        country,
        createdAt: created.toISOString().slice(0, 10),
        active: next() > 0.25,
    };
    if (dataset === 'companies')
        return {
            ...shared,
            company: firm,
            website: `https://${slug}.example`,
            email: `hello@${slug}.example`,
            employees: 10 + Math.floor(next() * 990),
        };
    if (dataset === 'orders')
        return {
            ...shared,
            fullName: `${first} ${last}`,
            email: `${first}.${last}@example.${tld}`.toLowerCase(),
            total: Math.round(next() * 40000) / 100,
            status: pick(STATUSES),
        };
    if (dataset === 'products')
        return {
            ...shared,
            sku: `SKU-${digits(5)}`,
            product: pick(PRODUCTS),
            price: Math.round(next() * 9000 + 500) / 100,
            stock: Math.floor(next() * 200),
        };
    const age = 18 + Math.floor(next() * 60);
    return {
        ...shared,
        firstName: first,
        lastName: last,
        fullName: `${first} ${last}`,
        username: `${first}${last.charAt(0)}${digits(2)}`.toLowerCase(),
        email: `${first}.${last}@example.${tld}`.toLowerCase(),
        phone: `+${digits(2)} ${digits(3)} ${digits(4)}`,
        birthDate: `${2026 - age}-${String(1 + Math.floor(next() * 12)).padStart(2, '0')}-${String(1 + Math.floor(next() * 28)).padStart(2, '0')}`,
        age,
        jobTitle: pick(JOBS),
        company: firm,
        website: `https://${slug}.example`,
        street: `${1 + Math.floor(next() * 200)} ${pick(STREETS)}`,
        postcode: digits(5),
        ip: `${10 + Math.floor(next() * 200)}.${Math.floor(next() * 255)}.${Math.floor(next() * 255)}.${1 + Math.floor(next() * 254)}`,
    };
}

export const MOCK_FIELDS = [
    ...Object.keys(record('people', 0, random(1))),
    ...['product', 'price', 'stock', 'sku', 'status', 'total'],
];

export function mockRows(types: string[], count: number, seed: number, nulls: number) {
    const next = random(seed);
    return Array.from({ length: count }, (_, index) => {
        const row = {
            ...record('orders', index, next),
            ...record('products', index, next),
            ...record('people', index, next),
        };
        return types.map((type) =>
            type !== 'id' && next() * 100 < nulls ? null : (row[type] ?? null),
        );
    });
}

const value = (item: string | number | boolean | undefined) =>
    typeof item === 'string' ? `'${item.replace(/'/g, "''")}'` : String(item);

const CSV_FIELDS = 'id, fullName, email, city';

export function mockData(id: string, get: Get) {
    const total = Math.min(1000, Math.max(1, Math.round(Number(get('count') ?? 25)) || 25));
    const seed = Math.round(Number(get('seed') ?? 1)) || 0;
    const next = random(seed);
    const csvOnly = id === 'mock-csv-generator';
    const users = id === 'mock-json-generator';
    const dataset = csvOnly ? 'people' : String(get('dataset') ?? 'people');
    const rows = Array.from({ length: total }, (_, index) => record(dataset, index, next));
    const available = Object.keys(rows[0] ?? {});
    const wanted = csvOnly
        ? listOf(get('fields') ?? CSV_FIELDS)
        : users
          ? ['id', 'fullName', 'email', 'active', 'age']
          : listOf(get('fields'));
    const fields = wanted.filter((field) => available.includes(field));
    const unknown = wanted.filter((field) => !available.includes(field));
    const columns = fields.length ? fields : available;
    const picked = rows.map((row) =>
        Object.fromEntries(columns.map((column) => [column, row[column]])),
    );
    const format = csvOnly ? 'csv' : String(get('format') ?? 'json').toLowerCase();
    const delimiter = csvOnly ? String(get('delimiter') ?? ',') : ',';
    let lines: string[];
    if (format === 'csv')
        lines = [columns, ...picked.map((row) => columns.map((column) => String(row[column])))].map(
            (row) => csvLine(row, delimiter),
        );
    else if (format === 'sql')
        lines = [
            `INSERT INTO ${dataset} (${columns.join(', ')}) VALUES`,
            ...picked.map(
                (row, index) =>
                    `  (${columns.map((column) => value(row[column])).join(', ')})${index === picked.length - 1 ? ';' : ','}`,
            ),
        ];
    else if (format === 'typescript')
        lines = [
            `export const ${dataset} = [`,
            ...picked.map(
                (row) =>
                    `  { ${columns.map((column) => `${column}: ${typeof row[column] === 'string' ? JSON.stringify(row[column]) : String(row[column])}`).join(', ')} },`,
            ),
            '];',
        ];
    else
        lines = [
            '[',
            ...picked.map(
                (row, index) => `  ${JSON.stringify(row)}${index === picked.length - 1 ? '' : ','}`,
            ),
            ']',
        ];
    const skipped = unknown.length ? ` · not in ${dataset}: ${unknown.join(', ')}` : '';
    return {
        lines,
        summary: `${total} ${dataset} · ${columns.length} fields${csvOnly ? ` · ${delimiterName(delimiter)}-separated` : ''}${skipped}`,
    };
}

const get = (values: Record<string, unknown>) => (key: string) => values[key];
console.assert(
    mockData('mock-data-generator', get({ seed: 7, count: 3 })).lines.join() ===
        mockData('mock-data-generator', get({ seed: 7, count: 3 })).lines.join(),
    'same seed, same rows',
);
console.assert(
    mockData('mock-csv-generator', get({ count: 2, delimiter: ';' })).lines[0] ===
        'id;fullName;email;city',
    'csv header',
);
console.assert(
    mockData('mock-csv-generator', get({ count: 1, fields: '["id","country"]' })).lines[0] ===
        'id,country',
    'csv has the chosen columns',
);
console.assert(
    mockData('mock-data-generator', get({ format: 'sql', count: 1 })).lines.length === 2,
    'sql insert',
);
