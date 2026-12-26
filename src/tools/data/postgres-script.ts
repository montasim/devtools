import type { SavedScript } from '@/tools/data/database';

type Texts = (query: string) => Promise<string[][]>;
type Unit = { id: string; phase: number; name: string; sql: string };

const FIRST_OWN_ID = 16_384;
const ROWS_IN_INSERT = 200;
const PHASES = {
    schema: 0,
    type: 1,
    sequence: 2,
    code: 3,
    table: 4,
    data: 5,
    check: 6,
    index: 7,
    link: 8,
    view: 9,
    last: 10,
};

const OWN = "n.nspname NOT IN ('pg_catalog', 'information_schema') AND n.nspname !~ '^pg_'";
const spaced = (table: string, column: string) =>
    `JOIN pg_namespace n ON n.oid = ${table}.${column} AND ${OWN}`;

const UNITS: Record<Exclude<keyof typeof PHASES, 'table' | 'data'>, string[]> = {
    schema: [
        `SELECT n.oid, 'schema ' || n.nspname, 'CREATE SCHEMA IF NOT EXISTS ' || quote_ident(n.nspname) || ';' FROM pg_namespace n WHERE ${OWN} AND n.nspname <> 'public' ORDER BY n.oid`,
    ],
    type: [
        `SELECT t.oid, 'type ' || t.typname, 'CREATE TYPE ' || t.oid::regtype || ' AS ENUM (' || coalesce((SELECT string_agg(quote_literal(e.enumlabel), ', ' ORDER BY e.enumsortorder) FROM pg_enum e WHERE e.enumtypid = t.oid), '') || ');' FROM pg_type t ${spaced('t', 'typnamespace')} WHERE t.typtype = 'e' ORDER BY t.oid`,
        `SELECT t.oid, 'domain ' || t.typname, 'CREATE DOMAIN ' || t.oid::regtype || ' AS ' || format_type(t.typbasetype, t.typtypmod) || coalesce(' DEFAULT ' || t.typdefault, '') || CASE WHEN t.typnotnull THEN ' NOT NULL' ELSE '' END || coalesce((SELECT string_agg(' CONSTRAINT ' || quote_ident(k.conname) || ' ' || pg_get_constraintdef(k.oid), '' ORDER BY k.oid) FROM pg_constraint k WHERE k.contypid = t.oid AND k.contype = 'c'), '') || ';' FROM pg_type t ${spaced('t', 'typnamespace')} WHERE t.typtype = 'd' ORDER BY t.oid`,
        `SELECT c.oid, 'type ' || c.relname, 'CREATE TYPE ' || c.reltype::regtype || ' AS (' || coalesce((SELECT string_agg(quote_ident(a.attname) || ' ' || format_type(a.atttypid, a.atttypmod), ', ' ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped), '') || ');' FROM pg_class c ${spaced('c', 'relnamespace')} WHERE c.relkind = 'c' ORDER BY c.oid`,
        `SELECT t.oid, 'type ' || t.typname, 'CREATE TYPE ' || t.oid::regtype || ' AS RANGE (SUBTYPE = ' || format_type(r.rngsubtype, NULL) || ', MULTIRANGE_TYPE_NAME = ' || r.rngmultitypid::regtype || CASE WHEN r.rngsubdiff <> 0 THEN ', SUBTYPE_DIFF = ' || r.rngsubdiff::regproc ELSE '' END || ');' FROM pg_range r JOIN pg_type t ON t.oid = r.rngtypid ${spaced('t', 'typnamespace')} ORDER BY t.oid`,
    ],
    sequence: [
        `SELECT c.oid, 'sequence ' || c.relname, 'CREATE SEQUENCE ' || c.oid::regclass || ' AS ' || format_type(s.seqtypid, NULL) || ' INCREMENT BY ' || s.seqincrement || ' MINVALUE ' || s.seqmin || ' MAXVALUE ' || s.seqmax || ' START WITH ' || s.seqstart || CASE WHEN s.seqcycle THEN ' CYCLE' ELSE '' END || ';' FROM pg_sequence s JOIN pg_class c ON c.oid = s.seqrelid ${spaced('c', 'relnamespace')} WHERE NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'i') ORDER BY c.oid`,
    ],
    code: [
        `SELECT p.oid, 'function ' || p.proname, pg_get_functiondef(p.oid) || ';' FROM pg_proc p ${spaced('p', 'pronamespace')} WHERE p.prokind IN ('f', 'p', 'w') AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_proc'::regclass AND d.objid = p.oid AND d.deptype = 'i') ORDER BY p.oid`,
        `SELECT p.oid, 'aggregate ' || p.proname, 'CREATE AGGREGATE ' || p.pronamespace::regnamespace || '.' || quote_ident(p.proname) || '(' || CASE WHEN p.pronargs = 0 THEN '*' ELSE pg_get_function_arguments(p.oid) END || ') (SFUNC = ' || g.aggtransfn::regproc || ', STYPE = ' || format_type(g.aggtranstype, NULL) || CASE WHEN g.aggfinalfn <> 0 THEN ', FINALFUNC = ' || g.aggfinalfn::regproc ELSE '' END || CASE WHEN g.aggfinalextra THEN ', FINALFUNC_EXTRA' ELSE '' END || CASE WHEN g.aggcombinefn <> 0 THEN ', COMBINEFUNC = ' || g.aggcombinefn::regproc ELSE '' END || coalesce(', INITCOND = ' || quote_literal(g.agginitval), '') || ');' FROM pg_aggregate g JOIN pg_proc p ON p.oid = g.aggfnoid ${spaced('p', 'pronamespace')} WHERE g.aggkind = 'n' ORDER BY p.oid`,
    ],
    check: [
        `SELECT k.oid, 'constraint ' || k.conname, 'ALTER TABLE ' || k.conrelid::regclass || ' ADD CONSTRAINT ' || quote_ident(k.conname) || ' ' || pg_get_constraintdef(k.oid) || ';' FROM pg_constraint k ${spaced('k', 'connamespace')} WHERE k.conrelid <> 0 AND k.contype IN ('p', 'u', 'c', 'x') AND k.conislocal ORDER BY k.oid`,
    ],
    index: [
        `SELECT i.indexrelid, 'index ' || c.relname, pg_get_indexdef(i.indexrelid) || ';' FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid ${spaced('c', 'relnamespace')} WHERE NOT EXISTS (SELECT 1 FROM pg_constraint k WHERE k.conindid = i.indexrelid AND k.contype IN ('p', 'u', 'x')) ORDER BY i.indexrelid`,
    ],
    link: [
        `SELECT k.oid, 'constraint ' || k.conname, 'ALTER TABLE ' || k.conrelid::regclass || ' ADD CONSTRAINT ' || quote_ident(k.conname) || ' ' || pg_get_constraintdef(k.oid) || ';' FROM pg_constraint k ${spaced('k', 'connamespace')} WHERE k.contype = 'f' AND k.conparentid = 0 ORDER BY k.oid`,
    ],
    view: [
        `SELECT c.oid, 'view ' || c.relname, 'CREATE ' || CASE c.relkind WHEN 'm' THEN 'MATERIALIZED ' ELSE '' END || 'VIEW ' || c.oid::regclass || ' AS' || chr(10) || CASE c.relkind WHEN 'm' THEN rtrim(pg_get_viewdef(c.oid), ';') || chr(10) || ' WITH NO DATA;' ELSE pg_get_viewdef(c.oid) END FROM pg_class c ${spaced('c', 'relnamespace')} WHERE c.relkind IN ('v', 'm') ORDER BY c.oid`,
    ],
    last: [
        `SELECT g.oid, 'trigger ' || g.tgname, pg_get_triggerdef(g.oid) || ';' FROM pg_trigger g JOIN pg_class c ON c.oid = g.tgrelid ${spaced('c', 'relnamespace')} WHERE NOT g.tgisinternal ORDER BY g.oid`,
        `SELECT r.oid, 'rule ' || r.rulename, pg_get_ruledef(r.oid) FROM pg_rewrite r JOIN pg_class c ON c.oid = r.ev_class ${spaced('c', 'relnamespace')} WHERE r.rulename <> '_RETURN' ORDER BY r.oid`,
    ],
};

