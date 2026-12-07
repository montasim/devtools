import { toTypeScript } from '@/features/json/engine/convert';
import { writeCsv } from '@/features/json/engine/csv';
import { INSERT_DEFAULTS, jsonToInsert } from '@/features/data-tools/sql-insert';

/*
 * Fake people and companies, the same for the same seed (so a saved or shared result reopens
 * identical). Nothing points at anyone real: emails and websites use the reserved example.*
 * domains, phones the fictional 555-01xx range, IPs the documentation blocks.
 */

/** mulberry32: small, fast and good enough for test data. */
export function random(seed: number) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const FIRST =
    'Ada Amara Aiko Alejandro Amir Ana Arjun Astrid Ayesha Ben Carlos Chen Chloe Dani Diego Elena Emeka Emma Farah Felix Hana Hugo Ines Ivan Jamal Jana Javier Jin Kai Kofi Lara Leila Liam Lina Luca Maya Mei Mia Nadia Nia Noah Olga Omar Priya Rafael Ravi Rosa Sami Sara Sofia Tariq Theo Tomas Uma Yara Yusuf Zara Zoe'.split(
        ' ',
    );
const LAST =
    'Abebe Ahmed Alvarez Anderson Bauer Becker Chen Costa Dubois Eriksen Fischer Garcia Haddad Hansen Ibrahim Ito Jansen Kaur Kim Kowalski Larsen Lee Lopez Martin Meyer Moreau Murphy Nakamura Ng Novak Okafor Olsen Park Patel Perez Petrov Quinn Rahman Rossi Santos Sato Schmidt Silva Singh Smith Suzuki Tanaka Thompson Torres Tran Varga Wagner Walsh Wang Weber Wilson Yilmaz Zhang'.split(
        ' ',
    );
const STREETS =
    'Maple Oak Cedar Elm Pine Birch Willow Station Market Harbour Mill River Park Church Bridge Garden Hill Lake Meadow Orchard'.split(
        ' ',
    );
const STREET_KIND = ['Street', 'Road', 'Avenue', 'Lane', 'Way', 'Place'];
const PLACES: [city: string, country: string, postcode: (r: () => number) => string][] = [
    ['Berlin', 'Germany', (r) => `1${int(r, 0, 4)}${pad(int(r, 0, 999), 3)}`],
    ['Vienna', 'Austria', (r) => `1${pad(int(r, 10, 230), 3)}`],
    ['Lisbon', 'Portugal', (r) => `1${int(r, 0, 9)}${int(r, 0, 9)}0-${pad(int(r, 0, 999), 3)}`],
    ['Toronto', 'Canada', () => 'M5V 2T6'],
    ['Austin', 'United States', (r) => `787${pad(int(r, 1, 99), 2)}`],
    ['Dublin', 'Ireland', () => 'D02 X285'],
    ['Lyon', 'France', (r) => `6900${int(r, 1, 9)}`],
    ['Osaka', 'Japan', (r) => `5${pad(int(r, 30, 99), 2)}-${pad(int(r, 0, 9999), 4)}`],
    ['Nairobi', 'Kenya', () => '00100'],
    ['Melbourne', 'Australia', (r) => `30${pad(int(r, 0, 99), 2)}`],
    ['Dhaka', 'Bangladesh', (r) => `12${pad(int(r, 0, 99), 2)}`],
    ['São Paulo', 'Brazil', (r) => `0${int(r, 1000, 9999)}-000`],
];
const COMPANY_A =
    'Acme Blue Bright Cloud Copper Delta Echo Granite Harbor Lumen North Nova Orbit Pine Quartz River Silver Summit Swift Vertex'.split(
        ' ',
    );
const COMPANY_B = [
    'Labs',
    'Systems',
    'Works',
    'Analytics',
    'Health',
    'Logistics',
    'Studio',
    'Foods',
    'Energy',
    'Software',
];
const COMPANY_C = ['Ltd', 'Inc.', 'GmbH', 'Co.', ''];
const JOBS =
    'Software Engineer|Product Manager|Data Analyst|UX Designer|Account Manager|Support Specialist|DevOps Engineer|Marketing Lead|Financial Analyst|HR Partner|Sales Representative|QA Engineer|Research Scientist|Operations Manager|Technical Writer'.split(
        '|',
    );
const DOMAINS = ['example.com', 'example.org', 'example.net'];

