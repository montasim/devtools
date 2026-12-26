import { ToolError } from '@/tools/define';

export const SQL_DIALECTS = [
    'sql',
    'postgresql',
    'mysql',
    'mariadb',
    'sqlite',
    'tsql',
    'plsql',
    'bigquery',
    'snowflake',
    'redshift',
    'duckdb',
    'spark',
    'trino',
] as const;
export type SqlDialect = (typeof SQL_DIALECTS)[number];

type Kind = 'batch' | 'comment' | 'line-comment' | 'text' | 'word' | 'number' | 'operator' | 'mark';
type Token = { kind: Kind; text: string; gap: boolean; lineBefore: boolean; at: number };

export class SqlOpenError extends ToolError {
    readonly at: number;

    constructor(title: string, detail: string, at: number) {
        super(title, detail);
        this.at = at;
    }
}

const BACKTICKS = new Set<SqlDialect>(['mysql', 'mariadb', 'bigquery', 'spark', 'sqlite']);
const ESCAPES = new Set<SqlDialect>(['mysql', 'mariadb', 'bigquery', 'snowflake', 'spark']);
const HASHES = new Set<SqlDialect>(['mysql', 'mariadb', 'bigquery']);
const NESTED_COMMENTS = new Set<SqlDialect>(['postgresql', 'tsql', 'duckdb']);
const DOLLAR_QUOTES = new Set<SqlDialect>(['postgresql', 'redshift', 'snowflake', 'duckdb']);
const HASH_NAMES = new Set<SqlDialect>(['sql', 'tsql', 'plsql']);
const SYSTEM_NAMES = new Set<SqlDialect>(['sql', 'tsql', 'mysql', 'mariadb']);
const SQUARE_NAMES = new Set<SqlDialect>(['tsql', 'sqlite']);

const lineComment = (dialect: SqlDialect) =>
    [
        dialect === 'mysql' || dialect === 'mariadb' ? '--(?![\\d.(])' : '--',
        ...(HASHES.has(dialect) ? ['#'] : []),
        ...(dialect === 'snowflake' ? ['//'] : []),
    ].join('|');

const BATCH_END = '(?<=(?:^|\\n)[ \\t]*)[gG][oO](?:[ \\t]+\\d+)?(?=[ \\t]*(?:\\r?\\n|$))';
const OPERATORS = [
    '<->>|<<->|<->|<#>|<=>|<\\+>|<~>|<<=|>>=|-\\|-',
    '->>|#>>|#>|->|#-(?!-)',
    '\\?\\|(?!\\|)|\\?&(?!&)|@@@?|@\\?|@>|<@|&&|&<|&>',
    '!~~\\*?|~~\\*?|!~\\*?|~\\*|\\^@',
    '\\|\\|/(?![*])|\\|/(?![*])|\\|\\||\\|>',
    '::|:=|=>|==|<=|>=|<>|!=|!<|!>|<<|>>|\\*\\*',
    '[-+*/%&|^~]=',
].join('|');

const ownQuotes = (dialect: SqlDialect): string[] =>
    dialect === 'bigquery'
        ? [
              `[rRbB]{0,2}(?:'''(?:\\\\[\\s\\S]|[^\\\\])*?'''|"""(?:\\\\[\\s\\S]|[^\\\\])*?""")`,
              `[rRbB]{1,2}(?:'(?:\\\\[\\s\\S]|[^'\\\\])*'|"(?:\\\\[\\s\\S]|[^"\\\\])*")`,
          ]
        : dialect === 'plsql'
          ? [
                "[nN]?[qQ]'(?:\\[[\\s\\S]*?\\]'|\\{[\\s\\S]*?\\}'|\\([\\s\\S]*?\\)'|<[\\s\\S]*?>'|(?<mark>[^\\s[{(<])[\\s\\S]*?\\k<mark>')",
            ]
          : dialect === 'spark'
            ? [`[rR](?:'[^']*'|"[^"]*")`]
            : dialect === 'snowflake'
              ? ['file://[^\\s;]+', '@[\\w.%~$]*/[^\\s;,()]*']
              : [];

