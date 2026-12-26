import { z } from 'zod';

import { countOf } from '@/lib/text-tools';
import { defineTool } from '@/tools/define';
import { joinedSql, SQL_DIALECTS, SqlOpenError, sqlTokens, type SqlDialect } from '@/tools/dev/sql';

type Level = 'Error' | 'Warning' | 'Tip';
type Finding = { level: Level; at: number; text: string };
type Word = ReturnType<typeof joinedSql>[number];

const MARKS: Record<Level, string> = { Error: '✗', Warning: '⚠', Tip: '•' };

const STATEMENTS = new Set(
    'SELECT WITH INSERT UPDATE DELETE MERGE CREATE ALTER DROP TRUNCATE GRANT REVOKE BEGIN START COMMIT ROLLBACK SAVEPOINT RELEASE SET SHOW USE EXPLAIN DESCRIBE DESC ANALYZE ANALYSE VACUUM PRAGMA CALL EXEC EXECUTE DECLARE IF WHILE FOR LOOP RETURN PRINT GO VALUES TABLE REPLACE UPSERT LOCK UNLOCK COPY COMMENT REFRESH REINDEX CLUSTER DO DELIMITER END ELSE ELSIF CASE FETCH OPEN CLOSE DEALLOCATE PREPARE ATTACH DETACH LOAD UNLOAD IMPORT EXPORT KILL OPTIMIZE REPAIR CHECK CHECKPOINT ABORT LISTEN NOTIFY UNLISTEN DISCARD RESET SECURITY REASSIGN RENAME UNDROP PUT GET LIST REMOVE PIVOT UNPIVOT SUMMARIZE INSTALL FROM RAISE RAISERROR THROW WAITFOR BACKUP RESTORE DBCC DENY PURGE FLASHBACK CACHE UNCACHE MSCK HANDLER FLUSH STOP CHANGE EXCEPTION ASSERT LEAVE ITERATE REPEAT SIGNAL SYSTEM NULL'.split(
        ' ',
    ),
);
const COMMON =
    'SELECT INSERT UPDATE DELETE CREATE ALTER DROP TRUNCATE WITH MERGE BEGIN COMMIT ROLLBACK'.split(
        ' ',
    );
const PARTS = 'FROM WHERE GROUP ORDER HAVING JOIN LIMIT'.split(' ');

const RANKS: Record<string, number> = {
    FROM: 1,
    WHERE: 2,
    'GROUP BY': 3,
    HAVING: 4,
    QUALIFY: 5,
    'ORDER BY': 6,
    LIMIT: 7,
};
const SETS = /^(?:UNION|EXCEPT|INTERSECT|MINUS)/;
const JOINS = /^(?:LEFT|RIGHT|FULL|INNER)(?: OUTER)? JOIN$|^JOIN$/;
const CONDITIONS = new Set(['WHERE', 'ON', 'HAVING', 'QUALIFY', 'WHEN']);
const OTHER_CLAUSES = new Set([
    'FROM',
    'GROUP BY',
    'ORDER BY',
    'VALUES',
    'SET',
    'THEN',
    'ELSE',
    'END',
    'LIMIT',
    'RETURNING',
    'DO UPDATE SET',
    'ON DUPLICATE KEY UPDATE',
]);
const LOOSE_COMMAS = new Set<SqlDialect>(['bigquery', 'snowflake', 'duckdb']);
const NO_LIMIT = new Set<SqlDialect>(['tsql', 'plsql']);
const WITH_QUALIFY = new Set<SqlDialect>([
    'sql',
    'bigquery',
    'snowflake',
    'redshift',
    'duckdb',
    'spark',
]);
const ROW_FIELDS = new Set<SqlDialect>(['bigquery', 'redshift']);
const AFTER_CLAUSE = /^(?:FOR|FOR UPDATE|WINDOW|OFFSET|FETCH)$/;
const NOT_A_JOIN = /^(?:NATURAL|POSITIONAL|FOR)$/i;
const LEAVES_FROM =
    /^(?:INTO|SORT BY|DISTRIBUTE BY|CLUSTER BY|START WITH|CONNECT BY|ORDER SIBLINGS|LATERAL VIEW)\b/i;
