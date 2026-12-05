import { scanSql } from './sql';
import { escapeHtml } from './types';

interface Column {
    name: string;
    type: string;
    primary?: boolean;
    foreign?: boolean;
}
interface Reference {
    columns: string[];
    target: string;
}
interface Table {
    name: string;
    columns: Column[];
    references: Reference[];
    primary: string[];
}

const IDENTIFIER = /^(?:[\p{L}_$][\p{L}\p{N}_$]*|".+"|\x60.+\x60|\[.+\])$/u;
const unquote = (value: string) =>
    /^["\x60\[]/.test(value)
        ? value.slice(1, -1).replace(/""|\x60\x60|\]\]/g, (pair) => pair[0])
        : value;
const key = (value: string) => value.toLowerCase();

function tokenize(sql: string) {
    const tokens: string[] = [];
    scanSql(sql, (kind, piece) => {
        if (kind === 'quoted') tokens.push(piece);
        if (kind === 'code')
            for (const [token] of piece.matchAll(/[\p{L}\p{N}_$]+|[^\s]/gu)) tokens.push(token);
    });
    return tokens;
}

function qualified(tokens: string[], start: number) {
    const parts: string[] = [];
    let end = start;
    while (IDENTIFIER.test(tokens[end] ?? '')) {
        parts.push(unquote(tokens[end++]));
        if (tokens[end] !== '.') break;
        end++;
    }
    return { name: parts.join('.'), end };
}

function groups(tokens: string[], at: number) {
    let depth = 0;
    const parts: string[][] = [[]];
    for (let i = at + 1; i < tokens.length; i++) {
        const token = tokens[i];
        if (token === ')' && depth === 0) return { parts, end: i };
        if (token === ',' && depth === 0) {
            parts.push([]);
            continue;
        }
        if (token === '(') depth++;
        if (token === ')') depth--;
        parts[parts.length - 1].push(token);
    }
    throw new Error('A table definition or key is missing a closing parenthesis.');
}

const columnRules = new Set([
    'PRIMARY',
    'REFERENCES',
    'NOT',
    'NULL',
    'UNIQUE',
    'DEFAULT',
    'CHECK',
    'COLLATE',
    'CONSTRAINT',
    'GENERATED',
    'AUTO_INCREMENT',
    'IDENTITY',
    'ON',
    'COMMENT',
]);
const tableRules = new Set([
    'UNIQUE',
    'CHECK',
    'EXCLUDE',
    'KEY',
    'INDEX',
    'FULLTEXT',
    'SPATIAL',
    'LIKE',
]);

function topLevel(tokens: string[], predicate: (token: string) => boolean, start = 0) {
    let depth = 0;
    return tokens.findIndex((token, i) => {
        if (i < start) return false;
        if (token === ')') depth--;
        const match = depth === 0 && predicate(token.toUpperCase());
        if (token === '(') depth++;
        return match;
    });
}