function commentEnd(source: string, from: number, isNested: boolean) {
    const marks = /\/\*|\*\//g;
    marks.lastIndex = from + 2;
    let depth = 1;
    for (let mark = marks.exec(source); mark; mark = marks.exec(source)) {
        if (mark[0] === '*/') depth -= 1;
        else if (isNested) depth += 1;
        if (!depth) return marks.lastIndex;
    }
    return -1;
}

const MULTI = [
    'GROUP BY',
    'ORDER BY',
    'PARTITION BY',
    'CLUSTER BY',
    'INSERT INTO',
    'INSERT OVERWRITE',
    'DELETE FROM',
    'MERGE INTO',
    'UNION ALL',
    'UNION DISTINCT',
    'EXCEPT ALL',
    'INTERSECT ALL',
    'SELECT DISTINCT',
    'SELECT ALL',
    'CREATE TABLE IF NOT EXISTS',
    'CREATE TABLE',
    'CREATE TEMPORARY TABLE',
    'CREATE TEMP TABLE',
    'CREATE OR REPLACE VIEW',
    'CREATE VIEW',
    'CREATE UNIQUE INDEX',
    'CREATE INDEX',
    'ALTER TABLE',
    'DROP TABLE IF EXISTS',
    'DROP TABLE',
    'ON CONFLICT',
    'ON DUPLICATE KEY UPDATE',
    'DO UPDATE SET',
    'DO NOTHING',
    'WHEN NOT MATCHED',
    'WHEN MATCHED',
    'FOR UPDATE',
    'LEFT OUTER JOIN',
    'RIGHT OUTER JOIN',
    'FULL OUTER JOIN',
    'LEFT JOIN',
    'RIGHT JOIN',
    'FULL JOIN',
    'INNER JOIN',
    'CROSS JOIN',
    'NATURAL JOIN',
    'CROSS APPLY',
    'OUTER APPLY',
    'IS NOT DISTINCT FROM',
    'IS DISTINCT FROM',
];

const PHRASES = MULTI.map((words) => words.split(' ')).sort((a, b) => b.length - a.length);

const CLAUSES = new Set([
    'SELECT',
    'SELECT DISTINCT',
    'SELECT ALL',
    'WITH',
    'FROM',
    'WHERE',
    'GROUP BY',
    'HAVING',
    'QUALIFY',
    'WINDOW',
    'ORDER BY',
    'PARTITION BY',
    'CLUSTER BY',
    'LIMIT',
    'OFFSET',
    'FETCH',
    'VALUES',
    'SET',
    'INSERT INTO',
    'INSERT OVERWRITE',
    'UPDATE',
    'DELETE FROM',
    'MERGE INTO',
    'USING',
    'RETURNING',
    'ON DUPLICATE KEY UPDATE',
    'DO UPDATE SET',
]);
const LINES = new Set([
    'CREATE TABLE IF NOT EXISTS',
    'CREATE TABLE',
    'CREATE TEMPORARY TABLE',
    'CREATE TEMP TABLE',
    'CREATE OR REPLACE VIEW',
    'CREATE VIEW',
    'CREATE UNIQUE INDEX',
    'CREATE INDEX',
    'ALTER TABLE',
    'DROP TABLE IF EXISTS',
    'DROP TABLE',
    'ON CONFLICT',
    'DO NOTHING',
    'WHEN NOT MATCHED',
    'WHEN MATCHED',
    'FOR UPDATE',
]);
const SETS = new Set([
    'UNION',
    'UNION ALL',
    'UNION DISTINCT',
    'EXCEPT',
    'EXCEPT ALL',
    'INTERSECT',
    'INTERSECT ALL',
    'MINUS',
]);