const int = (r: () => number, min: number, max: number) => min + Math.floor(r() * (max - min + 1));
const pick = <T>(r: () => number, list: readonly T[]) => list[Math.floor(r() * list.length)];
const pad = (n: number, w: number) => String(n).padStart(w, '0');
const slug = (s: string) =>
    s
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '');

export const FIELDS = [
    { id: 'id', label: 'ID', type: 'int' },
    { id: 'uuid', label: 'UUID', type: 'text' },
    { id: 'firstName', label: 'First name', type: 'text' },
    { id: 'lastName', label: 'Last name', type: 'text' },
    { id: 'fullName', label: 'Full name', type: 'text' },
    { id: 'username', label: 'Username', type: 'text' },
    { id: 'email', label: 'Email', type: 'text' },
    { id: 'phone', label: 'Phone', type: 'text' },
    { id: 'birthDate', label: 'Date of birth', type: 'date' },
    { id: 'age', label: 'Age', type: 'int' },
    { id: 'jobTitle', label: 'Job title', type: 'text' },
    { id: 'company', label: 'Company', type: 'text' },
    { id: 'website', label: 'Website', type: 'text' },
    { id: 'street', label: 'Street', type: 'text' },
    { id: 'city', label: 'City', type: 'text' },
    { id: 'postcode', label: 'Postcode', type: 'text' },
    { id: 'country', label: 'Country', type: 'text' },
    { id: 'ip', label: 'IP address', type: 'text' },
    { id: 'createdAt', label: 'Created at', type: 'datetime' },
    { id: 'active', label: 'Active', type: 'bool' },
] as const;
export type FieldId = (typeof FIELDS)[number]['id'];
export type Record_ = Partial<Record<FieldId, string | number | boolean>>;
export const DEFAULT_FIELDS: FieldId[] = [
    'id',
    'fullName',
    'email',
    'phone',
    'company',
    'city',
    'country',
];

/** One person, every field consistent with the rest (email from the name, site from the company). */
function person(r: () => number, n: number, now: number): Required<Record_> {
    const firstName = pick(r, FIRST);
    const lastName = pick(r, LAST);
    const [city, country, postcode] = pick(r, PLACES);
    const companyName = `${pick(r, COMPANY_A)} ${pick(r, COMPANY_B)}`;
    const suffix = pick(r, COMPANY_C);
    const age = int(r, 18, 79);
    const born = new Date(now - (age * 365.25 + int(r, 0, 364)) * 86_400_000);
    const handle = `${slug(firstName)}${pick(r, ['.', '_', ''])}${slug(lastName)}`;
    const hex = (k: number) => Array.from({ length: k }, () => int(r, 0, 15).toString(16)).join('');
    return {
        id: n,
        uuid: `${hex(8)}-${hex(4)}-4${hex(3)}-${pick(r, ['8', '9', 'a', 'b'])}${hex(3)}-${hex(12)}`,
        firstName,
        lastName,
        fullName: `${firstName} ${lastName}`,
        username: `${handle}${r() < 0.5 ? int(r, 1, 99) : ''}`,
        email: `${handle}@${pick(r, DOMAINS)}`,
        phone: `+1 555-01${pad(int(r, 0, 99), 2)}`,
        birthDate: born.toISOString().slice(0, 10),
        age,
        jobTitle: pick(r, JOBS),
        company: `${companyName}${suffix ? ` ${suffix}` : ''}`,
        website: `https://${slug(companyName)}.example`,
        street: `${int(r, 1, 240)} ${pick(r, STREETS)} ${pick(r, STREET_KIND)}`,
        city,
        postcode: postcode(r),
        country,
        ip: `${pick(r, ['192.0.2', '198.51.100', '203.0.113'])}.${int(r, 1, 254)}`,
        createdAt: new Date(now - int(r, 0, 365 * 86_400) * 1000).toISOString().slice(0, 19) + 'Z',
        active: r() < 0.8,
    };
}

/** `count` records with only `fields`, in that order. `now` fixes dates so a seed always repeats. */
export function generate(
    fields: FieldId[],
    count: number,
    seed: number,
    now = Date.UTC(2026, 0, 1),
) {
    const r = random(seed);
    return Array.from({ length: count }, (_, i) => {
        const p = person(r, i + 1, now);
        return Object.fromEntries(fields.map((f) => [f, p[f]])) as Record_;
    });
}

