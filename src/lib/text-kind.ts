const HEURISTIC_LENGTH = 20_000;
const DECODED_LENGTH = 65_536;

function isJson(text: string) {
    if (!/^[[{]/.test(text)) return false;
    try {
        JSON.parse(text);
        return true;
    } catch {
        return /^(?:\[\s*)?\{\s*"[^"\n]*"\s*:/.test(text);
    }
}

function isTable(text: string, separator: string) {
    const lines = text.split(/\r?\n/, 20);
    const cells = lines.map((line) => line.split(separator).length);
    return lines.length > 1 && cells[0] > 1 && cells.every((count) => count === cells[0]);
}

function decoded(text: string) {
    const compact = text
        .replace(/^data:[^,]*;base64,/i, '')
        .replace(/\s+/g, '')
        .replaceAll('-', '+')
        .replaceAll('_', '/');
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(compact)) return undefined;
    try {
        const opening = atob(compact.slice(0, DECODED_LENGTH));
        const bytes = Uint8Array.from(opening, (char) => char.charCodeAt(0));
        return new TextDecoder('utf-8', { fatal: true }).decode(bytes, {
            stream: compact.length > DECODED_LENGTH,
        });
    } catch {
        return undefined;
    }
}

function isJwt(text: string) {
    const parts = text.replace(/^(authorization:\s*)?bearer\s+/i, '').split('.', 4);
    if (parts.length !== 3 || !parts[0].startsWith('eyJ')) return false;
    return parts.slice(0, 2).every((part) => decoded(part)?.trim().startsWith('{'));
}

function isBase64(text: string) {
    if (text.length < 8 || /[^\S\r\n]/.test(text)) return false;
    const plain = decoded(text);
    return Boolean(plain) && !/[^\P{C}\t\r\n]/u.test(plain ?? '');
}

const isUrl = (text: string) => /^https?:\/\/[^\s/]\S*$/i.test(text) && URL.canParse(text);

const isCurl = (text: string) =>
    /^curl(\.exe)?\s/i.test(text) && /\s--?[a-z]|https?:\/\/|\s\S+\.[a-z]{2,}(\/|\s|$)/i.test(text);

function isTimestamp(text: string) {
    if (/^\d{10}$/.test(text)) return Number(text) < 2_600_000_000;
    if (/^\d{13}$/.test(text)) return Number(text) < 2_600_000_000_000;
    return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}\S*$/.test(text) && !Number.isNaN(Date.parse(text));
}

const NAME = String.raw`[\w.$"\x60[\]]+`;
const ALIAS = String.raw`(?:\s+(?!as\b|on\b|or\b)[a-z]\w?\b)?`;
const SQL = [
    String.raw`select\s[\s\S]*?\bfrom\s+(?:\(\s*select\b|${NAME}${ALIAS}\s*(?:$|[;,)]|\b(?:as|where|join|inner|left|right|full|cross|group|order|limit|having|union)\b))`,
    String.raw`insert\s+into\s+${NAME}\s*(?:\(|values\b|select\b)`,
    String.raw`update\s+${NAME}${ALIAS}\s+set\s+${NAME}\s*=`,
    String.raw`delete\s+from\s+${NAME}${ALIAS}\s*(?:$|;|where\b)`,
    String.raw`create\s+(?:or\s+replace\s+)?(?:temp(?:orary)?\s+|unique\s+)?(?:table|view|index)\s+(?:if\s+not\s+exists\s+)?${NAME}\s*(?:\(|as\b|on\b)`,
    String.raw`alter\s+table\s+${NAME}\s+(?:add|drop|rename|alter|modify)\b`,
    String.raw`drop\s+(?:table|view|index)\s+(?:if\s+exists\s+)?${NAME}\s*(?:$|;)`,
    String.raw`with\s+(?:recursive\s+)?${NAME}\s+as\s*\(`,
].map((statement) => new RegExp(`^${statement}`, 'i'));

function isSql(text: string) {
    let start = text;
    for (;;) {
        const rest = start.replace(/^(?:--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)\s*/, '');
        if (rest === start) break;
        start = rest;
    }
    return SQL.some((statement) => statement.test(start));
}

const KEY = /^(\s*)((?:-\s+)*)("[^"]+"|'[^']+'|[\w.$/-][\w.$/{}-]*)\s*:(?:\s+(.*))?$/;

function isYaml(text: string) {
    let keys = 0;
    let values = 0;
    let listed = false;
    let shaped = /^---\s/.test(text);
    let capital = false;
    let block = -1;
    for (const line of text.split(/\r?\n/)) {
        const indent = line.search(/\S/);
        if (indent < 0 || (block >= 0 && indent > block)) continue;
        block = -1;
        if (/^\s*#|^(?:---|\.\.\.)\s*$/.test(line)) continue;
        const key = KEY.exec(line);
        if (!key) {
            if (!/^\s*-\s+\S/.test(line)) return false;
            if (/^\s*-\s+[|>][+-]?\d*\s*$/.test(line)) block = indent;
            listed = true;
            continue;
        }
        const value = key[4]?.trim() ?? '';
        if (/[;{]$/.test(value)) return false;
        keys += 1;
        if (value) values += 1;
        if (key[1] || key[2]) shaped = true;
        else if (/^["']?[A-Z]/.test(key[3])) capital = true;
        if (/^[|>][+-]?\d*$/.test(value)) block = indent;
    }
    return keys > 1 && values > 0 && (shaped || (!capital && (listed || values === keys)));
}

const MARKDOWN = [
    /^#{1,6} \S/m,
    /^(?:```|~~~)/m,
    /\[[^\]\n]{1,300}\]\([^)\s]+\)/,
    /\*\*[^*\n]{1,300}\*\*/,
    /^\|(?: *:?-{3,}:? *\|)+/m,
    /^ *(?:[-*+]|\d+\.) \S/m,
    /^> \S/m,
    /`[^`\n]{1,300}`/,
];

const isMarkdown = (text: string) =>
    !text.startsWith('#!') &&
    (MARKDOWN.filter((mark) => mark.test(text)).length > 1 ||
        (/^#{2,6} \S/m.test(text) && (text.match(/^#{1,6} \S/gm)?.length ?? 0) > 1));

export function textKind(text: string) {
    const start = text.trim();
    const opening = start.slice(0, HEURISTIC_LENGTH);
    if (isJson(start)) return 'json';
    if (/^(<\?xml[^>]*>\s*)?<svg[\s>]/i.test(start)) return 'svg';
    if (/^<\?xml/i.test(start)) return 'xml';
    if (
        /^<(!doctype html|html|head|body|div|p|span|a|ul|ol|table|section|h[1-6])[\s>]/i.test(start)
    )
        return 'html';
    if (isJwt(start)) return 'jwt';
    if (isCurl(opening)) return 'curl';
    if (isUrl(start)) return 'url';
    if (isTimestamp(start)) return 'timestamp';
    if (isSql(opening)) return 'sql';
    const rows = text.slice(0, HEURISTIC_LENGTH).replace(/^[\r\n]+|(?<![\r\n])[\r\n]+$/g, '');
    if (!rows.startsWith('\t') && isTable(rows, '\t')) return 'tsv';
    if (isYaml(opening)) return 'yaml';
    const table = isTable(start, ',');
    if (table && !/^[#>|`*+-]/.test(start)) return 'csv';
    if (isMarkdown(opening)) return 'md';
    if (table) return 'csv';
    return isBase64(start) ? 'base64' : 'txt';
}

const SAMPLES: [string, string][] = [
    ['{"a":1}', 'json'],
    ['{"a":1,}', 'json'],
    ['{broken', 'txt'],
    ['<svg viewBox="0 0 1 1"/>', 'svg'],
    ['<?xml version="1.0"?><note/>', 'xml'],
    ['<!doctype html><p>Hi</p>', 'html'],
    ['id,name\n1,Ada', 'csv'],
    ['id\tname\n1\t', 'tsv'],
    ['eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln', 'jwt'],
    ['Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln', 'jwt'],
    ["curl -X POST https://example.com -d 'a=1'", 'curl'],
    ['curl your hair', 'txt'],
    ['https://example.com/a?b=1', 'url'],
    ['See https://example.com', 'txt'],
    ['1767225600', 'timestamp'],
    ['2026-12-15T09:00Z', 'timestamp'],
    ['9876543210', 'txt'],
    ['SGVsbG8sIHdvcmxkIQ==', 'base64'],
    ['internationalization', 'txt'],
    ['SELECT * FROM users WHERE id = 1', 'sql'],
    ['-- note\ncreate table a (id int);', 'sql'],
    ['SELECT u.id FROM users u JOIN orders o ON o.user_id = u.id', 'sql'],
    ['update users u set name = 1', 'sql'],
    ['select a from (select 1 as a) t', 'sql'],
    ['select a book from the shelf today', 'txt'],
    ['Select one from the list', 'txt'],
    ['Update me when you set off', 'txt'],
    ['name: app\nports:\n  - 80', 'yaml'],
    ['# settings\nname: app\nversion: 2', 'yaml'],
    ['openapi: 3.0.0\npaths:\n  /pets/{id}:\n    get: {}', 'yaml'],
    ['kind: Pod\ncommand:\n  - sh\n  - |\n    echo hi; exit', 'yaml'],
    ['Version: 1\nResources:\n  Site:\n    Type: Bucket', 'yaml'],
    ['Name: Ada\nPhone: 123', 'txt'],
    ['name,comment\nAda,use `x`\nBob,**bold**', 'csv'],
    ['# API\nKEY=1\n\n# Mail\nHOST=x', 'txt'],
    ['# Title\n\nText\n\n## Next', 'md'],
    ['\tfmt.Println(1)\n\treturn', 'txt'],
    ['try:\n    run()\nexcept:\n    stop()', 'txt'],
    ['color: red;\nmargin: 0;', 'txt'],
    ['# Title\n\n- one\n- two', 'md'],
    ['- milk\n- eggs', 'txt'],
    ['Hello, world', 'txt'],
    ['Dear Ada, hi\nBye', 'txt'],
];

console.assert(
    SAMPLES.every(([text, kind]) => textKind(text) === kind),
    'pasted text is recognized for what it holds',
);