function readTable(name: string, parts: string[][]): Table {
    const table: Table = { name, columns: [], primary: [], references: [] };
    for (const definition of parts) {
        if (!definition.length) continue;
        const tokens =
            definition[0].toUpperCase() === 'CONSTRAINT' ? definition.slice(2) : definition;
        const start = tokens[0]?.toUpperCase();
        if (start === 'PRIMARY' || start === 'FOREIGN') {
            const at = tokens.indexOf('(');
            if (at < 0) throw new Error('A table key is missing its column list.');
            const columns = groups(tokens, at).parts.map(([column]) => key(unquote(column ?? '')));
            if (start === 'PRIMARY') table.primary.push(...columns);
            const ref = topLevel(tokens, (token) => token === 'REFERENCES');
            if (ref >= 0) {
                const target = qualified(tokens, ref + 1).name;
                if (target) table.references.push({ columns, target });
            }
            continue;
        }
        if (!start || tableRules.has(start) || !IDENTIFIER.test(tokens[0])) continue;
        const name = unquote(tokens[0]);
        const rule = topLevel(tokens, (token) => columnRules.has(token), 1);
        const type = tokens
            .slice(1, rule < 0 ? undefined : rule)
            .map((token) => (token.startsWith("'") ? "'value'" : token))
            .join(' ')
            .replace(/\s+([(),\]])/g, '$1')
            .replace(/([([])\s+/g, '$1');
        if (!type) throw new Error('A column is missing its data type.');
        const primary = topLevel(tokens, (token) => token === 'PRIMARY', 1) >= 0;
        const ref = topLevel(tokens, (token) => token === 'REFERENCES', 1);
        table.columns.push({ name, type, primary });
        if (ref >= 0) {
            const target = qualified(tokens, ref + 1).name;
            if (target) table.references.push({ columns: [key(name)], target });
        }
    }
    for (const column of table.columns) {
        column.primary ||= table.primary.includes(key(column.name));
        column.foreign = table.references.some((ref) => ref.columns.includes(key(column.name)));
    }
    return table;
}

function readTables(sql: string) {
    const tokens = tokenize(sql);
    const tables: Table[] = [];
    const names = new Set<string>();
    let statementStart = true;
    for (let i = 0; i < tokens.length; i++) {
        if (tokens[i] === ';') {
            statementStart = true;
            continue;
        }
        if (!statementStart) continue;
        statementStart = false;
        if (tokens[i].toUpperCase() !== 'CREATE') continue;
        let at = i + 1;
        while (/^(?:GLOBAL|LOCAL|TEMP|TEMPORARY|UNLOGGED)$/i.test(tokens[at] ?? '')) at++;
        if (tokens[at]?.toUpperCase() !== 'TABLE') continue;
        at++;
        if (
            tokens
                .slice(at, at + 3)
                .join(' ')
                .toUpperCase() === 'IF NOT EXISTS'
        )
            at += 3;
        const { name, end } = qualified(tokens, at);
        if (!name || tokens[end] !== '(')
            throw new Error('Use CREATE TABLE name (column type, …) statements.');
        const body = groups(tokens, end);
        i = body.end;
        if (names.has(key(name))) throw new Error('The schema declares the same table twice.');
        names.add(key(name));
        const table = readTable(name, body.parts);
        tables.push(table);
        if (tables.length > 100 || table.columns.length > 100)
            throw new Error('Use at most 100 tables and 100 columns per table.');
    }
    if (!tables.length) throw new Error('Add at least one CREATE TABLE statement with columns.');
    return tables;
}

const symbol = (value: string, fallback: string) => {
    const safe = value.replace(/[^a-zA-Z0-9_]/g, '_');
    return /^[a-zA-Z_]/.test(safe) ? safe : fallback + safe;
};

const quote = (name: string) => '"' + name.replace(/"/g, '""') + '"';

/** Keep only the schema facts the diagram needs when saving or sharing it. */
function diagramInput(tables: Table[]) {
    const qualifiedName = (name: string) => name.split('.').map(quote).join('.');
    return tables
        .map((table) => {
            const columns = table.columns.map((column) => quote(column.name) + ' ' + column.type);
            const primary = table.columns
                .filter((column) => column.primary)
                .map((column) => quote(column.name));
            if (primary.length) columns.push('PRIMARY KEY (' + primary.join(', ') + ')');
            for (const reference of table.references) {
                const names = reference.columns.map((column) =>
                    quote(table.columns.find((item) => key(item.name) === column)?.name ?? column),
                );
                columns.push(
                    'FOREIGN KEY (' +
                        names.join(', ') +
                        ') REFERENCES ' +
                        qualifiedName(reference.target),
                );
            }
            return (
                'CREATE TABLE ' +
                qualifiedName(table.name) +
                ' (\n    ' +
                columns.join(',\n    ') +
                '\n);'
            );
        })
        .join('\n\n');
}

export function sqlDiagram(sql: string) {
    const tables = readTables(sql);
    const aliases = new Map<string, string>();
    const used = new Set<string>();
    const alias = (name: string) => {
        const existing = aliases.get(key(name));
        if (existing) return existing;
        const base = symbol(name, 'table_');
        let id = base;
        for (let suffix = 2; used.has(key(id)); suffix++) id = base + '_' + suffix;
        used.add(key(id));
        aliases.set(key(name), id);
        return id;
    };
    const blocks = tables.map((table) => {
        const id = alias(table.name);
        if (!table.columns.length) return '    ' + id;
        const columns = table.columns.map(({ name, type, primary, foreign }) => {
            const flags = [primary ? 'PK' : '', foreign ? 'FK' : ''].filter(Boolean).join(', ');
            return (
                '        ' +
                symbol(type, 'type_') +
                ' ' +
                symbol(name, 'column_') +
                (flags ? ' ' + flags : '')
            );
        });
        return ['    ' + id + ' {', ...columns, '    }'].join('\n');
    });
    const relations = tables.flatMap((table) =>
        table.references.map((ref) => {
            const schema = table.name.lastIndexOf('.');
            const relative = schema < 0 ? ref.target : table.name.slice(0, schema + 1) + ref.target;
            const target =
                !ref.target.includes('.') && aliases.has(key(relative)) ? relative : ref.target;
            return {
                source: alias(table.name),
                target: alias(target),
                label: ref.columns.join(', '),
            };
        }),
    );
    const lines = relations.map(
        ({ source, target, label }) =>
            '    ' +
            target +
            ' |o..o{ ' +
            source +
            ' : "' +
            label.replace(/[^a-zA-Z0-9_, ]/g, '_') +
            '"',
    );
    const entities = [...aliases.values()].map((id) => {
        const table = tables.find((item) => aliases.get(key(item.name)) === id);
        return { id, name: table?.name ?? id, columns: table?.columns ?? [] };
    });
    return {
        source: ['erDiagram', ...blocks, ...lines].join('\n'),
        input: diagramInput(tables),
        entities,
        relations,
    };
}

export type SqlDiagram = ReturnType<typeof sqlDiagram>;

export function diagramSvg({ entities, relations }: SqlDiagram) {
    const width = 238;
    const gap = 56;
    const columns = Math.min(3, entities.length);
    let y = 24;
    let rowHeight = 0;
    const positions = entities.map((entity, index) => {
        const col = index % columns;
        if (index && col === 0) {
            y += rowHeight + gap;
            rowHeight = 0;
        }
        const height = Math.max(38, 32 + entity.columns.length * 20);
        rowHeight = Math.max(rowHeight, height);
        return { ...entity, x: 24 + col * (width + gap), y, height };
    });
    const positionsById = new Map(positions.map((p) => [p.id, p]));
    const woven = relations.map(({ source, target, label }) => {
        const a = positionsById.get(source)!;
        const b = positionsById.get(target)!;
        const ay = a.y + 16;
        const by = b.y + 16;
        const ax = a.x <= b.x ? a.x + width : a.x;
        const bx = a.x < b.x ? b.x : b.x + width;
        const mid = ax === bx ? ax + 22 : (ax + bx) / 2;
        const line =
            a === b
                ? 'M ' + ax + ' ' + ay + ' h 22 v 15 h -22'
                : 'M ' + ax + ' ' + ay + ' H ' + mid + ' V ' + by + ' H ' + bx;
        return (
            '<path d="' +
            line +
            '" fill="none" stroke="#6862c4" stroke-width="2"><title>' +
            escapeHtml(a.name + ' → ' + b.name + ' (' + label + ')') +
            '</title></path>'
        );
    });
    const clipped = (text: string, length: number) =>
        escapeHtml(text.length > length ? text.slice(0, length - 1) + '…' : text);
    const nodes = positions.map(
        ({ name, x, y: top, height, columns: fields }) =>
            '<g transform="translate(' +
            x +
            ' ' +
            top +
            ')"><title>' +
            escapeHtml(name) +
            '</title>' +
            '<rect width="' +
            width +
            '" height="' +
            height +
            '" rx="8" fill="#fff" stroke="#cbd5e1"/>' +
            '<rect x="1" y="1" width="' +
            (width - 2) +
            '" height="28" rx="7" fill="#eeecff"/>' +
            '<text x="10" y="20" font-weight="bold">' +
            clipped(name, 30) +
            '</text>' +
            fields
                .map((field, i) => {
                    const flags = [field.primary ? 'PK' : '', field.foreign ? 'FK' : '']
                        .filter(Boolean)
                        .join('/');
                    const text = field.name + '  ' + field.type;
                    return (
                        '<text x="10" y="' +
                        (44 + i * 20) +
                        '"><title>' +
                        escapeHtml(text) +
                        '</title>' +
                        clipped(text, flags ? 23 : 30) +
                        '</text>' +
                        (flags
                            ? '<text x="228" y="' +
                              (44 + i * 20) +
                              '" text-anchor="end" fill="#5851a6">' +
                              flags +
                              '</text>'
                            : '')
                    );
                })
                .join('') +
            '</g>',
    );
    const w = columns * width + (columns - 1) * gap + 48;
    const h = y + rowHeight + 24;
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        w +
        '" height="' +
        h +
        '" viewBox="0 0 ' +
        w +
        ' ' +
        h +
        '" role="img" aria-label="Entity relationship diagram"><rect width="100%" height="100%" fill="#f8fafc"/>' +
        '<g fill="#172033" font-family="monospace" font-size="12">' +
        woven.join('') +
        nodes.join('') +
        '</g></svg>'
    );
}