const STATEMENT_NAMES = /^(?:CREATED|UPDATED|DELETED|MERGED)$/;
const STARTS_CONDITION = /^(?:COUNT|SUM|AVG|MIN|MAX|COALESCE|NOT|EXISTS|CASE)$/;
const NOT_A_CHANGE = /^(?:AS|ON|FOR|GRANT|REVOKE|DENY|BEFORE|AFTER|OF|OR|KEY|,)$/i;
const ENDS_VALUE = /^(?:NULL|TRUE|FALSE|END|ASC|DESC|LAST)$/;
const JOIN_SIDE = /^(?:LEFT|RIGHT|FULL|INNER|OUTER|CROSS|NATURAL)$/;
const NAME_AFTER = /^(?:=|<>|!=|<|>|<=|>=|\+|\*|\/|\|\||,|\)|\.)$/;

export function swapDistance(a: string, b: string) {
    const rows = Array.from({ length: a.length + 1 }, (_, i) =>
        Array.from({ length: b.length + 1 }, (_cell, j) => (i ? (j ? 0 : i) : j)),
    );
    const cell = (i: number, j: number) => rows[i]?.[j] ?? 0;
    for (let i = 1; i <= a.length; i++)
        for (let j = 1; j <= b.length; j++) {
            const same = a[i - 1] === b[j - 1] ? 0 : 1;
            let least = Math.min(cell(i - 1, j) + 1, cell(i, j - 1) + 1, cell(i - 1, j - 1) + same);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
                least = Math.min(least, cell(i - 2, j - 2) + 1);
            const row = rows[i];
            if (row) row[j] = least;
        }
    return cell(a.length, b.length);
}

const rankOf = (key: string, dialect: SqlDialect) =>
    dialect === 'plsql' && key === 'GROUP BY' ? (RANKS.HAVING ?? 0) : (RANKS[key] ?? 0);

const nearest = (word: string, known: string[]) => {
    const text = word.toUpperCase();
    return known.find((one) => swapDistance(text, one) === 1);
};

type Frame = {
    clause: string;
    isCondition: boolean;
    selects: boolean;
    rank: string;
    ordered: boolean;
    limit?: Word;
    joins: Word[];
    ons: number;
    openJoin?: Word;
    exists: boolean;
    start?: Word;
};

const frameFrom = (outer?: Frame, start?: Word, exists = false): Frame => ({
    clause: outer?.clause ?? '',
    isCondition: outer?.isCondition ?? false,
    selects: false,
    rank: '',
    ordered: false,
    joins: [],
    ons: 0,
    exists,
    start,
});

const isMark = (word: Word | undefined, text: string) =>
    word?.kind === 'mark' && word.text === text;

const isColumn = (
    word: Word,
    before: Word | undefined,
    after: Word | undefined,
    dialect: SqlDialect,
) =>
    (word.key === 'LIMIT' && NO_LIMIT.has(dialect)) ||
    (word.key === 'QUALIFY' && !WITH_QUALIFY.has(dialect)) ||
    (/^(?:LIMIT|QUALIFY)$/.test(word.key) &&
        (/^SELECT/.test(before?.key ?? '') ||
            !after ||
            NAME_AFTER.test(after.text) ||
            /^(?:FROM|AS|IS|IN|LIKE|BETWEEN)$/.test(after.key)));

const isHint = (word: Word, before?: Word) =>
    before?.key === 'FOR' && /^(?:GROUP BY|ORDER BY|JOIN)$/.test(word.key);