const KEYWORDS = new Set(
    'SELECT DISTINCT ALL FROM WHERE GROUP BY HAVING QUALIFY WINDOW ORDER PARTITION LIMIT OFFSET FETCH FIRST NEXT ROW ROWS ONLY VALUES SET INSERT INTO OVERWRITE UPDATE DELETE MERGE USING RETURNING UNION EXCEPT INTERSECT MINUS WITH RECURSIVE AS ON AND OR NOT IN IS NULL LIKE ILIKE BETWEEN EXISTS CASE WHEN THEN ELSE END ASC DESC NULLS LAST JOIN LEFT RIGHT FULL OUTER INNER CROSS NATURAL APPLY LATERAL OVER RANGE UNBOUNDED PRECEDING FOLLOWING CURRENT CREATE TEMPORARY TEMP TABLE VIEW INDEX UNIQUE REPLACE IF ALTER DROP ADD COLUMN PRIMARY KEY FOREIGN REFERENCES CONSTRAINT DEFAULT CHECK CASCADE RESTRICT CONFLICT DO NOTHING DUPLICATE MATCHED FOR TRUE FALSE CAST TOP ANY SOME ESCAPE COLLATE INTERVAL FILTER WITHIN TABLESAMPLE STRAIGHT_JOIN'.split(
        ' ',
    ),
);
const CASED = new Set(
    'COUNT SUM AVG MIN MAX COALESCE NULLIF INT INTEGER BIGINT SMALLINT TINYINT DECIMAL NUMERIC FLOAT REAL DOUBLE VARCHAR NVARCHAR CHAR TEXT BOOLEAN TIMESTAMP TIMESTAMPTZ DATETIME UUID JSONB SERIAL BIGSERIAL'.split(
        ' ',
    ),
);

const wordRule = (dialect: SqlDialect) => {
    const hash = HASH_NAMES.has(dialect);
    const system = SYSTEM_NAMES.has(dialect) ? '@@?' : '@';
    return `[$?]\\d+|(?:${system}|:(?!:)|\\$${hash ? '|#{1,2}' : ''})?[\\p{L}_\\d][\\p{L}\\p{N}_$${hash ? '#' : ''}]*`;
};

export function sqlTokens(source: string, dialect: SqlDialect): Token[] {
    const quote = (mark: string, escapes: boolean) =>
        `${mark}(?:${escapes ? '\\\\[\\s\\S]|' : ''}${mark}${mark}|[^${mark}${escapes ? '\\\\' : ''}])*${mark}`;
    const slashes = ESCAPES.has(dialect);
    const rules: [Kind, string][] = [
        ...(dialect === 'tsql' ? ([['batch', BATCH_END]] as [Kind, string][]) : []),
        ['line-comment', `(?:${lineComment(dialect)})[^\\n]*`],
        ['text', '\\$([A-Za-z_]\\w*)?\\$[\\s\\S]*?\\$\\1\\$'],
        ...ownQuotes(dialect).map((rule): [Kind, string] => ['text', rule]),
        ['text', `[eE]${quote("'", true)}`],
        ['text', `(?:[nNbBxXrR]|[uU]&)?${quote("'", slashes || dialect === 'redshift')}`],
        ['text', quote('"', slashes && dialect !== 'snowflake')],
        ...(BACKTICKS.has(dialect) ? ([['text', quote('`', false)]] as [Kind, string][]) : []),
        ...(SQUARE_NAMES.has(dialect)
            ? ([['text', '\\[(?:\\]\\]|[^\\]\\n])+\\]']] as [Kind, string][])
            : []),
        [
            'number',
            '0x[0-9a-fA-F]+|(?:\\d+(?:\\.(?!\\.)\\d*)?|(?<!\\.)\\.\\d+)(?:[eE][+-]?\\d+)?(?![\\p{L}_])',
        ],
        ['word', wordRule(dialect)],
        ['operator', dialect === 'duckdb' ? `//(?![*])|${OPERATORS}` : OPERATORS],
        ['mark', '[(),;.\\[\\]{}]'],
        ['operator', '[^\\s]'],
    ];
    const pattern = new RegExp(
        rules
            .map(
                ([, rule], index) =>
                    `(?<k${index}>${rule.replace('\\1', '\\k<tag>').replace('([A-Za-z_]', '(?<tag>[A-Za-z_]')})`,
            )
            .join('|'),
        'yu',
    );
    const openAt = (title: string, from: number) =>
        new SqlOpenError(
            title,
            `Line ${source.slice(0, from).split('\n').length}: ${source.slice(from, from + 24).split('\n')[0]} never closes.`,
            from,
        );
    const tokens: Token[] = [];
    let at = 0;
    while (at < source.length) {
        const space = /^\s+/.exec(source.slice(at, at + 2000))?.[0] ?? '';
        at += space.length;
        if (space && at < source.length && /\s/.test(source[at] ?? '')) continue;
        if (at >= source.length) break;
        if (source.startsWith('/*', at)) {
            const end = commentEnd(source, at, NESTED_COMMENTS.has(dialect));
            if (end < 0) throw openAt('Unclosed comment', at);
            tokens.push({
                kind: 'comment',
                text: source.slice(at, end),
                gap: Boolean(space),
                lineBefore: space.includes('\n'),
                at,
            });
            at = end;
            continue;
        }
        pattern.lastIndex = at;
        const found = pattern.exec(source);
        if (!found) break;
        const text = found[0];
        const index = rules.findIndex((_, rule) => found.groups?.[`k${rule}`] !== undefined);
        const kind = rules[index]?.[0] ?? 'operator';
        const isOpen =
            text === "'" ||
            text === '"' ||
            (text === '`' && BACKTICKS.has(dialect)) ||
            (text === '[' && SQUARE_NAMES.has(dialect)) ||
            (kind !== 'text' &&
                text.startsWith('$') &&
                DOLLAR_QUOTES.has(dialect) &&
                /^\$(?:[A-Za-z_]\w*)?\$/.test(source.slice(at, at + 80)));
        if (isOpen) throw openAt('Unclosed quote', at);
        tokens.push({
            kind,
            text: kind === 'line-comment' ? text.trimEnd() : text,
            gap: Boolean(space),
            lineBefore: space.includes('\n'),
            at,
        });
        at += text.length;
    }
    return tokens;
}