const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
const csvCell = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const sqlValue = (v: unknown) =>
    typeof v === 'number'
        ? String(v)
        : typeof v === 'boolean'
          ? v
              ? 'TRUE'
              : 'FALSE'
          : `'${String(v).replace(/'/g, "''")}'`;
const SQL_TYPE: Record<string, string> = {
    int: 'INTEGER',
    text: 'TEXT',
    date: 'DATE',
    datetime: 'TIMESTAMP',
    bool: 'BOOLEAN',
};

export const FORMATS = ['json', 'csv', 'sql', 'typescript'] as const;
export type Format = (typeof FORMATS)[number];
export const DATASETS = ['people', 'companies', 'orders', 'products'] as const;
export type Dataset = (typeof DATASETS)[number];
export const sampleExtension = (format: Format) => (format === 'typescript' ? 'ts' : format);

export function render(rows: Record_[], fields: FieldId[], format: Format, table = 'people') {
    if (format === 'json') return JSON.stringify(rows, null, 2);
    if (format === 'typescript') return toTypeScript(rows);
    if (format === 'csv')
        return [
            fields.join(','),
            ...rows.map((r) => fields.map((f) => csvCell(r[f])).join(',')),
        ].join('\n');
    const cols = fields.map(snake);
    const create = `CREATE TABLE ${table} (\n${fields
        .map(
            (f, i) =>
                `  ${cols[i]} ${SQL_TYPE[FIELDS.find((x) => x.id === f)!.type]}${f === 'id' ? ' PRIMARY KEY' : ''}`,
        )
        .join(',\n')}\n);`;
    const insert = rows.length
        ? `INSERT INTO ${table} (${cols.join(', ')}) VALUES\n${rows
              .map((r) => `  (${fields.map((f) => sqlValue(r[f])).join(', ')})`)
              .join(',\n')};`
        : '';
    return [create, insert].filter(Boolean).join('\n\n');
}

export function generateDataset(
    dataset: Dataset,
    fields: FieldId[],
    count: number,
    seed: number,
    format: Format,
) {
    if (dataset === 'people') {
        const records = fields.length ? generate(fields, count, seed) : [];
        return {
            columns: fields,
            records,
            output: records.length ? render(records, fields, format) : '',
        };
    }
    const r = random(seed);
    const people =
        dataset === 'products'
            ? []
            : generate(['id', 'fullName', 'email', 'company', 'website', 'country'], count, seed);
    const categories = ['Books', 'Office', 'Electronics', 'Home', 'Outdoors'];
    const products = ['Notebook', 'Desk lamp', 'Cable', 'Water bottle', 'Organizer', 'Backpack'];
    const records = Array.from(
        { length: count },
        (_, i): Record<string, string | number | boolean> => {
            const person = people[i];
            const category = pick(r, categories);
            const product = pick(r, products);
            const price = int(r, 450, 40_000) / 100;
            const quantity = int(r, 1, 12);
            switch (dataset) {
                case 'companies':
                    return {
                        id: i + 1,
                        name: person.company!,
                        website: person.website!,
                        country: person.country!,
                        employees: int(r, 5, 4500),
                    };
                case 'orders':
                    return {
                        id: i + 1,
                        customer: person.fullName!,
                        email: person.email!,
                        item: product,
                        quantity,
                        unitPrice: price,
                        total: Math.round(price * 100 * quantity) / 100,
                        status: pick(r, ['pending', 'paid', 'shipped', 'refunded']),
                        orderedOn: new Date(Date.UTC(2026, 0, 1) - int(r, 0, 365) * 86_400_000)
                            .toISOString()
                            .slice(0, 10),
                    };
                case 'products':
                    return {
                        id: i + 1,
                        name: product,
                        category,
                        price,
                        sku: 'SKU-' + pad(i + 1, 5),
                        inStock: r() >= 0.15,
                    };
            }
        },
    );
    const columns = Object.keys(records[0] ?? {});
    const output =
        format === 'json'
            ? JSON.stringify(records, null, 2)
            : format === 'typescript'
              ? toTypeScript(records)
              : format === 'sql'
                ? jsonToInsert(records, { ...INSERT_DEFAULTS, tableName: dataset })
                : writeCsv(
                      columns,
                      records.map((row) => columns.map((key) => String(row[key]))),
                  );
    return { records, columns, output };
}
