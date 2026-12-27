import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';

export type PlanDatabase = 'PostgreSQL' | 'MySQL' | 'MariaDB' | 'SQLite';
export type PlanStep = {
    id: number;
    parent?: number;
    depth: number;
    name: string;
    target?: string;
    details: string[];
    cost?: number;
    rows?: number;
    actualRows?: number;
    loops?: number;
    time?: number;
    own?: number;
    share?: number;
    never?: boolean;
};
export type PlanHint = { level: 'Warning' | 'Tip'; step?: number; text: string };
export type PlanReport = {
    database: PlanDatabase;
    measured: boolean;
    total?: number;
    planning?: number;
    steps: PlanStep[];
    heaviest?: number;
    hints: PlanHint[];
    report: string;
};

type Node = {
    parent?: Node;
    depth: number;
    name: string;
    target?: string;
    table?: string;
    label?: string;
    details: string[];
    cost?: number;
    rows?: number;
    actual?: number;
    loops?: number;
    time?: number;
    own?: number;
    never?: boolean;
    full?: boolean;
    read?: number;
    kept?: number;
    filter?: string;
};
type Known = Partial<Node> & { name: string };
type Title = Pick<Node, 'name' | 'target' | 'table' | 'details' | 'full'>;
type Plan = {
    database: PlanDatabase;
    nodes: Node[];
    total?: number;
    planning?: number;
    jit?: number;
};
type Json = Record<string, unknown>;

const MARKS = { Warning: '⚠', Tip: '•' };
const MOST_LEVELS = 250;
const PAGE_BYTES = 8192;

const severalPlans = () =>
    new ToolError(
        'There is more than one plan here',
        'Paste one plan at a time, from its first step to its last line.',
    );
const lostIndentation = () =>
    new ToolError(
        'The plan has lost its indentation',
        'The spaces at the start of each line show which step belongs to which: copy the plan again with them, or use EXPLAIN with FORMAT JSON.',
    );

const nestedTooDeep = () =>
    new ToolError(
        'This plan is nested too deep',
        `Plans of up to ${MOST_LEVELS} levels can be shown: explain a smaller part of the query.`,
    );

const depthBelow = (parent?: Node) => {
    const depth = parent ? parent.depth + 1 : 0;
    if (depth >= MOST_LEVELS) throw nestedTooDeep();
    return depth;
};

const numberOf = (value: unknown) => {
    const number =
        typeof value === 'number' || (typeof value === 'string' && value) ? Number(value) : NaN;
    return Number.isFinite(number) ? number : undefined;
};
const textOf = (value: unknown): string => {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value.map(textOf).join(', ');
    return isObject(value)
        ? Object.entries(value)
              .map(([key, one]) => `${key}: ${textOf(one)}`)
              .join('; ')
        : String(value);
};
const isObject = (value: unknown): value is Json =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
const objectOf = (value: unknown): Json => (isObject(value) ? value : {});
const objectsOf = (value: unknown) => (Array.isArray(value) ? value.filter(isObject) : []);
const detailOf = (node: Node | undefined, key: string) =>
    node?.details.find((line) => line.startsWith(`${key}: `))?.slice(key.length + 2);
const firstName = (target: string) =>
    /^(?:"(?:[^"]|"")*"|`[^`]*`|[^\s."`]+)(?:\.(?:"(?:[^"]|"")*"|`[^`]*`|[^\s."`]+))*/.exec(
        target,
    )?.[0] ?? target;

const COST =
    /^\((?:cost=(?:[\d.e+-]{1,40}?\.\.)?([\d.e+-]{1,40}) ?)?(?:rows=([\d.e+-]{1,40}))?(?: width=\d+)?\)/;
const ACTUAL =
    /^\(actual (?:time=[\d.e+-]{1,40}?\.\.([\d.e+-]{1,40}) )?rows=([\d.e+-]{1,40}) loops=([\d.e+-]{1,40})\)/;
const NEVER = '(never executed)';

function splitNumbers(line: string) {
    const never = line.endsWith(NEVER);
    const actualAt = line.lastIndexOf('(actual ');
    const actual = actualAt < 0 ? null : ACTUAL.exec(line.slice(actualAt));
    let end = actual ? actualAt : line.length - (never ? NEVER.length : 0);
    const costAt = Math.max(line.lastIndexOf('(cost=', end), line.lastIndexOf('(rows=', end));
    const cost = costAt < 0 ? null : COST.exec(line.slice(costAt, end));
    if (cost) end = costAt;
    return {
        text: line.slice(0, end).trim(),
        cost: numberOf(cost?.[1]),
        rows: numberOf(cost?.[2]),
        time: numberOf(actual?.[1]),
        actual: numberOf(actual?.[2]),
        loops: never ? 0 : numberOf(actual?.[3]),
        never,
    };
}

function withoutQuotes(text: string) {
    if (!text.startsWith('"') || !text.endsWith('"')) return text;
    try {
        return textOf(JSON.parse(text));
    } catch {
        const lines = text.split('\n').filter((line) => line.trim());
        const isEachLine = lines.every((line) => /^\s*".*"\s*$/.test(line));
        return (
            isEachLine
                ? lines.map((line) => line.trim().slice(1, -1)).join('\n')
                : text.slice(1, -1)
        ).replaceAll('""', '"');
    }
}

function linesOf(source: string) {
    let text = withoutQuotes(source.replaceAll('\r\n', '\n').trim());
    if (/\\n {0,99}(?:->|["}\]])/.test(text) && !/\n {1,99}(?:->|["}\]])/.test(text))
        text = text.replaceAll('\\n', '\n');
    const isTree = /^[ |]*[|`]--\S/m.test(text);
    return text
        .split('\n')
        .filter((line) => !/^\s*[+|├┌└]?[-+─┼┬┴]{3,}[+|┤┐┘]?\s*$/.test(line))
        .map((typed) => {
            let line = typed.trimEnd();
            if (line.startsWith('"') && line.endsWith('"') && line.length > 1)
                line = line.slice(1, -1).replaceAll('""', '"');
            if (!isTree && /^[|│]/.test(line)) line = line.slice(1);
            if (/(?:\s[|│]|\+)$/.test(line) || line === '|') line = line.slice(0, -1).trimEnd();
            return line.replace(/^EXPLAIN: /, '');
        });
}

const PG_ROOT =
    /^(?:(?:Parallel|Partial|Finalize|Async) )*(?:Seq Scan|Sample Scan|Index (?:Only )?Scan|Bitmap (?:Heap|Index) Scan|Tid (?:Range )?Scan|(?:Subquery|Function|Table Function|Values|CTE|WorkTable|Named Tuplestore|Custom) Scan|Foreign (?:Scan|Insert|Update|Delete) on|Nested Loop|(?:Hash|Merge) (?:\w+ )*Join|Merge Append|Sort$|Incremental Sort|Group$|Aggregate$|(?:Group|Hash|Mixed)Aggregate|WindowAgg|Unique$|(?:Hash)?SetOp|LockRows|Limit$|Gather|Append$|Recursive Union|Materialize$|Memoize|ProjectSet|Result$|(?:Insert|Update|Delete|Merge) on )/;
const PG_FOOTER =
    /^(?:Planning|Execution|Total runtime|Settings|JIT|Trigger |Query Identifier|Serialization|\(\d+ rows?\))/;
const PG_HEADING = /^(?:InitPlan|SubPlan|CTE) [^:]+$/;
const NO_TABLE = /(?:CTE|WorkTable|Function|Values|Subquery|Tuplestore) Scan$|^Result$/;

function pgTitle(text: string): Title {
    const using = text.indexOf(' using ');
    const index = using < 0 ? '' : firstName(text.slice(using + 7));
    const on = text.indexOf(' on ', using < 0 ? 0 : using + 7 + index.length);
    const cuts = [using, on].filter((at) => at >= 0);
    const name = cuts.length ? text.slice(0, Math.min(...cuts)) : text;
    const target = on < 0 ? undefined : text.slice(on + 4);
    const hasTable = target && !NO_TABLE.test(name) && name !== 'Bitmap Index Scan';
    return {
        name,
        target,
        table: hasTable ? firstName(target) : undefined,
        details: index ? [`Index: ${index}`] : [],
        full: name.endsWith('Seq Scan'),
    };
}

function readPostgresText(lines: string[], start: number): Plan {
    const plan: Plan = { database: 'PostgreSQL', nodes: [] };
    const open: { indent: number; node: Node }[] = [];
    let label: string | undefined;
    let isFooter = false;
    let rootAt = 0;
    for (const line of lines.slice(start)) {
        const text = line.trim();
        if (!text) continue;
        const indent = line.length - line.trimStart().length;
        if (!isFooter && (text.startsWith('->') || !plan.nodes.length)) {
            while (open.length > 1 && (open.at(-1)?.indent ?? 0) >= indent) open.pop();
            const parent = open.at(-1)?.node;
            if (parent && indent <= rootAt) throw lostIndentation();
            if (!parent) rootAt = indent;
            const { text: title, ...numbers } = splitNumbers(text.replace(/^->\s*/, ''));
            const node = {
                parent,
                depth: depthBelow(parent),
                ...pgTitle(title),
                ...numbers,
                label,
            };
            if (label) node.details.unshift(label);
            label = undefined;
            plan.nodes.push(node);
            open.push({ indent, node });
            continue;
        }
        if (indent <= rootAt + 1 && PG_FOOTER.test(text)) isFooter = true;
        else if (indent <= rootAt + 1 && text.includes('(cost=')) throw severalPlans();
        const node = plan.nodes.at(-1);
        if (isFooter) {
            const time = /^(Planning|Execution|Total runtime)(?: time)?: ([\d.]+) ms$/i.exec(text);
            if (time?.[1] === 'Planning') plan.planning = Number(time[2]);
            else if (time) plan.total = Number(time[2]);
            const jit = /^Timing: .*Total ([\d.]+) ms$/.exec(text);
            if (jit) plan.jit = Number(jit[1]);
        } else if (PG_HEADING.test(text)) {
            label = text;
            while (open.length > 1 && (open.at(-1)?.indent ?? 0) >= indent) open.pop();
        } else if (node && (text.includes(':') || !node.details.length)) node.details.push(text);
        else if (node) node.details.push(`${node.details.pop() ?? ''} ${text}`);
    }
    return plan;
}

const PG_SKIPPED =
    /^(?:Node Type|Parallel Aware|Async Capable|Parent Relationship|Subplan Name|Startup Cost|Total Cost|Plan Rows|Plan Width|Actual .*|Plans|Relation Name|Schema|Alias|Index Name|Scan Direction|Join Type|Strategy|Partial Mode|Operation|CTE Name|Function Name|Table Function Name|Tuplestore Name|Command|Custom Plan Provider|Disabled|Inner Unique|Single Copy|Workers|Sort Space .*|Sort Method|(?:Original )?Hash (?:Buckets|Batches)|HashAgg Batches|Peak Memory Usage|Disk Usage|Planned Partitions|(?:Exact|Lossy) Heap Blocks|(?:Shared|Local|Temp) (?:Hit|Read|Dirtied|Written) Blocks|WAL .*)$/;
const AGGREGATES: Record<string, string> = {
    Sorted: 'GroupAggregate',
    Hashed: 'HashAggregate',
    Mixed: 'MixedAggregate',
};

const numbersIn = (json: Json, entries: [string, string, string?][], gap = '  ') =>
    entries
        .filter(([, key]) => numberOf(json[key]))
        .map(([label, key, unit = '']) => `${label}${textOf(json[key])}${unit}`)
        .join(gap);
const sortLine = (json: Json) =>
    `Sort Method: ${textOf(json['Sort Method'])}  ${textOf(json['Sort Space Type'] ?? 'Memory')}: ${textOf(json['Sort Space Used'] ?? 0)}kB`;

function pgJsonDetails(json: Json) {
    const lines = Object.entries(json).flatMap(([key, value]) =>
        PG_SKIPPED.test(key) || (key.startsWith('Rows Removed') && !value)
            ? []
            : [`${key}: ${textOf(value)}`],
    );
    if (json['Sort Method']) lines.push(sortLine(json));
    lines.push(
        numbersIn(json, [
            ['Buckets: ', 'Hash Buckets'],
            ['Planned Partitions: ', 'Planned Partitions'],
            ['Batches: ', 'Hash Batches'],
            ['Batches: ', 'HashAgg Batches'],
            ['Memory Usage: ', 'Peak Memory Usage', 'kB'],
            ['Disk Usage: ', 'Disk Usage', 'kB'],
        ]),
    );
    const heap: [string, string][] = [
        ['exact=', 'Exact Heap Blocks'],
        ['lossy=', 'Lossy Heap Blocks'],
    ];
    const pages = numbersIn(json, heap, ' ');
    if (pages) lines.push(`Heap Blocks: ${pages}`);
    const buffers = ['Shared', 'Local', 'Temp'].flatMap((kind) => {
        const ways = ['Hit', 'Read', 'Dirtied', 'Written'].map((way): [string, string] => [
            `${way.toLowerCase()}=`,
            `${kind} ${way} Blocks`,
        ]);
        const used = numbersIn(json, ways, ' ');
        return used ? [`${kind.toLowerCase()} ${used}`] : [];
    });
    if (buffers.length) lines.push(`Buffers: ${buffers.join(', ')}`);
    for (const worker of objectsOf(json.Workers))
        if (worker['Sort Method'])
            lines.push(`Worker ${textOf(worker['Worker Number'])}:  ${sortLine(worker)}`);
    return lines.filter(Boolean);
}

const quoted = (name: unknown) => {
    const text = textOf(name);
    return /^[a-z_][a-z0-9_$]*$/.test(text) ? text : `"${text.replaceAll('"', '""')}"`;
};