const TABLES = `SELECT c.oid, c.relname, c.oid::regclass, c.relkind = 'p' OR c.relispartition OR EXISTS (SELECT 1 FROM pg_inherits h WHERE h.inhrelid = c.oid) FROM pg_class c ${spaced('c', 'relnamespace')} WHERE c.relkind IN ('r', 'p', 'f') ORDER BY c.oid`;

const COLUMNS = `SELECT a.attrelid, quote_ident(a.attname), format_type(a.atttypid, a.atttypmod) || CASE WHEN a.attcollation <> t.typcollation AND a.attcollation <> 0 THEN ' COLLATE ' || a.attcollation::regcollation ELSE '' END, a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin, d.adrelid), (SELECT ' (SEQUENCE NAME ' || s.seqrelid::regclass || ' INCREMENT BY ' || s.seqincrement || ' MINVALUE ' || s.seqmin || ' MAXVALUE ' || s.seqmax || ' START WITH ' || s.seqstart || CASE WHEN s.seqcycle THEN ' CYCLE' ELSE '' END || ')' FROM pg_sequence s JOIN pg_depend o ON o.classid = 'pg_class'::regclass AND o.objid = s.seqrelid AND o.deptype = 'i' WHERE o.refobjid = a.attrelid AND o.refobjsubid = a.attnum) FROM pg_attribute a JOIN pg_type t ON t.oid = a.atttypid JOIN pg_class c ON c.oid = a.attrelid ${spaced('c', 'relnamespace')} LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum WHERE c.relkind = 'r' AND a.attnum > 0 AND NOT a.attisdropped ORDER BY a.attrelid, a.attnum`;