const isChange = (
    word: Word,
    before: Word | undefined,
    after: Word | undefined,
    inMerge: boolean,
) =>
    /^(?:UPDATE|DELETE|DELETE FROM)$/.test(word.key) &&
    !(before && NOT_A_CHANGE.test(before.text)) &&
    !(inMerge && before?.key === 'THEN') &&
    !/^(?:STATISTICS|OF|ON|TO|,|\()$/i.test(after?.text ?? '');

const startsCursor = (words: Word[], index: number) => {
    const [before, word, after, then, last] = words.slice(index - 1, index + 4);
    if (!index || !before || !word || !after) return false;
    if (/^(?:OPEN|CLOSE|DEALLOCATE)$/i.test(word.text))
        return (
            before.kind !== 'operator' &&
            (before.kind !== 'mark' || before.text === ')') &&
            (!before.key || ENDS_VALUE.test(before.key)) &&
            after.kind === 'word' &&
            !after.key
        );
    return word.key === 'FETCH' && [after, then, last].some((part) => part?.key === 'FROM');
};

function isTypo(meant: string, before: Word, beforeThat: Word | undefined, after: Word) {
    const afterName = before.kind !== 'operator' && before.kind !== 'mark' && !before.key;
    const afterStar =
        before.text === '*' &&
        (/^SELECT/.test(beforeThat?.key ?? '') || /^[.,(]$/.test(beforeThat?.text ?? ''));
    const afterValue = ENDS_VALUE.test(before.key) || /^[)\]]$/.test(before.text) || afterStar;
    const fits =
        afterName ||
        afterValue ||
        (meant === 'JOIN' && JOIN_SIDE.test(before.key)) ||
        (meant === 'FROM' && before.key === 'DELETE');
    if (!fits) return false;
    if (meant === 'GROUP' || meant === 'ORDER') return after.text.toUpperCase() === 'BY';
    if (meant === 'LIMIT')
        return after.kind === 'number' || /^(?:ALL|\?|[:@$].*)$/i.test(after.text);
    if (
        /^(?:WHERE|HAVING)$/.test(meant) &&
        (isMark(after, '(') || STARTS_CONDITION.test(after.key))
    )
        return true;
    return ['word', 'text', 'number'].includes(after.kind) && !after.key;
}