function pgJsonTitle(json: Json) {
    let name = textOf(json['Node Type'] ?? 'Step');
    const strategy = textOf(json.Strategy ?? '');
    if (name === 'Aggregate') name = AGGREGATES[strategy] ?? name;
    if (name === 'SetOp')
        name = `${strategy === 'Hashed' ? 'Hash' : ''}SetOp ${textOf(json.Command ?? '')}`.trim();
    if (name === 'ModifyTable') name = textOf(json.Operation ?? name);
    if (name === 'Custom Scan') name += ` (${textOf(json['Custom Plan Provider'] ?? '')})`;
    if (name === 'Foreign Scan' && json.Operation && json.Operation !== 'Select')
        name = `Foreign ${textOf(json.Operation)}`;
    const join = textOf(json['Join Type'] ?? 'Inner');
    if (join !== 'Inner')
        name =
            name === 'Nested Loop' ? `${name} ${join} Join` : name.replace('Join', `${join} Join`);
    const mode = textOf(json['Partial Mode'] ?? 'Simple');
    if (mode !== 'Simple') name = `${mode} ${name}`;
    if (json['Parallel Aware'] === true) name = `Parallel ${name}`;
    if (json['Scan Direction'] === 'Backward') name += ' Backward';

    const index = json['Index Name'];
    if (name === 'Bitmap Index Scan') return `${name} on ${quoted(index ?? '')}`;
    const thing =
        json['Relation Name'] ??
        json['CTE Name'] ??
        json['Function Name'] ??
        json['Table Function Name'] ??
        json['Tuplestore Name'];
    const schema = json.Schema ? `${quoted(json.Schema)}.` : '';
    const target = [
        ...(thing === undefined ? [] : [`${schema}${quoted(thing)}`]),
        ...(json.Alias === undefined || json.Alias === thing ? [] : [quoted(json.Alias)]),
    ].join(' ');
    return `${name}${index === undefined ? '' : ` using ${quoted(index)}`}${target ? ` on ${target}` : ''}`;
}

function readPostgresJson(top: Json): Plan {
    const plan: Plan = {
        database: 'PostgreSQL',
        nodes: [],
        total: numberOf(top['Execution Time'] ?? top['Total Runtime']),
        planning: numberOf(top['Planning Time']),
        jit: numberOf(objectOf(objectOf(top.JIT).Timing).Total),
    };
    const walk = (json: Json, parent?: Node) => {
        const label = json['Subplan Name'] ? textOf(json['Subplan Name']) : undefined;
        const never = json['Actual Loops'] === 0;
        const title = pgTitle(pgJsonTitle(json));
        const node = {
            parent,
            depth: depthBelow(parent),
            ...title,
            details: [...(label ? [label] : []), ...title.details, ...pgJsonDetails(json)],
            cost: numberOf(json['Total Cost']),
            rows: numberOf(json['Plan Rows']),
            time: never ? undefined : numberOf(json['Actual Total Time']),
            actual: never ? undefined : numberOf(json['Actual Rows']),
            loops: numberOf(json['Actual Loops']),
            label,
            never,
        };
        plan.nodes.push(node);
        for (const child of objectsOf(json.Plans)) walk(child, node);
    };
    walk(objectOf(top.Plan));
    return plan;
}

const MYSQL_FULL = /^(?:Table scan|Index scan|Covering index scan)$/;