const OWNERS = `SELECT oid, ev_class FROM pg_rewrite WHERE rulename = '_RETURN'
UNION ALL SELECT oid, adrelid FROM pg_attrdef
UNION ALL SELECT oid, contypid FROM pg_constraint WHERE contypid <> 0
UNION ALL SELECT oid, typrelid FROM pg_type WHERE typrelid <> 0
UNION ALL SELECT oid, typelem FROM pg_type WHERE typcategory = 'A' AND typelem <> 0
UNION ALL SELECT rngmultitypid, rngtypid FROM pg_range
UNION ALL SELECT conindid, oid FROM pg_constraint WHERE contype IN ('p', 'u', 'x')
UNION ALL SELECT objid, refobjid FROM pg_depend WHERE deptype = 'i' AND classid IN ('pg_proc'::regclass, 'pg_class'::regclass)`;

const LINKS = `SELECT d.objid, d.refobjid FROM pg_depend d WHERE d.objid >= ${FIRST_OWN_ID} AND d.refobjid >= ${FIRST_OWN_ID} AND NOT EXISTS (SELECT 1 FROM pg_class c WHERE d.classid = 'pg_class'::regclass AND c.oid = d.objid AND c.relkind = 'S')`;

const NEVER_SAVED = `SELECT 'operator ' || oprname FROM pg_operator WHERE oid >= ${FIRST_OWN_ID}
UNION ALL SELECT 'cast to ' || format_type(casttarget, NULL) FROM pg_cast x WHERE oid >= ${FIRST_OWN_ID} AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.classid = 'pg_cast'::regclass AND d.objid = x.oid AND d.deptype = 'i')
UNION ALL SELECT 'policy ' || polname FROM pg_policy
UNION ALL SELECT 'statistics ' || stxname FROM pg_statistic_ext
UNION ALL SELECT 'collation ' || collname FROM pg_collation WHERE oid >= ${FIRST_OWN_ID}
UNION ALL SELECT 'extension ' || extname FROM pg_extension WHERE oid >= ${FIRST_OWN_ID}
UNION ALL SELECT 'aggregate ' || p.proname FROM pg_aggregate g JOIN pg_proc p ON p.oid = g.aggfnoid WHERE p.oid >= ${FIRST_OWN_ID} AND g.aggkind <> 'n'`;