function checkPairs(words: Word[], add: (level: Level, word: Word, text: string) => void) {
    const pairs: Record<string, string> = { ']': '[', '}': '{' };
    const open: Word[] = [];
    for (const word of words) {
        if (word.kind !== 'mark') continue;
        const opening = pairs[word.text];
        if (/^[[{]$/.test(word.text)) open.push(word);
        else if (opening && open.at(-1)?.text === opening) open.pop();
        else if (opening) add('Error', word, `This “${word.text}” has no opening “${opening}”`);
    }
    for (const word of open) add('Error', word, `This “${word.text}” is never closed`);
}

function isOwnField(words: Word[], at: number, dialect: SqlDialect) {
    const name = words[at]?.text.toUpperCase();
    return (
        ROW_FIELDS.has(dialect) &&
        words[at + 1]?.text === '.' &&
        words.some(
            (word, index) =>
                index < at && word.text.toUpperCase() === name && words[index + 1]?.text !== '.',
        )
    );
}

function needsJoin(words: Word[], comma: number, dialect: SqlDialect) {
    const first = words[comma + 1];
    if (!first || first.key in RANKS || /^(?:LATERAL|UNNEST)$/i.test(first.text)) return false;
    let end = comma + 1;
    while (words[end + 1]?.text === '.') end += 2;
    if (isMark(words[end + 1], '(')) return false;
    if (isMark(first, '(') && /^SELECT/.test(words[comma + 2]?.key ?? '')) {
        let depth = 1;
        for (let at = comma + 2; depth && at < words.length; at++) {
            const word = words[at];
            if (word?.key === 'FROM') return true;
            if (isMark(word, '(')) depth += 1;
            if (isMark(word, ')')) depth -= 1;
        }
        return false;
    }
    return !isOwnField(words, comma + 1, dialect);
}

function checkStatement(words: Word[], dialect: SqlDialect, report: (finding: Finding) => void) {
    const add = (level: Level, word: Word, text: string) => report({ level, at: word.at, text });
    const first = words.find((word) => word.text !== '(');
    if (!first) return;
    const opener = first.text.split(' ')[0]?.toUpperCase() ?? '';
    const second = words[words.indexOf(first) + 1]?.text ?? '';
    if (
        first.kind === 'word' &&
        !STATEMENTS.has(opener) &&
        !STATEMENT_NAMES.test(opener) &&
        !/^(?::?=|\.|\()$/.test(second)
    ) {
        const meant = nearest(opener, COMMON);
        if (meant)
            add('Error', first, `“${first.text}” isn’t a statement: did you mean “${meant}”?`);
    }
    const used = new Set(words.flatMap((word) => word.key.split(' ')));
    const reads = /^(?:SELECT|WITH|UPDATE|DELETE|EXPLAIN|INSERT)$/.test(opener);

    let frame = frameFrom();
    const frames: Frame[] = [];
    let change: Word | undefined;
    let isNarrowed = false;
    let inMerge = false;

    const closeJoins = () => {
        const lone = frame.openJoin ?? frame.joins[0];
        if (frame.joins.length > frame.ons && lone)
            add('Warning', lone, 'JOIN without ON or USING pairs every row with every row');
        frame.joins = [];
        frame.ons = 0;
        frame.openJoin = undefined;
    };
    const closeChange = (next?: Word) => {
        if (change && !isNarrowed)
            add(
                'Warning',
                change,
                change.key === 'UPDATE'
                    ? 'UPDATE without WHERE changes every row'
                    : 'DELETE without WHERE deletes every row',
            );
        change = next;
        isNarrowed = false;
    };
    const mayEndWithComma = (inner: Frame, opening?: Word) =>
        LOOSE_COMMAS.has(dialect) &&
        ((inner.selects && (inner.clause === 'SELECT' || dialect === 'duckdb')) ||
            (dialect === 'duckdb' && Boolean(opening) && /^CREATE/.test(opener)));
    const close = () => {
        closeJoins();
        if (frame.selects && frame.limit && !frame.ordered)
            add('Tip', frame.limit, 'LIMIT without ORDER BY can return different rows each time');
    };

    checkPairs(words, add);
    words.forEach((word, index) => {
        const before = words[index - 1];
        const after = words[index + 1];
        const key = isColumn(word, before, after, dialect) || isHint(word, before) ? '' : word.key;
        if (isMark(word, '(')) {
            frames.push(frame);
            frame = frameFrom(frame, word, before?.key === 'EXISTS');
            return;
        }
        if (isMark(word, ')')) {
            if (before && isMark(before, ',') && !mayEndWithComma(frame, frame.start))
                add('Error', before, 'Extra comma before “)”');
            close();
            const outer = frames.pop();
            if (!outer) add('Error', word, 'This “)” has no opening “(”');
            frame = outer ?? frameFrom();
            return;
        }
        if (
            before &&
            isMark(before, ',') &&
            key in RANKS &&
            !(key === 'FROM' && LOOSE_COMMAS.has(dialect)) &&
            !(dialect === 'duckdb' && frame.selects)
        )
            add('Error', before, `Extra comma before “${key}”`);
        if (word.kind === 'word' && !word.key && reads && before && after) {
            const meant = nearest(word.text, PARTS);
            if (meant && !used.has(meant) && isTypo(meant, before, words[index - 2], after))
                add('Error', word, `“${word.text}” looks like a typo of “${meant}”`);
        }
        if (word.text === '|>') {
            closeJoins();
            frame.rank = '';
            frame.clause = '';
            frame.isCondition = false;
            return;
        }
        if (!frames.length) {
            const isAlias = dialect !== 'tsql' && frame.selects && frame.clause === 'SELECT';
            const changesRows = !isAlias && isChange(word, before, after, inMerge);
            const merges = /^MERGE/.test(key) && after?.key !== 'JOIN';
            if (merges) inMerge = true;
            const calls =
                dialect === 'tsql' &&
                (/^(?:DECLARE|EXEC|EXECUTE)$/i.test(word.text) || startsCursor(words, index));
            if (changesRows || merges || calls || key === 'INSERT INTO') {
                close();
                frame = frameFrom();
            }
            if (changesRows) closeChange(word);
            else if (merges || calls || key === 'INSERT INTO' || /^SELECT/.test(key)) closeChange();
        }
        if (/^SELECT/.test(key)) {
            frame.selects = true;
            frame.rank = '';
            frame.clause = 'SELECT';
            frame.isCondition = false;
            if (after?.text === '*' && !frame.exists)
                add('Tip', after, 'SELECT * reads every column: name the ones you need');
            return;
        }
        if (SETS.test(key)) {
            closeJoins();
            frame.rank = '';
            return;
        }
        if (key in RANKS && frame.selects) {
            if (rankOf(frame.rank, dialect) > rankOf(key, dialect))
                add('Error', word, `“${key}” has to come before “${frame.rank}”`);
            else frame.rank = key;
        }
        if (key === 'ORDER BY') frame.ordered = true;
        if (!frames.length && (/^(?:WHERE|LIMIT|TOP|NATURAL JOIN)$/.test(key) || JOINS.test(key)))
            isNarrowed = true;
        if (key === 'LIMIT') frame.limit = word;
        if (
            JOINS.test(key) &&
            frame.clause === 'FROM' &&
            after &&
            !isMark(after, ')') &&
            !/^(?:UNNEST|LATERAL)$/i.test(after.text) &&
            !isOwnField(words, index + 1, dialect) &&
            !NOT_A_JOIN.test(before?.text ?? '')
        ) {
            if (frame.joins.length > frame.ons) frame.openJoin ??= frame.joins.at(-1);
            frame.joins.push(word);
        }
        if (/^(?:ON|USING|MATCH_CONDITION)$/i.test(word.text) && frame.joins.length > frame.ons)
            frame.ons += 1;
        if (CONDITIONS.has(key)) frame.isCondition = true;
        else if (OTHER_CLAUSES.has(key)) frame.isCondition = false;
        if (key in RANKS || key === 'SET' || key === 'VALUES') {
            if (key !== 'FROM') closeJoins();
            frame.clause = key;
        }
        const leaves =
            AFTER_CLAUSE.test(key) || LEAVES_FROM.test(`${word.text} ${after?.text ?? ''}`);
        if (leaves && frame.clause === 'FROM') {
            closeJoins();
            frame.clause = key;
        }
        if (key === 'DO UPDATE SET' || key === 'ON DUPLICATE KEY UPDATE') frame.rank = '';
        if (
            isMark(word, ',') &&
            frame.clause === 'FROM' &&
            frame.selects &&
            needsJoin(words, index, dialect)
        )
            add('Warning', word, 'Tables joined with a comma: use JOIN … ON so none is missed');
        if (
            ['=', '<>', '!='].includes(word.text) &&
            frame.isCondition &&
            (after?.key === 'NULL' || before?.key === 'NULL')
        )
            add(
                'Warning',
                word,
                word.text === '='
                    ? 'Comparing with = NULL is never true: write IS NULL'
                    : 'Comparing with <> NULL is never true: write IS NOT NULL',
            );
        if (
            key === 'IN' &&
            before?.key === 'NOT' &&
            isMark(after, '(') &&
            /^(?:SELECT|WITH)/.test(words[index + 2]?.key ?? '')
        )
            add(
                'Warning',
                before,
                'NOT IN with a query finds nothing if it returns a NULL: use NOT EXISTS',
            );
        if (/^(?:LIKE|ILIKE)$/.test(key) && after && /^[eEnN]?'%/.test(after.text))
            add('Tip', after, 'A pattern that starts with % can’t use an ordinary index');
        if (
            /^(?:COUNT|SUM|AVG)$/.test(key) &&
            isMark(after, '(') &&
            frame.clause === 'WHERE' &&
            frame.isCondition
        )
            add('Error', word, `“${key}” can’t be used in WHERE: use HAVING`);
        if (key === 'INSERT INTO') {
            let next = index + 1;
            while (words[next + 1]?.text === '.') next += 2;
            const then = words[next + 1];
            const inside = isMark(then, '(') ? words[next + 2] : then;
            if (then?.key === 'VALUES' || /^SELECT/.test(inside?.key ?? ''))
                add(
                    'Tip',
                    word,
                    'INSERT without column names breaks when the table gets a new column',
                );
        }
    });
    const last = words.at(-1);
    if (last && isMark(last, ',') && !(frames.length === 0 && mayEndWithComma(frame)))
        add('Error', last, 'Extra comma at the end');
    while (frames.length) {
        if (frame.start) add('Error', frame.start, 'This “(” is never closed');
        close();
        frame = frames.pop() ?? frame;
    }
    close();
    closeChange();
}

function withPlainEnds(source: string, dialect: SqlDialect) {
    if (dialect === 'tsql')
        return source.replace(
            /^([ \t]*)GO([ \t]*\d*[ \t]*)$/gim,
            (_line, before: string, rest: string) => `${before}; ${' '.repeat(rest.length)}`,
        );
    if (dialect !== 'mysql' && dialect !== 'mariadb') return source;
    let mark = ';';
    return source
        .split('\n')
        .map((line) => {
            const next = /^\s*DELIMITER\s+(\S+)/i.exec(line)?.[1];
            if (next) mark = next;
            if (next) return ' '.repeat(line.length);
            return mark === ';' ? line : line.replaceAll(mark, ';'.padEnd(mark.length));
        })
        .join('\n');
}

export function checkSql(typed: string, dialect: SqlDialect) {
    const source = withPlainEnds(typed, dialect);
    const findings: Finding[] = [];
    let end = source.length;
    try {
        sqlTokens(source, dialect);
    } catch (error) {
        if (!(error instanceof SqlOpenError)) throw error;
        end = error.at;
        findings.push({
            level: 'Error',
            at: end,
            text:
                error.message === 'Unclosed comment'
                    ? 'This comment is never closed'
                    : 'This quote is never closed',
        });
    }
    const words = joinedSql(sqlTokens(source.slice(0, end), dialect)).filter(
        (word) => !word.kind.includes('comment'),
    );
    const statements: Word[][] = [[]];
    for (const word of words) {
        if (isMark(word, ';')) statements.push([]);
        else statements.at(-1)?.push(word);
    }
    if (end < source.length) statements.pop();
    const filled = statements.filter((statement) => statement.length);
    for (const statement of filled)
        checkStatement(statement, dialect, (finding) => findings.push(finding));
    findings.sort((a, b) => a.at - b.at);
    return { findings, statements: filled.length };
}

const options = z.object({
    dialect: z
        .enum(SQL_DIALECTS)
        .default('sql')
        .describe('The database the SQL is for: it decides how quotes and comments are read'),
    tips: z
        .boolean()
        .default(true)
        .describe('Also list tips, such as SELECT * or LIMIT without ORDER BY'),
});

function placesOf(source: string, findings: Finding[]) {
    let line = 1;
    let column = 1;
    let from = 0;
    return findings.map(({ at }) => {
        for (const letter of source.slice(from, at)) {
            column = letter === '\n' ? 1 : column + 1;
            if (letter === '\n') line += 1;
        }
        from = at;
        return `Line ${line}, column ${column}`;
    });
}

export const sqlChecker = defineTool<typeof options, string, string>({
    id: 'sql-checker',
    description:
        'Find mistakes in SQL without running it: unclosed quotes and brackets, misspelled keywords, clauses in the wrong order, UPDATE or DELETE without WHERE, = NULL and more, each with its line and column. Table and column names aren’t checked.',
    input: 'text',
    output: 'text',
    options,
    run: (source, { dialect, tips }) => {
        const { findings, statements } = checkSql(source, dialect);
        const shown = findings.filter(({ level }) => tips || level !== 'Tip');
        if (!shown.length)
            return [
                `✓ No problems found in ${countOf(statements, 'statement')}`,
                '',
                'Names of tables and columns aren’t checked: only your database knows them.',
            ].join('\n');
        const places = placesOf(source, shown);
        const width = places.reduce((most, place) => Math.max(most, place.length), 0) + 2;
        return shown
            .map(
                ({ level, text }, index) =>
                    `${MARKS[level]} ${(places[index] ?? '').padEnd(width)}${text}`,
            )
            .join('\n');
    },
    summary: (result) => {
        const lines = result.split('\n');
        const parts = (['Error', 'Warning', 'Tip'] as const).flatMap((level) => {
            const found = lines.filter((line) => line.startsWith(MARKS[level])).length;
            return found ? [countOf(found, level.toLowerCase())] : [];
        });
        return parts.length ? parts : ['No problems found'];
    },
    downloads: ['Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'sql', slug: 'check' },
    examples: [
        {
            input: 'SELECT id FROM orders WHERE paid_at = NULL;\nDELETE FROM carts;',
            options: {},
            result: [
                '⚠ Line 1, column 37  Comparing with = NULL is never true: write IS NULL',
                '⚠ Line 2, column 1   DELETE without WHERE deletes every row',
            ].join('\n'),
        },
    ],
});

console.assert(
    swapDistance('SELCT', 'SELECT') === 1 &&
        swapDistance('FORM', 'FROM') === 1 &&
        swapDistance('INERT', 'UPDATE') > 1,
    'a missing, extra or swapped letter is one step',
);
console.assert(
    !checkSql(
        'WITH a AS (SELECT id, max(b ORDER BY c) FROM t WHERE x IS NULL) UPDATE t SET x = NULL WHERE id IN (SELECT id FROM a); SELECT a.id FROM a JOIN b JOIN c ON b.id = c.id ON a.id = b.id ORDER BY 1 LIMIT 5; INSERT INTO s.t (a) VALUES (1) ON CONFLICT (a) DO UPDATE SET a = 2',
        'postgresql',
    ).findings.length,
    'correct SQL has no findings',
);
console.assert(
    checkSql('UPDATE t SET a = (SELECT b FROM u WHERE u.id = 1)', 'sql').findings.length === 1,
    'a WHERE inside a subquery doesn’t narrow the UPDATE',
);