export function joinedSql(tokens: Token[]) {
    const out: (Token & { key: string })[] = [];
    let at = 0;
    while (at < tokens.length) {
        const token = tokens[at];
        if (!token) break;
        const afterDot = tokens[at - 1]?.text === '.';
        if (token.kind !== 'word' || afterDot) {
            out.push({ ...token, key: '' });
            at += 1;
            continue;
        }
        const first = token.text.toUpperCase();
        const phrase = PHRASES.find(
            (words) =>
                words[0] === first &&
                words.every(
                    (word, index) =>
                        tokens[at + index]?.kind === 'word' &&
                        tokens[at + index]?.text.toUpperCase() === word,
                ),
        );
        const words = phrase ?? [first];
        const key = words.join(' ');
        out.push({
            ...token,
            text: tokens
                .slice(at, at + words.length)
                .map((part) => part.text)
                .join(' '),
            key: phrase || KEYWORDS.has(key) || CASED.has(key) ? key : '',
        });
        at += words.length;
    }
    return out;
}

export type SqlLayout = {
    dialect: SqlDialect;
    keywordCase: 'upper' | 'lower' | 'preserve';
    indent: number;
    tabs: boolean;
    denseOperators: boolean;
};

const INLINE_WIDTH = 50;

export function formatSql(source: string, layout: SqlLayout) {
    const tokens = joinedSql(sqlTokens(source, layout.dialect));
    const unit = layout.tabs ? '\t' : ' '.repeat(layout.indent);
    const cased = (token: (typeof tokens)[number]) =>
        !token.key || layout.keywordCase === 'preserve'
            ? token.text
            : layout.keywordCase === 'upper'
              ? token.text.toUpperCase()
              : token.text.toLowerCase();
    const pairs = new Map<number, number>();
    const open: number[] = [];
    tokens.forEach((token, index) => {
        if (token.text === '(' && token.kind === 'mark') open.push(index);
        if (token.text === ')' && token.kind === 'mark') {
            const start = open.pop();
            if (start === undefined)
                throw new ToolError('Unexpected “)”', 'A closing bracket has no opening one.');
            pairs.set(start, index);
        }
    });
    if (open.length)
        throw new ToolError('Unclosed “(”', `${open.length} opening bracket has no closing one.`);

    const written: string[] = [];
    let row = '';
    let level = 0;
    let fresh = true;
    let glue = false;
    type Frame = { level: number; inline: boolean; clause: string; content: number };
    let frame: Frame = { level: 0, inline: false, clause: '', content: 0 };
    const frames: Frame[] = [];
    let between = 0;
    const cases: number[] = [];
    const line = (at: number) => {
        if (row.trim()) written.push(row.trimEnd());
        row = unit.repeat(at);
        level = at;
        fresh = true;
    };
    const put = (text: string, space = true) => {
        const fuses = /[-+*/<>=|&~!@#^%]$/.test(row) && /^[-+*/<>=|&~!@#^%]/.test(text);
        row += fresh || ((glue || !space) && !fuses) ? text : ` ${text}`;
        fresh = false;
        glue = false;
    };
    tokens.forEach((token, index) => {
        const before = tokens[index - 1];
        const after = tokens[index + 1];
        const text = cased(token);
        const { key } = token;
        if (token.kind === 'line-comment' || token.kind === 'comment') {
            if (token.lineBefore && !frame.inline) line(level);
            put(text);
            if (token.kind === 'line-comment' || (after?.lineBefore && !frame.inline)) line(level);
            return;
        }
        if (token.kind === 'batch') {
            line(0);
            if (written.at(-1) === '') written.pop();
            written.push(text);
            row = '';
            frames.length = 0;
            cases.length = 0;
            frame = { level: 0, inline: false, clause: '', content: 0 };
            between = 0;
            return;
        }
        if (token.text === ';' && token.kind === 'mark') {
            put(';', false);
            frames.length = 0;
            cases.length = 0;
            frame = { level: 0, inline: false, clause: '', content: 0 };
            between = 0;
            if (after?.kind.includes('comment') && !after.lineBefore) {
                level = 0;
                return;
            }
            if (after) {
                written.push(row.trimEnd(), '');
                row = '';
                level = 0;
                fresh = true;
            }
            return;
        }
        if (token.text === '(' && token.kind === 'mark') {
            const end = pairs.get(index) ?? index;
            const inside = tokens.slice(index + 1, end);
            const width = inside.reduce((sum, part) => sum + part.text.length + 1, 0);
            const inline =
                frame.inline ||
                (width <= INLINE_WIDTH &&
                    !inside.some(
                        (part) =>
                            part.kind.includes('comment') || /^(SELECT|WITH|VALUES)/.test(part.key),
                    ));
            const spaced =
                before === undefined ||
                (before.kind === 'word' || before.kind === 'text'
                    ? token.gap || (Boolean(before.key) && !CASED.has(before.key))
                    : true);
            put('(', spaced && !(before?.text === '(' || before?.text === '['));
            frames.push(frame);
            frame = { level: level + 1, inline, clause: '', content: level + 1 };
            if (inline) glue = true;
            else line(level + 1);
            return;
        }
        if (token.text === ')' && token.kind === 'mark') {
            const inline = frame.inline;
            const outer = frames.pop() ?? frame;
            if (!inline) line(frame.level - 1);
            frame = outer;
            glue = false;
            put(')', false);
            fresh = false;
            return;
        }
        if (token.text === ',' && token.kind === 'mark') {
            put(',', false);
            if (!frame.inline && !(after?.kind === 'line-comment' && !after.lineBefore))
                line(frame.content);
            return;
        }
        if (token.text === '.' || token.text === '::') {
            put(token.text, false);
            glue = true;
            return;
        }
        if (token.text === '[' || token.text === ']') {
            put(token.text, token.text === '[' && before?.kind === 'operator');
            glue = token.text === '[';
            return;
        }
        if (token.kind === 'operator') {
            const unary =
                /^[-+~]$/.test(token.text) &&
                (!before ||
                    before.kind === 'operator' ||
                    (before.kind === 'mark' && /[(,[;]/.test(before.text)) ||
                    (before.key !== '' && !CASED.has(before.key) && before.key !== 'END'));
            const star = token.text === '*' && (before?.text === '.' || before?.text === '(');
            const dense =
                layout.denseOperators &&
                before?.kind !== 'operator' &&
                !before?.key &&
                !/^[-+*~]$/.test(token.text === '*' && !after ? '*' : '');
            const lone =
                token.text === '*' &&
                (!after || /^[,);]$/.test(after.text) || after.key !== '' || before?.key !== '');
            put(token.text, !(dense && !unary && !lone) || fresh);
            if (unary || star || (dense && !lone)) glue = unary || (dense && !lone);
            return;
        }
        if (between && key === 'AND') {
            between -= 1;
            put(text);
            return;
        }
        if (key === 'BETWEEN') between += 1;
        if (key === 'CASE') {
            put(text);
            if (!frame.inline) {
                cases.push(level);
                frames.push(frame);
                frame = { ...frame, content: level + 1 };
            }
            return;
        }
        if (cases.length && !frame.inline) {
            if (key === 'WHEN' || key === 'ELSE') {
                line((cases.at(-1) ?? 0) + 1);
                put(text);
                return;
            }
            if (key === 'END') {
                line(cases.pop() ?? 0);
                frame = frames.pop() ?? frame;
                put(text);
                return;
            }
        }
        if (!frame.inline && key) {
            const updating = key === 'UPDATE' && (before?.key === 'DO' || before?.key === 'ON');
            const setting = key === 'SET' && before?.text !== undefined && !frame.clause;
            const using = key === 'USING' && after?.text === '(';
            const fetches = key === 'FROM' && frame.clause === '' && frame.level > 0;
            const rowOffset = key === 'OFFSET' && before?.text === ']';
            if (SETS.has(key)) {
                line(frame.level);
                put(text);
                line(frame.level);
                frame.clause = '';
                return;
            }
            if (CLAUSES.has(key) && !updating && !using && !fetches && !rowOffset) {
                if (!setting || frame.clause !== '' || index) line(frame.level);
                put(text);
                frame.clause = key;
                frame.content = frame.level + 1;
                if (key === 'WITH' && after?.key === 'RECURSIVE') return;
                line(frame.content);
                return;
            }
            if (key === 'RECURSIVE') {
                put(text);
                line(frame.content);
                return;
            }
            if (LINES.has(key)) {
                line(frame.level);
                put(text);
                frame.clause = '';
                frame.content = frame.level;
                return;
            }
            if (/(JOIN|APPLY)$/.test(key)) {
                line(frame.content);
                put(text);
                return;
            }
            if (key === 'AND' || key === 'OR') {
                line(frame.content);
                put(text);
                return;
            }
        }
        put(text);
    });
    return [...written, row.trimEnd()].join('\n').trim();
}

export function minifySql(source: string, dialect: SqlDialect) {
    const tokens = sqlTokens(source, dialect).filter(
        (token) =>
            token.kind !== 'line-comment' &&
            (token.kind !== 'comment' || /^\/\*[+!]/.test(token.text)),
    );
    let out = '';
    tokens.forEach((token, index) => {
        const before = tokens[index - 1];
        if (before && (before.kind === 'batch' || token.kind === 'batch')) {
            out += `\n${token.text}`;
            return;
        }
        const wordy = (part?: Token) =>
            part !== undefined && !['mark', 'operator'].includes(part.kind);
        const spaced =
            before !== undefined &&
            ((wordy(before) && wordy(token)) ||
                (before.kind === 'operator' && token.kind === 'operator') ||
                (/^[[\]]$/.test(token.text) && wordy(before) && token.gap) ||
                (before.text === ']' && wordy(token)) ||
                (before.text === ')' && wordy(token)) ||
                (before.text === '.' &&
                    token.kind === 'number' &&
                    tokens[index - 2]?.text !== '.') ||
                (token.text === '.' &&
                    before.kind === 'number' &&
                    tokens[index + 1]?.text !== '.') ||
                (/^[:@$#]/.test(token.text) &&
                    token.kind === 'word' &&
                    before.kind === 'operator') ||
                (wordy(before) && token.text === '(' && token.gap));
        out += spaced ? ` ${token.text}` : token.text;
    });
    return out;
}