const SEQUENCES = `SELECT c.oid, coalesce((SELECT d.refobjid FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'i' LIMIT 1), c.oid), c.oid::regclass, (SELECT d.refobjid::regclass || '.' || quote_ident(a.attname) FROM pg_depend d JOIN pg_attribute a ON a.attrelid = d.refobjid AND a.attnum = d.refobjsubid WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'a' LIMIT 1), (SELECT d.refobjid FROM pg_depend d WHERE d.classid = 'pg_class'::regclass AND d.objid = c.oid AND d.deptype = 'a' LIMIT 1) FROM pg_class c ${spaced('c', 'relnamespace')} WHERE c.relkind = 'S' ORDER BY c.oid`;

const COMMENTS = `SELECT c.oid, 'COMMENT ON ' || CASE WHEN d.objsubid > 0 THEN 'COLUMN ' WHEN c.relkind = 'v' THEN 'VIEW ' WHEN c.relkind = 'm' THEN 'MATERIALIZED VIEW ' ELSE 'TABLE ' END || c.oid::regclass || coalesce('.' || quote_ident(a.attname), '') || ' IS ' || quote_literal(d.description) || ';' FROM pg_description d JOIN pg_class c ON c.oid = d.objoid AND d.classoid = 'pg_class'::regclass ${spaced('c', 'relnamespace')} LEFT JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = d.objsubid AND d.objsubid > 0 WHERE c.relkind IN ('r', 'v', 'm') ORDER BY c.oid, d.objsubid`;

const REFRESHED = `SELECT c.oid, 'REFRESH MATERIALIZED VIEW ' || c.oid::regclass || ';' FROM pg_class c ${spaced('c', 'relnamespace')} WHERE c.relkind = 'm' AND c.relispopulated`;

const literal = (value: string) => `'${value.replace(/'/g, "''")}'`;

function inOrder(units: Unit[], needs: Map<string, Set<string>>) {
    const left = new Map(units.map((unit) => [unit.id, unit]));
    const placed: Unit[] = [];
    const sorted = [...units].sort((a, b) => a.phase - b.phase);
    while (left.size) {
        const waiting = sorted.filter(({ id }) => left.has(id));
        const next =
            waiting.find(({ id }) => ![...(needs.get(id) ?? [])].some((need) => left.has(need))) ??
            waiting[0];
        if (!next) break;
        left.delete(next.id);
        placed.push(next);
    }
    return placed;
}

async function insertsOf(
    place: string,
    names: string[],
    ask: (query: string) => Promise<{ rows: (string | null)[][] }[]>,
) {
    const rows = (await ask(`SELECT ${names.join(', ')} FROM ONLY ${place}`))[0]?.rows ?? [];
    const lines: string[] = [];
    for (let at = 0; at < rows.length; at += ROWS_IN_INSERT) {
        const some = rows
            .slice(at, at + ROWS_IN_INSERT)
            .map(
                (row) =>
                    `(${row.map((cell) => (cell === null ? 'NULL' : literal(cell))).join(', ')})`,
            );
        lines.push(
            `INSERT INTO ${place} (${names.join(', ')}) OVERRIDING SYSTEM VALUE VALUES\n${some.join(',\n')};`,
        );
    }
    return lines.join('\n');
}