function mysqlTitle(text: string): Title {
    const colon = text.indexOf(': ');
    const on = text.indexOf(' on ');
    if (on >= 0 && (colon < 0 || on < colon)) {
        const name = text.slice(0, on);
        const rest = text.slice(on + 4);
        const target = rest.startsWith('<')
            ? rest.slice(0, rest.indexOf('>') + 1) || rest
            : (/^.+?(?= using | \()/.exec(rest)?.[0] ?? rest);
        const more = rest.slice(target.length).trim();
        const isTable = !target.startsWith('<');
        return {
            name,
            target,
            table: isTable ? target : undefined,
            details: more ? [more] : [],
            full: isTable && MYSQL_FULL.test(name),
        };
    }
    const bracket = text.indexOf(' (');
    const [cut, skip] = colon >= 0 && (bracket < 0 || colon < bracket) ? [colon, 2] : [bracket, 1];
    return cut < 0
        ? { name: text, details: [] }
        : { name: text.slice(0, cut), details: [text.slice(cut + skip)] };
}

function readMysqlTree(lines: string[], start: number): Plan {
    const plan: Plan = { database: 'MySQL', nodes: [] };
    const joined: string[][] = [];
    for (const line of lines.slice(start)) {
        if (/^\s*->/.test(line)) joined.push([line]);
        else if (/^\d+ rows? in set/.test(line)) break;
        else if (line.trim()) joined.at(-1)?.push(line.trim());
    }
    const open: { indent: number; node: Node }[] = [];
    let label: string | undefined;
    for (const parts of joined) {
        const line = parts.join(' ');
        const indent = line.length - line.trimStart().length;
        while (open.length && (open.at(-1)?.indent ?? 0) >= indent) open.pop();
        const parent = open.at(-1)?.node;
        if (!parent && plan.nodes.length) throw lostIndentation();
        const { text, ...numbers } = splitNumbers(line.trim().replace(/^->\s*/, ''));
        if (parent && /^Select #\d+/.test(text)) {
            label = text;
            open.push({ indent, node: parent });
            continue;
        }
        const node = {
            parent,
            depth: depthBelow(parent),
            ...mysqlTitle(text),
            ...numbers,
            label,
        };
        if (label) node.details.unshift(label);
        label = undefined;
        plan.nodes.push(node);
        open.push({ indent, node });
    }
    return plan;
}

function readMysqlIterators(top: Json): Plan {
    const plan: Plan = { database: 'MySQL', nodes: [] };
    const walk = (json: Json, parent?: Node) => {
        const title = mysqlTitle(textOf(json.operation ?? json.access_type ?? 'Step'));
        const never = json.actual_loops === null || json.actual_loops === 0;
        const label = json.heading === undefined ? undefined : textOf(json.heading);
        const node = {
            parent,
            depth: depthBelow(parent),
            ...title,
            details: [...(label ? [label] : []), ...title.details],
            cost: numberOf(json.estimated_total_cost),
            rows: numberOf(json.estimated_rows),
            time: numberOf(json.actual_last_row_ms),
            actual: numberOf(json.actual_rows),
            loops: never ? 0 : numberOf(json.actual_loops),
            label,
            never,
        };
        plan.nodes.push(node);
        for (const child of objectsOf(json.inputs)) walk(child, node);
        for (const child of objectsOf(json.inputs_from_select_list)) walk(child, node);
    };
    walk(isObject(top.query_plan) ? top.query_plan : top);
    return plan;
}

const ACCESS: Record<string, string> = {
    ALL: 'Table scan',
    index: 'Index scan',
    range: 'Index range scan',
    ref: 'Index lookup',
    ref_or_null: 'Index lookup',
    eq_ref: 'Single-row index lookup',
    const: 'Constant row',
    system: 'Constant row',
    index_merge: 'Index merge',
    fulltext: 'Full-text lookup',
    unique_subquery: 'Single-row index lookup',
    index_subquery: 'Index lookup',
};
const OPERATIONS: Record<string, string> = {
    ordering_operation: 'Sort',
    grouping_operation: 'Group',
    duplicates_removal: 'Remove duplicates',
    duplicate_removal: 'Remove duplicates',
    buffer_result: 'Buffer the result',
    windowing: 'Window functions',
    window_functions_computation: 'Window functions',
    union_result: 'Union',
    insert_from: 'Insert from',
    filesort: 'Sort',
    temporary_table: 'Temporary table',
    read_sorted_file: 'Read the sorted rows',
    'block-nl-join': 'Block nested loop join',
    'range-checked-for-each-record': 'Range check for each row',
    materialized: 'Materialize',
    materialized_from_subquery: 'Materialize',
    expression_cache: 'Subquery cache',
};
const LISTS = /subqueries$|^query_specifications$/;
const QUIET =
    /^(?:cost_info|used_columns|select_id|r_.*time_ms|r_engine_stats|table_name|access_type)$/;

function mysqlTable(json: Json, outerRows: number): Known {
    const access = textOf(json.access_type ?? '');
    const table = json.table_name === undefined ? undefined : textOf(json.table_name);
    const info = objectOf(json.cost_info);
    const reading = numberOf(info.read_cost);
    const cost =
        reading === undefined ? numberOf(json.cost) : reading + (numberOf(info.eval_cost) ?? 0);
    const loops = numberOf(json.r_loops);
    const perScan = numberOf(json.rows_examined_per_scan ?? json.rows);
    const runs = loops ?? (json.using_join_buffer ? 1 : outerRows);
    const expected =
        perScan === undefined
            ? undefined
            : ((perScan * (numberOf(json.filtered) ?? 100)) / 100) *
              (loops === undefined ? outerRows : 1);
    const seen = numberOf(json.r_rows);
    const actual =
        seen === undefined ? undefined : (seen * (numberOf(json.r_filtered) ?? 100)) / 100;
    const reads = numberOf(json.r_table_time_ms);
    const spent =
        reads === undefined
            ? numberOf(json.r_total_time_ms)
            : reads + (numberOf(json.r_other_time_ms) ?? 0);
    const scanned = seen ?? perScan;
    const rows = numberOf(json.rows_produced_per_join) ?? expected;
    return {
        name: json.insert === true ? 'Insert' : (ACCESS[access] ?? (access || 'Table')),
        target: table,
        table: table?.startsWith('<') ? undefined : table,
        cost,
        own: loops === undefined ? cost : spent,
        rows,
        actual,
        loops,
        time: loops && spent !== undefined ? spent / loops : undefined,
        full: access === 'ALL' || access === 'index',
        read: scanned === undefined ? undefined : scanned * runs,
        kept: actual === undefined ? rows : actual * runs,
        filter: json.attached_condition ? textOf(json.attached_condition) : undefined,
        never: loops === 0,
    };
}

function readMysqlBlocks(top: Json, database: 'MySQL' | 'MariaDB'): Plan {
    const block = objectOf(top.query_block);
    const nodes: Node[] = [];
    const add = (json: Json, parent: Node | undefined, known: Known) => {
        const node: Node = {
            parent,
            depth: depthBelow(parent),
            ...known,
            details: Object.entries(json).flatMap(([key, value]) =>
                QUIET.test(key) || isObject(value) || objectsOf(value).length
                    ? []
                    : [`${key.replaceAll('_', ' ')}: ${textOf(value)}`],
            ),
        };
        nodes.push(node);
        inside(json, node, 1);
        return node;
    };
    const operation = (json: Json, name: string): Known => {
        const costs = objectOf(json.cost_info);
        const loops = numberOf(json.r_loops);
        const spent = numberOf(json.r_total_time_ms);
        return {
            name,
            own: loops === undefined ? numberOf(costs.sort_cost) : undefined,
            cost: numberOf(costs.query_cost ?? json.cost ?? costs.sort_cost),
            loops,
            actual: numberOf(json.r_output_rows),
            time: loops && spent !== undefined ? spent / loops : undefined,
            never: loops === 0,
        };
    };
    const select = (json: Json) => operation(json, `Select #${textOf(json.select_id ?? 1)}`);
    const inside = (json: Json, parent: Node, outerRows: number) => {
        for (const [key, value] of Object.entries(json)) {
            const name = OPERATIONS[key];
            if (key === 'nested_loop') {
                const parts = objectsOf(value);
                const loop = parts.length > 1 ? add({}, parent, { name: 'Nested loop' }) : parent;
                let rows = 1;
                for (const part of parts) {
                    const at = nodes.length;
                    inside(part, loop, rows);
                    rows = nodes[at]?.rows ?? rows;
                }
            } else if (LISTS.test(key))
                for (const part of objectsOf(value)) {
                    const at = nodes.length;
                    inside(part, parent, 1);
                    if (part.dependent === true) nodes[at]?.details.unshift('dependent');
                }
            else if (!isObject(value)) continue;
            else if (key === 'query_block') add(value, parent, select(value));
            else if (key === 'table') add(value, parent, mysqlTable(value, outerRows));
            else if (name) add(value, parent, operation(value, name));
        }
    };
    const root = add(block, undefined, select(block));
    return {
        database,
        nodes,
        total: numberOf(block.r_total_time_ms) ?? root.cost,
        planning: numberOf(objectOf(top.query_optimization).r_total_time_ms),
    };
}

const SQLITE_LINE =
    /^(?:SCAN|SEARCH|USE TEMP B-TREE|CO-ROUTINE|MATERIALIZE|COMPOUND|UNION|MERGE|MULTI-INDEX OR|EXECUTE|LIST SUBQUERY|SCALAR SUBQUERY|CORRELATED|LEFT-MOST|INDEX \d|SETUP|RECURSIVE STEP|BLOOM FILTER|REUSE|CREATE BLOOM FILTER|USING|INTERSECT|EXCEPT|RIGHT|LEFT)\b/;

function sqliteNode(text: string, parent?: Node): Node {
    const plain = text.replace(/^(SCAN|SEARCH) (?:TABLE|SUBQUERY) /, '$1 ');
    const scan = /^(SCAN|SEARCH) (?!CONSTANT ROW)(.+)$/.exec(plain);
    const base = { parent, depth: depthBelow(parent) };
    if (!scan) return { ...base, name: plain, details: [] };
    const [, name = '', rest = ''] = scan;
    const cut = rest.search(/ (?:USING|VIRTUAL TABLE|EXISTS|LEFT-JOIN)\b/);
    const target = cut < 0 ? rest : rest.slice(0, cut);
    const more = cut < 0 ? '' : rest.slice(cut + 1);
    return {
        ...base,
        name,
        target,
        table: target.split(' AS ').at(-1),
        details: more ? [more] : [],
        full:
            !more.includes('VIRTUAL TABLE') &&
            !/^\d+(?:-ROW VALUES| CONSTANT ROW)/.test(target) &&
            (name === 'SCAN' || !more.includes('USING')),
    };
}

function readSqlite(lines: string[]): Plan | undefined {
    const nodes: Node[] = [];
    const filled = lines.filter(
        (line) => line.trim() && !/^\s*(?:QUERY PLAN|(?:select)?id\b.*detail)\s*$/i.test(line),
    );
    const rows = filled.flatMap((line) => {
        const row = /^\s*(\d+)\s*[|│\t,]\s*(\d+)\s*[|│\t,]\s*(\d+)\s*[|│\t,]\s*"?([^"]+)"?$/.exec(
            line,
        );
        return row ? [row] : [];
    });
    if (rows.length && rows.length === filled.length) {
        const ids = new Set(rows.map(([, id]) => id));
        const isOld = ids.has('0') || ids.size < rows.length;
        const known = new Map<string, Node>();
        for (const [, id = '', parent = '', , detail = ''] of rows) {
            const node = sqliteNode(detail.trim(), isOld ? undefined : known.get(parent));
            if (isOld) node.label = id;
            known.set(id, node);
            nodes.push(node);
        }
    } else {
        const open: Node[] = [];
        for (const line of filled) {
            const text = line.replace(/^(?:[ |]*[|`]--)?\s*/, '');
            if (!SQLITE_LINE.test(text)) return undefined;
            const level = Math.floor((line.length - text.length) / 3);
            open.length = Math.min(open.length, Math.max(0, level - 1));
            const node = sqliteNode(text, open.at(-1));
            open.push(node);
            nodes.push(node);
        }
    }
    return nodes.some(({ name }) => SQLITE_LINE.test(name))
        ? { database: 'SQLite', nodes }
        : undefined;
}

function readJson(text: string): Plan | undefined {
    const object = text.indexOf('{');
    const list = text.lastIndexOf('[', object);
    const isList = list >= 0 && !text.slice(list + 1, object).trim();
    const end = text.lastIndexOf(isList ? ']' : '}') + 1;
    let json: unknown;
    try {
        json = JSON.parse(text.slice(isList ? list : object, end));
    } catch {
        if (!/"(?:Plan|Node Type|query_block|query_plan|operation)"/.test(text)) return undefined;
        throw new ToolError(
            'This JSON plan is incomplete',
            'Copy the whole plan again, from the first bracket to the last one.',
        );
    }
    if (objectsOf(json).length > 1) throw severalPlans();
    const top = objectOf(Array.isArray(json) ? json[0] : json);
    if (objectOf(top.Plan)['Node Type']) return readPostgresJson(top);
    if (top['Node Type']) return readPostgresJson({ Plan: top });
    if (isObject(top.query_block)) {
        const isMaria =
            /"(?:r_loops|rows|filesort|temporary_table|read_sorted_file|block-nl-join)"\s*:/.test(
                text,
            );
        return readMysqlBlocks(top, isMaria ? 'MariaDB' : 'MySQL');
    }
    return isObject(top.query_plan) || top.operation ? readMysqlIterators(top) : undefined;
}

function withoutComments(sql: string) {
    let rest = sql.trimStart();
    while (/^(?:--|#|\/\*)/.test(rest)) {
        const ending = rest.startsWith('/*') ? '*/' : '\n';
        const end = rest.indexOf(ending);
        if (end < 0) return '';
        rest = rest.slice(end + ending.length).trimStart();
    }
    return rest;
}

function readPlan(source: string): Plan {
    const lines = linesOf(source);
    const text = lines.join('\n');
    if (
        /^[ \t]*(?:id\b.*\bselect_type\b|\d+[ \t]*[|│\t][ \t]*(?:SIMPLE|PRIMARY)\b|select_type:)/im.test(
            text,
        )
    )
        throw new ToolError(
            'This is the short EXPLAIN table, which leaves out the steps',
            'Run EXPLAIN ANALYZE SELECT … in MySQL, or ANALYZE FORMAT=JSON SELECT … in MariaDB, and paste what it prints.',
        );
    if (/^[ \t]*addr\b.*\bopcode\b/im.test(text))
        throw new ToolError(
            'This is SQLite’s bytecode, not its plan',
            'Run EXPLAIN QUERY PLAN SELECT … and paste what it prints.',
        );
    const read = (/^[^{]*\{\s*"/.test(text) ? readJson(text) : undefined) ?? readSqlite(lines);
    if (read) return read;
    const start = lines.findIndex((line) => {
        const { text: title, cost, actual } = splitNumbers(line.trim());
        return (
            /^->\s+[A-Z<]/.test(title) ||
            PG_ROOT.test(title) ||
            (cost !== undefined && line.includes(' width=')) ||
            (actual !== undefined && !title.includes(':'))
        );
    });
    const first = lines[start]?.trim();
    if (first !== undefined)
        return first.startsWith('->') && !first.includes(' width=')
            ? readMysqlTree(lines, start)
            : readPostgresText(lines, start);
    if (/^\s*(?:<explain\b|- Plan:)/.test(text))
        throw new ToolError(
            'Plans in XML and YAML can’t be read',
            'Run it again with EXPLAIN (ANALYZE, BUFFERS) or EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) and paste the answer.',
        );
    if (
        /^[\s(]*(?:select|with|insert|update|delete|explain|analyze|create|merge|replace)\b/i.test(
            withoutComments(text),
        )
    )
        throw new ToolError(
            'This is SQL, not its plan',
            'Put EXPLAIN (ANALYZE, BUFFERS) in front of it in PostgreSQL, EXPLAIN ANALYZE in MySQL, ANALYZE FORMAT=JSON in MariaDB or EXPLAIN QUERY PLAN in SQLite, run it in your database and paste the answer. ANALYZE really runs the query, changes included.',
        );
    throw new ToolError(
        'This isn’t a query plan',
        'Paste everything that EXPLAIN printed, from PostgreSQL, MySQL, MariaDB or SQLite.',
    );
}

type Figure = {
    crew: number;
    team: number;
    rows?: number;
    actual?: number;
    time?: number;
    own?: number;
    share?: number;
};

const isSubquery = (node: Node) => /^(?:SubPlan|Select #)/.test(node.label ?? '');
const isNestedLoop = (node?: Node) => /^Nested loop/i.test(node?.name ?? '');
const sumOf = (values: (number | undefined)[]) =>
    values.reduce<number>((sum, value) => sum + (value ?? 0), 0);

function payersOf(nodes: Node[], children: Map<Node, Node[]>, wholes: Map<Node, number>) {
    const scans = new Map<string, Node>();
    const users = new Map<string, Node>();
    for (const node of nodes) {
        if (node.name === 'CTE Scan') {
            const name = `CTE ${firstName(node.target ?? '')}`;
            const best = scans.get(name);
            if (!best || (wholes.get(node) ?? 0) > (wholes.get(best) ?? 0)) scans.set(name, node);
        }
        for (const line of node.details)
            if (!line.startsWith('Output: ') && line !== node.label)
                for (const [token] of line.matchAll(/\$\d+|InitPlan \w+/g))
                    if (!users.has(token)) users.set(token, node);
    }
    const wholeOf = (node: Node) => wholes.get(node) ?? 0;
    const mains = new Map(
        nodes.map((node) => {
            const below = (children.get(node) ?? []).filter(
                (one) => !/^(?:InitPlan|CTE) /.test(one.label ?? ''),
            );
            return [node, { below, room: wholeOf(node) - sumOf(below.map(wholeOf)) }];
        }),
    );
    const userOf = (node: Node) => {
        const needs = wholeOf(node);
        let user = node.parent;
        while (user && (mains.get(user)?.room ?? 0) < needs)
            user = mains.get(user)?.below.find((one) => wholeOf(one) >= needs);
        return user ?? node.parent;
    };
    return (node: Node) => {
        const label = node.label ?? '';
        if (label.startsWith('CTE ')) return scans.get(label) ?? node.parent;
        const token = /^InitPlan .*(\$\d+)/.exec(label)?.[1] ?? /^InitPlan \w+/.exec(label)?.[0];
        if (!token) return node.parent;
        const user = users.get(token);
        return user && wholeOf(user) >= wholeOf(node) ? user : userOf(node);
    };
}

function sharedNodes(nodes: Node[], children: Map<Node, Node[]>) {
    const shared = new Set<Node>();
    for (const node of nodes.toReversed())
        if (
            node.name.startsWith('Parallel ') ||
            (!/Aggregate|^(?:Group|Unique|Gather)/.test(node.name) &&
                children.get(node)?.some((child) => shared.has(child) && !child.label))
        )
            shared.add(node);
    return shared;
}

function splitCosts(nodes: Node[], children: Map<Node, Node[]>, figures: Map<Node, Figure>) {
    const costs = new Map<Node, number>();
    for (const node of nodes.toReversed())
        costs.set(
            node,
            node.cost ?? sumOf((children.get(node) ?? []).map((child) => costs.get(child))),
        );
    const wholes = new Map(costs);
    for (const node of nodes) {
        const below = children.get(node) ?? [];
        const whole = wholes.get(node) ?? 0;
        const runsOf = (child: Node, index: number) => {
            if (isSubquery(child))
                return node.details.some((line) => line.includes(`hashed ${child.label}`))
                    ? 1
                    : (node.rows ?? 1);
            return isNestedLoop(node) && index && child.name !== 'Materialize'
                ? (below[0]?.rows ?? 1)
                : 1;
        };
        const scale = whole / (costs.get(node) || 1);
        const asked = below.map(
            (child, index) => (costs.get(child) ?? 0) * Math.max(1, runsOf(child, index)) * scale,
        );
        const sum = sumOf(asked);
        const fit = sum > whole ? whole / sum : 1;
        below.forEach((child, index) => wholes.set(child, (asked[index] ?? 0) * fit));
        const figure = figures.get(node);
        if (figure) figure.own = Math.max(0, whole - sum * fit);
    }
}

function splitTimes(
    nodes: Node[],
    children: Map<Node, Node[]>,
    figures: Map<Node, Figure>,
    database: PlanDatabase,
) {
    const wholes = new Map<Node, number>();
    for (const node of nodes.toReversed()) {
        const below = sumOf((children.get(node) ?? []).map((child) => wholes.get(child)));
        const time = figures.get(node)?.time ?? below;
        const isSplit = database === 'MySQL' && node.target === '<temporary>';
        wholes.set(node, node.never ? 0 : isSplit ? Math.max(time, below) : time);
    }
    const payer = payersOf(nodes, children, wholes);
    const paid = new Map<Node, number>();
    for (const node of nodes) {
        const who = payer(node);
        if (who) paid.set(who, (paid.get(who) ?? 0) + (wholes.get(node) ?? 0));
    }
    for (const node of nodes) {
        const figure = figures.get(node);
        if (figure && !node.never)
            figure.own = Math.max(0, (wholes.get(node) ?? 0) - (paid.get(node) ?? 0));
    }
}

function measure({ nodes, database, total }: Plan) {
    const children = new Map<Node, Node[]>(nodes.map((node) => [node, []]));
    for (const node of nodes) if (node.parent) children.get(node.parent)?.push(node);
    const shared = sharedNodes(nodes, children);
    const figures = new Map<Node, Figure>();
    for (const node of nodes) {
        const above = node.parent;
        const outside = above ? figures.get(above) : undefined;
        const starts = /^Gather/.test(above?.name ?? '') && !node.label;
        const planned = Number(detailOf(above, 'Workers Planned') ?? 0);
        const crew = starts
            ? Math.max(1, (node.loops ?? 1) / (above?.loops || 1))
            : (outside?.crew ?? 1);
        const team = starts ? planned + Math.max(0, 1 - 0.3 * planned) : (outside?.team ?? 1);
        const loops = node.never ? 1 : (node.loops ?? 1);
        const isWhole = database !== 'PostgreSQL' && node.loops === undefined;
        const times = shared.has(node) && node.loops ? (loops / crew) * team : loops;
        figures.set(node, {
            crew,
            team,
            rows: node.rows === undefined ? undefined : node.rows * (isWhole ? 1 : times),
            actual: node.actual === undefined ? undefined : node.actual * loops,
            time: node.time === undefined ? undefined : (node.time * loops) / crew,
        });
    }
    const isTimed = nodes.some((node) => node.time !== undefined);
    const hasRun = nodes.some((node) => node.loops !== undefined);
    if (nodes.some((node) => node.own !== undefined))
        for (const node of nodes) {
            const figure = figures.get(node);
            if (figure) figure.own = node.own;
        }
    else if (isTimed) splitTimes(nodes, children, figures, database);
    else if (!hasRun && nodes.some((node) => node.cost !== undefined))
        splitCosts(nodes, children, figures);

    const root = nodes[0];
    const known = [total, root && (hasRun ? figures.get(root)?.time : root.cost)].filter(
        (value) => value !== undefined,
    );
    const owned = sumOf([...figures.values()].map(({ own }) => own));
    const spent = known.length ? Math.max(...known) : owned || undefined;
    const whole = Math.max(spent ?? 0, owned);
    for (const figure of figures.values())
        if (figure.own !== undefined && whole) figure.share = Math.min(1, figure.own / whole);
    return { figures, children, isTimed, hasRun, total: spent };
}

const CASTS =
    /::(?:(?:timestamp|time)(?:\(\d+\))? with(?:out)? time zone|character varying|double precision|bit varying|"[^"]*"|[\w.]+)(?:\([\d,]+\))?(?:\[\])*/g;
const COLUMN = String.raw`(?:"[^"]+"|[A-Za-z_][\w$]*)(?:\.(?:"[^"]+"|[A-Za-z_][\w$]*))*`;
const WRAPPED = new RegExp(String.raw`(^|[^\w"])\((${COLUMN})\)`, 'g');
const COLUMN_FIRST = new RegExp(
    String.raw`(?<=^|\(|and |or )(${COLUMN}) (?:=|<=?|>=?|~~ '(?!%)|like '(?!%)|is null|in \(|between )`,
    'gi',
);
const COLUMN_LAST = new RegExp(
    String.raw`(?<![<>!])(?:=|<=?|>=?) (${COLUMN})(?=\)|$| and | or )`,
    'gi',
);

function indexableColumns(filter: string, table: string) {
    const plain = filter
        .slice(0, 5000)
        .replace(/'(%?)(?:[^']|'')*'/g, "'$1'")
        .replace(CASTS, '')
        .replaceAll('`', '')
        .replace(WRAPPED, '$1$2')
        .replace(WRAPPED, '$1$2');
    const found = [...plain.matchAll(COLUMN_FIRST), ...plain.matchAll(COLUMN_LAST)];
    const isExact = ([text]: RegExpExecArray) => (/(?:^| )= ?/.test(text) ? 0 : 1);
    found.sort((a, b) => isExact(a) - isExact(b));
    const columns = found.flatMap(([, name = '']) => {
        const [column = '', owner = table] = name.split('.').toReversed();
        return owner !== table || /^(?:true|false|null)$/i.test(column) ? [] : [column];
    });
    return [...new Set(columns)].slice(0, 3).join(', ');
}

const wholeNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const shortNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });
const smallNumber = new Intl.NumberFormat('en', { maximumFractionDigits: 3 });
const amount = (value: number) =>
    (value < 10 ? smallNumber : value < 1000 ? shortNumber : wholeNumber).format(value);
const rowsIn = (value: number) => wholeNumber.format(value > 0 && value < 1 ? 1 : value);
const percent = (share: number) =>
    share > 0 && share < 0.01 ? '<1%' : `${wholeNumber.format(Math.min(1, share) * 100)}%`;
const sizeOf = (bytes: number) => {
    if (bytes >= 1024 ** 3) return `${shortNumber.format(bytes / 1024 ** 3)} GB`;
    return bytes >= 1024 ** 2
        ? `${shortNumber.format(bytes / 1024 ** 2)} MB`
        : `${wholeNumber.format(bytes / 1024)} KB`;
};
const bare = (name = '') => name.replaceAll(/["`]/g, '');
const tableOf = (node: Node) =>
    bare(/(?:"(?:[^"]|"")*"|`[^`]*`|[^.]+)$/.exec(node.table ?? '')?.[0]);
const factOf = (node: Node, pattern: RegExp) => {
    for (const line of node.details) {
        const found = pattern.exec(line)?.[1];
        if (found !== undefined) return Number(found);
    }
    return undefined;
};

type Measures = ReturnType<typeof measure>;
type Say = (level: PlanHint['level'], node: Node | undefined, text: string) => void;

function sqliteHints(nodes: Node[], say: Say) {
    const temporary = new Set(
        nodes.flatMap(({ name }) => /^(?:CO-ROUTINE|MATERIALIZE) (.+)$/.exec(name)?.[1] ?? []),
    );
    const targets = new Set(nodes.map((node) => node.table));
    const isRenamed = [...temporary].some((name) => !targets.has(name));
    const scanned = new Set<unknown>();
    const inEachRow = new Set<Node>();
    for (const node of nodes) {
        const above = node.parent;
        if (node.name.includes('CORRELATED') || (above && inEachRow.has(above)))
            inEachRow.add(node);
        const group = above ?? node.label;
        const isRepeated = scanned.has(group) || inEachRow.has(node);
        if (node.target && !node.details[0]?.includes('INTEGER PRIMARY KEY (rowid=?)'))
            scanned.add(group);
        const table = bare(node.table);
        const keys = /AUTOMATIC .*INDEX \((.+)\)/.exec(node.details[0] ?? '')?.[1];
        const reason = /^USE TEMP B-TREE FOR (.+)$/.exec(node.name)?.[1];
        if (keys) {
            const columns = keys.replaceAll(/\s*[=<>]+\s*\?/g, '').replaceAll(' AND ', ', ');
            say(
                'Warning',
                node,
                `SQLite builds a temporary index on “${table}” every time this runs: create a lasting index on ${columns}`,
            );
        } else if (node.full && isRepeated && !isRenamed && !temporary.has(table))
            say(
                'Warning',
                node,
                `Reads all of “${table}” again for every row of the outer step: add an index on the column that links them`,
            );
        if (reason)
            say(
                'Tip',
                node,
                `Sorts the rows in a temporary table for ${reason}: an index in the same order would avoid it`,
            );
    }
}

function wrongEstimates(nodes: Node[], { figures }: Measures) {
    const stopsEarly = new Set<Node>();
    for (const node of nodes) {
        const above = node.parent;
        if (
            above &&
            (stopsEarly.has(above) ||
                node.label ||
                figures.get(above)?.actual === 0 ||
                /Limit|Semi|Anti|^Merge/i.test(above.name))
        )
            stopsEarly.add(node);
    }
    const wrong = new Set<Node>();
    const wrongBelow = new Set<Node>();
    for (const node of nodes.toReversed()) {
        const { rows, actual } = figures.get(node) ?? {};
        if (rows === undefined || actual === undefined) continue;
        const loops = node.loops || 1;
        const isUnknowable =
            /^(?:Insert|Update|Delete|Merge)$|^Bitmap(?:And|Or)$|SetOp|^Recursive Union$/.test(
                node.name,
            );
        const isLow = actual > 100 && actual >= rows * 10;
        const isHigh =
            !stopsEarly.has(node) && rows / loops > 100 && rows >= Math.max(loops, actual) * 10;
        const isWrong = !isUnknowable && (isLow || isHigh);
        if (isWrong && !wrongBelow.has(node) && !NO_TABLE.test(node.name)) wrong.add(node);
        if ((isWrong || wrongBelow.has(node)) && node.parent) wrongBelow.add(node.parent);
    }
    return wrong;
}

function scanHints(node: Node, { figures, children, total }: Measures, say: Say) {
    const above = node.parent;
    const figure = figures.get(node);
    if (!figure) return;
    const runs = (node.loops ?? 1) / figure.crew;
    const rowsOf = (one?: Node) => {
        const its = one && figures.get(one);
        return its?.actual ?? (/scan$/.test(node.name) ? its?.rows : undefined);
    };
    const siblings = above && isNestedLoop(above) ? (children.get(above) ?? []) : [];
    const outer = siblings[siblings.indexOf(node) - 1];
    const isBuffered = node.details.some((line) => line.startsWith('using join buffer'));
    const times =
        node.loops === undefined && outer && !isBuffered ? (figures.get(outer)?.rows ?? 1) : runs;
    const isFiltered = above?.name === 'Filter' && !node.label;
    const removed = factOf(node, /^Rows Removed by Filter: (\d+)/);
    const kept = node.kept ?? rowsOf(isFiltered ? above : node);
    const seen = rowsOf(node);
    const read =
        node.read ??
        (seen === undefined
            ? undefined
            : node.loops === undefined
              ? seen * times
              : seen + (removed ?? 0) * node.loops);
    if (node.full && read !== undefined && kept !== undefined) {
        const table = tableOf(node);
        const filter =
            node.filter ??
            detailOf(node, 'Filter') ??
            (isFiltered ? above.details.at(-1) : undefined) ??
            detailOf(above, 'Join Filter') ??
            '';
        const alias = bare(node.target).split(' ').at(-1)?.split('.').at(-1) ?? '';
        if (/SubPlan/.test(filter)) return;
        const columns = indexableColumns(filter, alias);
        if (times >= 10 && read >= 10_000)
            return say(
                'Warning',
                node,
                columns
                    ? `Reads “${table}” row by row ${rowsIn(times)} times: an index on ${columns} would let it look up only the rows it needs`
                    : `Reads “${table}” row by row ${rowsIn(times)} times: an index on the column that links it to the other table would let it look up only the rows it needs`,
            );
        if (read >= 1000 && kept <= read / 10)
            return say(
                'Warning',
                node,
                columns
                    ? `Reads “${table}” row by row to keep ${rowsIn(kept)} of ${rowsIn(read)} rows: an index on ${columns} could find them directly`
                    : `Reads “${table}” row by row to keep ${rowsIn(kept)} of ${rowsIn(read)} rows: an index made for this filter could find them directly`,
            );
    }
    const share = total ? (figure.time ?? 0) / total : 0;
    if (outer && runs >= 1000 && share >= 0.5)
        say(
            'Tip',
            node,
            `Runs ${rowsIn(runs)} times inside a nested loop and takes ${percent(share)} of the time: fewer rows from the step before it, or a hash join, could be faster`,
        );
}

function memoryHints(node: Node, actual: number, say: Say) {
    const spilled =
        1024 *
        sumOf(
            node.details.map((line) => Number(/\bDisk(?: Usage)?: (\d+)kB/.exec(line)?.[1] ?? 0)),
        );
    if (spilled)
        say(
            'Warning',
            node,
            node.name.includes('Sort')
                ? `The sort didn’t fit in memory and used ${sizeOf(spilled)} of disk: raise work_mem for this query, or sort fewer rows`
                : `The grouping didn’t fit in memory and used ${sizeOf(spilled)} of disk: raise work_mem for this query, or group fewer rows`,
        );
    const batches = factOf(node, /^Buckets: .*?Batches: (\d+)/) ?? 1;
    if (batches > 1)
        say(
            'Warning',
            node,
            `The hash table didn’t fit in memory and was split into ${wholeNumber.format(batches)} parts on disk: raise work_mem for this query, or join fewer rows`,
        );
    const lossy = factOf(node, /^Heap Blocks: .*lossy=(\d+)/);
    if (lossy)
        say(
            'Warning',
            node,
            `The list of matching rows didn’t fit in memory, so every row on ${countOf(lossy, 'page')} was checked again: raise work_mem for this query`,
        );
    const fetches = factOf(node, /^Heap Fetches: (\d+)/) ?? 0;
    if (fetches >= 100 && fetches >= actual / 10)
        say(
            'Tip',
            node,
            `The index has every column it needs, but it still went to the table ${wholeNumber.format(fetches)} times: run VACUUM ${node.table ?? ''} so the index is enough`,
        );
    const planned = factOf(node, /^Workers Planned: (\d+)/) ?? 0;
    const launched = factOf(node, /^Workers Launched: (\d+)/) ?? planned;
    if (launched < planned)
        say(
            'Tip',
            node,
            `Planned ${countOf(planned, 'parallel worker')} but ${wholeNumber.format(launched)} started: too few were free, so check max_parallel_workers`,
        );
}

function limitHints(node: Node, { figures, children }: Measures, say: Say) {
    const child = children.get(node)?.find((one) => !one.label);
    const given = (child && figures.get(child)?.actual) ?? 0;
    const actual = figures.get(node)?.actual;
    if (actual === undefined || given < 1000 || given < actual * 10) return;
    if (node.name.startsWith('Limit'))
        say(
            'Warning',
            node,
            `Reads and skips ${rowsIn(given - actual)} rows to return ${rowsIn(actual)}: continue after the last row seen (WHERE id > …) instead of using a large OFFSET`,
        );
    else if (
        /^(?:Incremental )?Sort$/.test(node.name) &&
        child?.table &&
        /^(?:Limit|Gather Merge)/.test(node.parent?.name ?? '')
    )
        say(
            'Tip',
            node,
            `Sorts ${rowsIn(given)} rows to return ${rowsIn(actual)}: an index in the same order would let it stop early`,
        );
}

function mysqlHints(node: Node, { figures, children }: Measures, say: Say) {
    const rowsOf = (one: Node) => figures.get(one)?.actual ?? figures.get(one)?.rows ?? 0;
    const below = children.get(node) ?? [];
    const handled = Math.max(
        ...[node, ...below, ...below.flatMap((one) => children.get(one) ?? [])].map(rowsOf),
    );
    if (handled < 1000) return;
    if (
        node.details.includes('using temporary table: true') ||
        /using temporary table$|^Temporary table/i.test(node.name)
    )
        say(
            'Tip',
            node,
            `Collects about ${rowsIn(handled)} rows in a temporary table: an index on the columns it groups or sorts by could avoid it`,
        );
    if (node.name.startsWith('Sort') && !node.details.includes('using filesort: false'))
        say(
            'Tip',
            node,
            `Sorts about ${rowsIn(handled)} rows (a filesort): an index in the same order would avoid it`,
        );
}

function hintsFor(plan: Plan, measures: Measures, stepOf: Map<Node, number>) {
    const { nodes, database, jit } = plan;
    const { figures, isTimed, total } = measures;
    const hints: PlanHint[] = [];
    const say: Say = (level, node, text) =>
        hints.push({ level, ...(node ? { step: stepOf.get(node) } : {}), text });
    if (database === 'SQLite') {
        sqliteHints(nodes, say);
        return hints;
    }
    const wrong = wrongEstimates(nodes, measures);
    const analyze = database === 'PostgreSQL' ? 'ANALYZE' : 'ANALYZE TABLE';
    for (const node of nodes) {
        const figure = figures.get(node);
        if (!figure || node.never) continue;
        const { rows = 0, actual = 0 } = figure;
        const runs = (node.loops ?? 1) / figure.crew;
        scanHints(node, measures, say);
        if (isSubquery(node) && runs >= 100)
            say(
                'Warning',
                node,
                `This subquery runs ${rowsIn(runs)} times, once for each row: rewrite it as a join, or compute it once with GROUP BY`,
            );
        memoryHints(node, actual, say);
        if (wrong.has(node))
            say(
                'Warning',
                node,
                node.table
                    ? `Expected ${countOf(Math.max(1, Math.round(rows)), 'row')} but got ${rowsIn(actual)}, which can lead to a slow plan: run ${analyze} ${node.table} to refresh its statistics`
                    : `Expected ${countOf(Math.max(1, Math.round(rows)), 'row')} but got ${rowsIn(actual)}, which can lead to a slow plan: run ${analyze} on the tables it reads to refresh their statistics`,
            );
        limitHints(node, measures, say);
        if (database !== 'PostgreSQL') mysqlHints(node, measures, say);
    }
    const crew = Math.max(1, ...[...figures.values()].map((figure) => figure.crew));
    if (jit && total && isTimed && jit / crew >= total / 5)
        say(
            'Tip',
            undefined,
            `Compiling the query (JIT) took ${percent(jit / crew / total)} of the time: for short queries, turn it off with SET jit = off`,
        );
    const shared = /shared (?:hit=(\d+) ?)?(?:read=(\d+))?/.exec(
        detailOf(nodes[0], 'Buffers') ?? '',
    );
    const cached = Number(shared?.[1] ?? 0);
    const fetched = Number(shared?.[2] ?? 0);
    if (fetched >= 1000 && fetched > cached)
        say(
            'Tip',
            undefined,
            `${percent(fetched / (cached + fetched))} of the data (${sizeOf(fetched * PAGE_BYTES)}) wasn’t in PostgreSQL’s memory: run it again to see its usual speed, then read fewer rows or raise shared_buffers`,
        );
    return hints;
}

const titleOf = (step: PlanStep, database: PlanDatabase) =>
    database === 'SQLite'
        ? [step.name, step.target, ...step.details].filter(Boolean).join(' ')
        : [step.name, step.target].filter(Boolean).join(' on ');

function firstLine({ database, measured, total, steps, heaviest }: Omit<PlanReport, 'report'>) {
    if (total === undefined)
        return `${database} plans this query in ${countOf(steps.length, 'step')}, without times or costs`;
    const heavy = steps.find((step) => step.id === heaviest);
    if (!heavy)
        return measured
            ? `${database} took ${amount(total)} ms, without a time for each step`
            : `${database} estimates a cost of ${amount(total)}`;
    const where = `step ${heavy.id} (${titleOf(heavy, database)})`;
    const share = percent(heavy.share ?? 0);
    return measured
        ? `${database} took ${amount(total)} ms, and ${where} is the heaviest: ${share}`
        : `${database} estimates a cost of ${amount(total)}, and ${where} is the heaviest: ${share}`;
}

function reportOf(plan: Omit<PlanReport, 'report'>) {
    const { database, measured, steps, hints } = plan;
    const columns: [string, (step: PlanStep) => string | undefined][] = [
        ['Time (ms)', ({ time }) => (time === undefined ? undefined : amount(time))],
        ['Cost', ({ cost }) => (measured || cost === undefined ? undefined : amount(cost))],
        [
            measured ? 'Own (ms)' : 'Own cost',
            ({ own }) => (own === undefined ? undefined : amount(own)),
        ],
        ['Share', ({ share }) => (share === undefined ? undefined : percent(share))],
        [
            'Rows',
            ({ actualRows, never }) =>
                never ? 'never run' : actualRows === undefined ? undefined : rowsIn(actualRows),
        ],
        ['Expected rows', ({ rows }) => (rows === undefined ? undefined : rowsIn(rows))],
        ['Loops', ({ loops }) => (loops === undefined ? undefined : rowsIn(loops))],
    ];
    const digits = String(steps.length).length;
    const names = [
        `${' '.repeat(digits)}  Step`,
        ...steps.map(
            (step) =>
                `${String(step.id).padStart(digits)}  ${'  '.repeat(step.depth)}${titleOf(step, database)}`,
        ),
    ];
    const widest = (cells: string[]) =>
        cells.reduce((most, cell) => Math.max(most, cell.length), 0);
    const cells = columns
        .map(([title, read]) => [title, ...steps.map((step) => read(step) ?? '')])
        .filter(([, ...values]) => values.some(Boolean))
        .map((column) => {
            const width = widest(column);
            return column.map((cell) => cell.padStart(width));
        });
    const width = Math.min(120, widest(names));
    const table = names.map((name, index) =>
        [name.padEnd(width), ...cells.map((column) => column[index] ?? '')].join('  ').trimEnd(),
    );
    const notes = hints.map(
        ({ level, step, text }) => `${MARKS[level]} ${step ? `Step ${step}  ` : ''}${text}`,
    );
    return [firstLine(plan), '', ...table, ...(notes.length ? ['', ...notes] : [])].join('\n');
}

const tidy = (value: number) => Number(value.toFixed(3));

export function viewPlan(source: string, withHints = true): PlanReport {
    let plan: Plan;
    try {
        plan = readPlan(source);
    } catch (error) {
        throw error instanceof RangeError ? nestedTooDeep() : error;
    }
    const measures = measure(plan);
    const stepOf = new Map(plan.nodes.map((node, index) => [node, index + 1]));
    const steps = plan.nodes.map((node, index): PlanStep => {
        const { rows, actual, time, own, share } = measures.figures.get(node) ?? {};
        const parent = node.parent && stepOf.get(node.parent);
        return {
            id: index + 1,
            ...(parent ? { parent } : {}),
            depth: node.depth,
            name: node.name,
            ...(node.target ? { target: node.target } : {}),
            details: node.details,
            ...(node.cost === undefined ? {} : { cost: tidy(node.cost) }),
            ...(rows === undefined ? {} : { rows: tidy(rows) }),
            ...(actual === undefined ? {} : { actualRows: tidy(actual) }),
            ...(node.loops === undefined ? {} : { loops: node.loops }),
            ...(time === undefined ? {} : { time: tidy(time) }),
            ...(own === undefined ? {} : { own: tidy(own) }),
            ...(share === undefined ? {} : { share: Number(share.toFixed(4)) }),
            ...(node.never ? { never: true } : {}),
        };
    });
    const heaviest = steps.reduce<PlanStep | undefined>(
        (most, step) => ((step.own ?? 0) > (most?.own ?? 0) ? step : most),
        undefined,
    );
    const result = {
        database: plan.database,
        measured: measures.hasRun,
        ...(measures.total === undefined ? {} : { total: tidy(measures.total) }),
        ...(plan.planning === undefined ? {} : { planning: plan.planning }),
        steps,
        ...(heaviest ? { heaviest: heaviest.id } : {}),
        hints: withHints ? hintsFor(plan, measures, stepOf) : [],
    };
    return { ...result, report: reportOf(result) };
}

const options = z.object({
    hints: z.boolean().default(true).describe('Also say what makes the query slow and what to try'),
});

export const queryPlanViewer = defineTool<typeof options, string, PlanReport>({
    id: 'query-plan-viewer',
    description:
        'Read the output of EXPLAIN from PostgreSQL, MySQL, MariaDB or SQLite as a tree of steps: the time or cost each step adds, the heaviest one, and what to try to make the query faster. The query isn’t run.',
    input: 'text',
    output: 'json',
    options,
    run: (source, { hints }) => viewPlan(source, hints),
    summary: ({ database, steps, hints }) => [
        database,
        countOf(steps.length, 'step'),
        ...(['Warning', 'Tip'] as const).flatMap((level) => {
            const found = hints.filter((hint) => hint.level === level).length;
            return found ? [countOf(found, level.toLowerCase())] : [];
        }),
    ],
    downloads: ['Text', 'JSON'],
    emailText: ({ report }) => report,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'sql', slug: 'plan' },
    examples: [
        {
            input: [
                'Nested Loop  (cost=0.28..18321.76 rows=1990 width=72) (actual time=0.040..342.894 rows=1990.00 loops=1)',
                '  Join Filter: ((c.id + 0) = n.k)',
                '  Rows Removed by Join Filter: 595010',
                '  Buffers: shared hit=3388',
                '  ->  Index Scan using customers_pkey on customers c  (cost=0.28..13.77 rows=199 width=63) (actual time=0.022..0.283 rows=199.00 loops=1)',
                '        Index Cond: (id < 200)',
                '        Buffers: shared hit=5',
                '  ->  Seq Scan on noidx n  (cost=0.00..47.00 rows=3000 width=9) (actual time=0.002..0.809 rows=3000.00 loops=199)',
                '        Buffers: shared hit=3383',
                'Planning Time: 0.083 ms',
                'Execution Time: 343.435 ms',
            ].join('\n'),
            options: {},
            result: {
                database: 'PostgreSQL',
                measured: true,
                total: 343.435,
                planning: 0.083,
                steps: [
                    {
                        id: 1,
                        depth: 0,
                        name: 'Nested Loop',
                        details: [
                            'Join Filter: ((c.id + 0) = n.k)',
                            'Rows Removed by Join Filter: 595010',
                            'Buffers: shared hit=3388',
                        ],
                        cost: 18321.76,
                        rows: 1990,
                        actualRows: 1990,
                        loops: 1,
                        time: 342.894,
                        own: 181.62,
                        share: 0.5288,
                    },
                    {
                        id: 2,
                        parent: 1,
                        depth: 1,
                        name: 'Index Scan',
                        target: 'customers c',
                        details: [
                            'Index: customers_pkey',
                            'Index Cond: (id < 200)',
                            'Buffers: shared hit=5',
                        ],
                        cost: 13.77,
                        rows: 199,
                        actualRows: 199,
                        loops: 1,
                        time: 0.283,
                        own: 0.283,
                        share: 0.0008,
                    },
                    {
                        id: 3,
                        parent: 1,
                        depth: 1,
                        name: 'Seq Scan',
                        target: 'noidx n',
                        details: ['Buffers: shared hit=3383'],
                        cost: 47,
                        rows: 597000,
                        actualRows: 597000,
                        loops: 199,
                        time: 160.991,
                        own: 160.991,
                        share: 0.4688,
                    },
                ],
                heaviest: 1,
                hints: [
                    {
                        level: 'Warning',
                        step: 3,
                        text: 'Reads “noidx” row by row 199 times: an index on k would let it look up only the rows it needs',
                    },
                ],
                report: [
                    'PostgreSQL took 343.44 ms, and step 1 (Nested Loop) is the heaviest: 53%',
                    '',
                    '   Step                         Time (ms)  Own (ms)  Share     Rows  Expected rows  Loops',
                    '1  Nested Loop                     342.89    181.62    53%    1,990          1,990      1',
                    '2    Index Scan on customers c      0.283     0.283    <1%      199            199      1',
                    '3    Seq Scan on noidx n           160.99    160.99    47%  597,000        597,000    199',
                    '',
                    '⚠ Step 3  Reads “noidx” row by row 199 times: an index on k would let it look up only the rows it needs',
                ].join('\n'),
            },
        },
        {
            input: [
                'QUERY PLAN',
                '|--SCAN o',
                '|--SEARCH c USING AUTOMATIC COVERING INDEX (id=?)',
                '`--USE TEMP B-TREE FOR ORDER BY',
            ].join('\n'),
            options: {},
            result: {
                database: 'SQLite',
                measured: false,
                steps: [
                    {
                        id: 1,
                        depth: 0,
                        name: 'SCAN',
                        target: 'o',
                        details: [],
                    },
                    {
                        id: 2,
                        depth: 0,
                        name: 'SEARCH',
                        target: 'c',
                        details: ['USING AUTOMATIC COVERING INDEX (id=?)'],
                    },
                    {
                        id: 3,
                        depth: 0,
                        name: 'USE TEMP B-TREE FOR ORDER BY',
                        details: [],
                    },
                ],
                hints: [
                    {
                        level: 'Warning',
                        step: 2,
                        text: 'SQLite builds a temporary index on “c” every time this runs: create a lasting index on id',
                    },
                    {
                        level: 'Tip',
                        step: 3,
                        text: 'Sorts the rows in a temporary table for ORDER BY: an index in the same order would avoid it',
                    },
                ],
                report: [
                    'SQLite plans this query in 3 steps, without times or costs',
                    '',
                    '   Step',
                    '1  SCAN o',
                    '2  SEARCH c USING AUTOMATIC COVERING INDEX (id=?)',
                    '3  USE TEMP B-TREE FOR ORDER BY',
                    '',
                    '⚠ Step 2  SQLite builds a temporary index on “c” every time this runs: create a lasting index on id',
                    '• Step 3  Sorts the rows in a temporary table for ORDER BY: an index in the same order would avoid it',
                ].join('\n'),
            },
        },
    ],
});

console.assert(
    queryPlanViewer.examples.every(
        ({ input, result }) => JSON.stringify(viewPlan(input)) === JSON.stringify(result),
    ),
    'the examples show what the tool gives',
);
{
    const { steps, total } = viewPlan(
        [
            'Gather  (cost=0.00..90.00 rows=600 width=4) (actual time=1.0..40.0 rows=600 loops=1)',
            '  Workers Planned: 2',
            '  Workers Launched: 2',
            '  ->  Parallel Seq Scan on t  (cost=0.00..80.00 rows=250 width=4) (actual time=0.1..30.0 rows=200 loops=3)',
            'Execution Time: 50.0 ms',
        ].join('\n'),
    );
    console.assert(
        total === 50 &&
            steps[1]?.time === 30 &&
            steps[1].actualRows === 600 &&
            steps[1].rows === 600 &&
            steps[0]?.own === 10,
        'parallel workers add up their rows but not their time',
    );
}
console.assert(
    viewPlan(
        [
            '-> Nested loop inner join  (cost=9 rows=4) (actual time=0.1..9 rows=4 loops=1)',
            '    -> Table scan on a  (cost=1 rows=2) (actual time=0.1..1 rows=2 loops=1)',
            '    -> Index lookup on b using k (k=a.k)  (cost=1 rows=2) (actual time=0.1..3 rows=2 loops=2)',
        ].join('\n'),
    )
        .steps.map(({ own }) => own)
        .join() === '2,1,6',
    'the time of a repeated step counts every loop',
);
console.assert(
    indexableColumns("((o.status = 'a = b'::text) AND (lower(o.name) = 'x'::text))", 'o') ===
        'status' &&
        indexableColumns('((c.id + 0) = n.k)', 'n') === 'k' &&
        indexableColumns("((total > 5) AND ((kind)::text = 'x'::text))", 't') === 'kind, total',
    'only columns that an index can help are named',
);
{
    const { steps } = viewPlan(
        [
            'Limit  (cost=9.00..9.10 rows=3 width=4) (actual time=8.0..8.1 rows=3 loops=1)',
            '  InitPlan expr_1',
            '    ->  Seq Scan on b  (cost=0.00..9.00 rows=9 width=4) (actual time=0.1..7.0 rows=9 loops=1)',
            '  ->  Bitmap Heap Scan on a  (cost=0.00..50.00 rows=9 width=4) (actual time=8.0..8.1 rows=3 loops=1)',
            '        ->  Bitmap Index Scan on a_x  (cost=0.00..1.00 rows=9 width=0) (actual time=0.1..0.1 rows=9 loops=1)',
            '        SubPlan expr_2',
            '          ->  Result  (cost=0.00..1.00 rows=1 width=4) (actual time=0.1..0.1 rows=1 loops=3)',
        ].join('\n'),
    );
    console.assert(
        steps.map(({ own }) => own).join() === '0,7,0.7,0.1,0.3' && steps[4]?.parent === 3,
        'an initial plan is paid by the step that waited for it, and a subplan stays with its own step',
    );
}
console.assert(
    viewPlan(
        [
            '-> Sort: total  (actual time=60..60 rows=2 loops=1)',
            '    -> Table scan on <temporary>  (actual time=0.001..0.002 rows=2 loops=1)',
            '        -> Aggregate using temporary table  (actual time=58..59 rows=2 loops=1)',
            '            -> Table scan on t  (cost=1 rows=9) (actual time=0.1..40 rows=9 loops=1)',
        ].join('\n'),
    ).heaviest === 4,
    'filling a temporary table counts for the steps that fill it',
);
console.assert(
    viewPlan('QUERY PLAN\n|--SCAN a\n`--LIST SUBQUERY 1\n   |--SCAN c\n   `--CREATE BLOOM FILTER')
        .steps.length === 4 &&
        !viewPlan('QUERY PLAN\n|--SEARCH a USING INTEGER PRIMARY KEY (rowid=?)\n`--SCAN b').hints
            .length,
    'a scan beside one single row isn’t repeated',
);