export async function postgresScript(
    ask: (query: string) => Promise<{ rows: (string | null)[][] }[]>,
    texts: Texts,
): Promise<SavedScript> {
    const units: Unit[] = [];
    for (const [phase, queries] of Object.entries(UNITS) as [keyof typeof UNITS, string[]][])
        for (const query of queries)
            for (const [id = '', name = '', sql = ''] of await texts(query))
                units.push({ id, phase: PHASES[phase], name, sql });

    const missing = (await texts(NEVER_SAVED)).map(([name = '']) => name);
    const skipped = new Set<string>();
    const needs = new Map<string, Set<string>>();
    const columns = await texts(COLUMNS);
    const tables: string[] = [];
    for (const [id = '', name = '', place = '', isSpecial] of await texts(TABLES)) {
        if (isSpecial === 't') {
            skipped.add(id);
            missing.push(`table ${name}`);
            continue;
        }
        tables.push(id);
        const own = columns.filter(([owner]) => owner === id);
        const made = own.map(([, column, type, needed, identity, generated, start, options]) =>
            [
                `    ${column} ${type}`,
                identity
                    ? `GENERATED ${identity === 'a' ? 'ALWAYS' : 'BY DEFAULT'} AS IDENTITY${options}`
                    : generated
                      ? `GENERATED ALWAYS AS (${start}) ${generated === 's' ? 'STORED' : 'VIRTUAL'}`
                      : start
                        ? `DEFAULT ${start}`
                        : '',
                needed === 't' ? 'NOT NULL' : '',
            ]
                .filter(Boolean)
                .join(' '),
        );
        const sql = `CREATE TABLE ${place} (\n${made.join(',\n')}\n);`;
        units.push({ id, phase: PHASES.table, name: `table ${name}`, sql });
        const names = own
            .filter(([, , , , , generated]) => !generated)
            .map(([, column = '']) => column);
        const rows = names.length ? await insertsOf(place, names, ask) : '';
        units.push({ id: `${id} rows`, phase: PHASES.data, name: `rows of ${name}`, sql: rows });
        needs.set(`${id} rows`, new Set([id]));
    }

    const owners = new Map(
        (await texts(OWNERS)).map(([id = '', owner = '']) => [id, owner] as const),
    );
    const unitIds = new Set(units.map(({ id }) => id));
    const unitOf = (id: string) => {
        let at = id;
        for (let hops = 0; hops < 5 && !unitIds.has(at) && !skipped.has(at); hops += 1)
            at = owners.get(at) ?? at;
        return at;
    };
    for (const [from = '', to = ''] of await texts(LINKS)) {
        const unit = unitOf(from);
        const need = unitOf(to);
        if (!unitIds.has(unit) || unit === need) continue;
        const known = needs.get(unit) ?? new Set();
        needs.set(unit, known.add(need));
    }
    for (const { id, phase } of units) {
        const known = needs.get(id);
        if (phase === PHASES.link)
            for (const need of [...(known ?? [])])
                if (tables.includes(need)) known?.add(`${need} rows`);
    }

    let isSettled = false;
    while (!isSettled) {
        isSettled = true;
        for (const { id, name } of units) {
            if (skipped.has(id)) continue;
            const isLost = [...(needs.get(id) ?? [])].some(
                (need) => skipped.has(need) || !unitIds.has(need),
            );
            if (!isLost) continue;
            skipped.add(id);
            if (!name.startsWith('rows of ')) missing.push(name);
            isSettled = false;
        }
    }

    const placed = inOrder(
        units.filter(({ id }) => !skipped.has(id)),
        needs,
    );
    const isKept = (id = '') => unitIds.has(id) && !skipped.has(id);
    const endings: string[] = [];
    for (const [, unit, place = '', owner, table] of await texts(SEQUENCES)) {
        if (!isKept(unit)) continue;
        if (owner && isKept(table)) endings.push(`ALTER SEQUENCE ${place} OWNED BY ${owner};`);
        const [state] = await texts(`SELECT last_value, is_called FROM ${place}`);
        endings.push(
            `SELECT setval(${literal(place)}, ${state?.[0]}, ${state?.[1] === 't' ? 'true' : 'false'});`,
        );
    }
    for (const [id, comment = ''] of await texts(COMMENTS)) if (isKept(id)) endings.push(comment);
    const refreshes = new Map(
        (await texts(REFRESHED)).map(([id = '', sql = '']) => [id, sql] as const),
    );
    for (const { id } of placed) {
        const refresh = refreshes.get(id);
        if (refresh) endings.push(refresh);
    }
    const text = [
        'SET check_function_bodies = false;',
        ...missing.map((name) => `-- Not saved: ${name.replace(/\s+/g, ' ')}`),
        'BEGIN;',
        ...placed.map(({ sql }) => sql).filter(Boolean),
        ...endings,
        'COMMIT;',
        '',
    ].join('\n');
    return { text, missing };
}
