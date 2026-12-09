import {
    type Change,
    type InspectReport,
    type Json,
    type Language,
    type ParseError,
    diffJson,
    escapeAsJsonString,
    formatBytes,
    formatJson,
    fromTOON,
    generateSchema,
    inspectJson,
    minifyJson,
    parseJson,
    toCSV,
    toTable,
    toTOON,
    toTypeScript,
    formatJs,
    minifyJs,
    parseJs,
    toCode,
    CODE_FILE,
    codeLanguage,
    toXML,
    toYAML,
    unescapeJsonString,
    formatXml,
    minifyXml,
    parseXml,
    xmlStats,
    xmlToJson,
    type XmlDocument,
    type XmlStats,
    formatYaml,
    jsonToYaml,
    parseYaml,
    parseToml,
    formatToml,
    jsonToToml,
    countNulls,
    type TomlTable,
    parseEnv,
    formatEnv,
    jsonToEnv,
    envIssues,
    type EnvItem,
    type EnvEntry,
    type YamlDocument,
    csvStats,
    type CsvDelimiterOption,
    type CsvStats,
    type CsvTable,
    DELIMITER_NAMES,
    formatCsv,
    parseCsv,
    writeCsv,
    diffLines,
    escapeSqlString,
    formatSql,
    markdownStats,
    minifySql,
    parseSql,
    parseCss,
    formatCss,
    minifyCss,
    formatHtml,
    minifyHtml,
    checkHtml,
    type HtmlReport,
    convertCase,
    cleanText,
    type SqlDialect,
    unescapeSqlString,
} from '../engine';
import { cleanAiText } from '../engine/ai-text';
import { flattenJson, unflattenJson } from '@/features/data-tools/json-paths';
import { jsonToInsert } from '@/features/data-tools/sql-insert';
import { escapeHtml } from '../engine/types';
import {
    formatMarkdown,
    htmlToMarkdown,
    markdownLinks,
    markdownToc,
    safeMarkdownHtml,
} from '../engine/markdown-tools';
import { isTextOperation, textOperations } from '../engine/text-operations';
import { diagramSvg, sqlDiagram } from '../engine/sql-diagram';
import { queryJsonPath } from '../engine/jsonpath';
import type { LineCounter } from 'yaml';

import {
    artCards,
    artStyles,
    base64Decode,
    base64Encode,
    type Card,
    decodeArt,
    decodeFancy,
    decodeLeet,
    describeChar,
    fancyCards,
    fancyChart,
    htmlDecode,
    htmlEncode,
    leetCards,
    leetChart,
    type MediaInfo,
    mediaInfo,
    searchUnicode,
    type UnicodeEntry,
    urlDecode,
    urlEncode,
} from '../engine/encode';
import type { TaskOptions } from './options';
import { type InputKind, TASKS, type TaskId } from './registry';

// ---------- Input ----------
export type ReadResult =
    | { status: 'empty'; kind: InputKind }
    | { status: 'error'; kind: InputKind; error: ParseError }
    | {
          status: 'ok';
          kind: InputKind;
          value?: Json;
          text: string;
          /** XML input: the parsed document. */ xml?: XmlDocument;
          /** CSV input: the rows as read. */ csv?: CsvTable;
          /** YAML input: the document and its line positions. */ yaml?: {
              doc: YamlDocument;
              lines: LineCounter;
          };
          /** TOML input: the document (dates kept as dates). */ toml?: TomlTable;
          /** .env input: its lines and entries. */ env?: { items: EnvItem[]; entries: EnvEntry[] };
      };

const byteSize = (s: string) => new TextEncoder().encode(s).length;
export const linesLabel = (t: string) => {
    const n = t.split('\n').length;
    return `${n} line${n === 1 ? '' : 's'}`;
};
export const sizeLabel = (t: string) => (t ? `${linesLabel(t)} · ${formatBytes(byteSize(t))}` : '');

/** Inputs taken as they are (the task checks them). */
const TEXT_KINDS = new Set<InputKind>([
    'text',
    'sql-ddl',
    'markdown',
    'html',
    'javascript',
    'base64',
    'file',
    'url-encoded',
    'html-encoded',
    'fancy',
    'leet',
    'art',
    'search',
]);

/** How to read languages that need a setting: CSV's delimiter, SQL's dialect. */
export interface ReadSettings {
    csvDelimiter?: CsvDelimiterOption;
    csvStrict?: boolean;
    sqlDialect?: SqlDialect;
    preserveWhitespace?: boolean;
}

/** Read the editor text the way the task expects it (JSON, XML, YAML, CSV, SQL, Markdown, TOON or text). */
export function readInput(text: string, kind: InputKind, settings: ReadSettings = {}): ReadResult {
    if (!(settings.preserveWhitespace ? text : text.trim())) return { status: 'empty', kind };
    if (TEXT_KINDS.has(kind)) return { status: 'ok', kind, text };
    if (kind === 'sql') {
        const r = parseSql(text, settings.sqlDialect);
        if (r.ok) return { status: 'ok', kind, text };
        if (r.empty) return { status: 'empty', kind };
        return { status: 'error', kind, error: r.error };
    }
    if (kind === 'js-strict') {
        const r = parseJs(text);
        if (r.ok) return { status: 'ok', kind, text };
        return { status: 'error', kind, error: r.error };
    }
    if (kind === 'css') {
        const r = parseCss(text);
        if (r.ok) return { status: 'ok', kind, text };
        if (r.empty) return { status: 'empty', kind };
        return { status: 'error', kind, error: r.error };
    }
    if (kind === 'csv') {
        const r = parseCsv(text, settings.csvDelimiter ?? 'auto', { strict: settings.csvStrict });
        if (r.ok) return { status: 'ok', kind, text, value: r.value, csv: r.table };
        if (r.empty) return { status: 'empty', kind };
        return { status: 'error', kind, error: r.error };
    }
    if (kind === 'yaml') {
        const r = parseYaml(text);
        if (r.ok)
            return {
                status: 'ok',
                kind,
                text,
                value: r.value,
                yaml: { doc: r.doc, lines: r.lines },
            };
        if (r.empty) return { status: 'empty', kind };
        return { status: 'error', kind, error: r.error };
    }
    if (kind === 'toml') {
        const r = parseToml(text);
        if (r.ok) return { status: 'ok', kind, text, value: r.value, toml: r.table };
        if (r.empty) return { status: 'empty', kind };
        return { status: 'error', kind, error: r.error };
    }
    if (kind === 'env') {
        const r = parseEnv(text);
        if (r.ok)
            return {
                status: 'ok',
                kind,
                text,
                value: r.value,
                env: { items: r.items, entries: r.entries },
            };
        if (r.empty) return { status: 'empty', kind };
        return { status: 'error', kind, error: r.error };
    }
    if (kind === 'xml') {
        const r = parseXml(text);
        if (r.ok) return { status: 'ok', kind, text, xml: r.doc, value: xmlToJson(r.doc) };
        if (r.empty) return { status: 'empty', kind };
        return { status: 'error', kind, error: r.error };
    }
    if (kind === 'toon') {
        try {
            return { status: 'ok', kind, text, value: fromTOON(text) };
        } catch (e) {
            const msg = (e as Error).message;
            const line = Number(msg.match(/Line (\d+)/)?.[1] ?? 1);
            return {
                status: 'error',
                kind,
                error: {
                    line,
                    col: 1,
                    message: msg.replace(/^Line \d+: /, ''),
                    hint: 'Each line should look like key: value. Lists look like tags[2]: a,b.',
                },
            };
        }
    }
    const r = parseJson(text);
    if (r.ok) return { status: 'ok', kind, text, value: r.value };
    if (r.empty) return { status: 'empty', kind };
    return { status: 'error', kind, error: r.error };
}

// ---------- Result model (rendered by components/result/*) ----------
export type ResultView =
    | { kind: 'code'; text: string; language: Language; wrap?: boolean }
    | {
          kind: 'validate';
          report: InspectReport;
          /** "YAML"… (default JSON; JSON also offers the schema check). */ noun?: string;
      }
    | { kind: 'inspect'; report: InspectReport }
    | { kind: 'tree'; value: Json }
    | {
          kind: 'table';
          cols: string[];
          rows: Record<string, Json | undefined>[];
          /** CSV Table view: row numbers and a note about the source. */
          numbered?: boolean;
          note?: string;
          empty?: string;
      }
    | { kind: 'schema-check'; value: Json }
    | {
          kind: 'compare';
          changes: Change[];
          a: Json;
          b: Json;
          /** Side by side shows these texts (e.g. formatted XML) instead of a and b as JSON. */
          sides?: { a: string; b: string; language: Language };
          /** Line compares (SQL, Markdown): the editor line of each difference in A and B. */
          lines?: { a: Map<string, number>; b: Map<string, number> };
      }
    | { kind: 'html-preview'; html: string }
    | { kind: 'sql-diagram'; svg: string; tables: number; relations: number }
    /** Named results with their own Copy: every style of Fancy / Leet / Text art, charts. */
    | { kind: 'cards'; cards: Card[]; layout: 'list' | 'grid'; empty: string }
    | { kind: 'unicode'; entries: UnicodeEntry[]; empty: string }
    | { kind: 'emoji'; query: string; category: string; tone: string }
    /** A file inside Base64: preview, facts, and (From file) the Base64 to copy. */
    | { kind: 'media'; info: MediaInfo; code?: string }
    | { kind: 'xml-validate'; stats: XmlStats; size: string }
    | { kind: 'js-validate'; lines: number; chars: number; size: string }
    | { kind: 'csv-validate'; stats: CsvStats; size: string }
    | { kind: 'html-validate'; report: HtmlReport; size: string };

export interface TaskResult {
    view: ResultView;
    /** Text Copy and Download use; null when there's nothing to copy. */
    copy: string | null;
    filename: string;
    mime: string;
    meta?: string;
    /** A short highlighted part of the meta line ("62% smaller"). */
    metaStrong?: string;
    /** A derived input that preserves the result when reopened from a saved item or link. */
    keptInput?: string;
    /** Download saves this file instead of the copy text (Base64 → file). */
    file?: { dataUrl: string; mime: string };
    /** The document fragment used by the browser's Print to PDF dialog. */
    printHtml?: string;
    plainPdf?: boolean;
    /** Markdown the Word download formats into a .docx (Markdown to Word). */
    wordMarkdown?: string;
}

const code = (
    text: string,
    language: Language,
    filename: string,
    mime = 'application/json',
    extra: Partial<TaskResult> = {},
): TaskResult => ({
    view: { kind: 'code', text, language },
    copy: text,
    filename,
    mime,
    meta: linesLabel(text),
    ...extra,
});

/** Turn valid input into the result for a task. Throws a friendly Error when the data can't be used. */
export function runTask(
    task: TaskId,
    input: Extract<ReadResult, { status: 'ok' }>,
    options: TaskOptions,
    inputB?: Extract<ReadResult, { status: 'ok' }>,
): TaskResult {
    if (isTextOperation(task)) {
        const result = textOperations[task].run(input.text, options.textSettings);
        if (result === '')
            return {
                view: {
                    kind: 'cards',
                    cards: [],
                    layout: 'list',
                    empty: 'No text remains after applying this task.',
                },
                copy: null,
                filename: 'result.txt',
                mime: 'text/plain',
            };
        if (typeof result === 'string') return code(result, 'text', 'result.txt', 'text/plain');
        const { columns: cols, rows, empty } = result;
        const single = cols.length === 1;
        const copy = single
            ? rows.map((row) => row[cols[0]]).join('\n')
            : writeCsv(
                  cols,
                  rows.map((row) => cols.map((col) => String(row[col]))),
                  '\t',
              );
        return {
            view: { kind: 'table', cols, rows, empty, numbered: single, note: '' },
            copy: rows.length ? copy : null,
            filename: single ? 'matches.txt' : 'report.tsv',
            mime: single ? 'text/plain' : 'text/tab-separated-values',
            meta: `${rows.length} result${rows.length === 1 ? '' : 's'}`,
        };
    }
    const v = input.value as Json;
    const doc = input.xml as XmlDocument;
    switch (task) {
        case 'json-sort-keys':
            return code(
                formatJson(v, options.indent, true),
                'json',
                'sorted.json',
                'application/json',
            );
        case 'json-flatten':
            return code(
                formatJson(flattenJson(v), options.indent),
                'json',
                'flattened.json',
                'application/json',
            );
        case 'json-unflatten':
            return code(
                formatJson(unflattenJson(v), options.indent),
                'json',
                'nested.json',
                'application/json',
            );
        case 'json-to-sql':
            return code(jsonToInsert(v, options.insert), 'sql', 'inserts.sql', 'application/sql');
        case 'format': {
            const s = formatJson(v, options.indent, options.sortKeys);
            return code(s, 'json', 'formatted.json', 'application/json', { meta: sizeLabel(s) });
        }
        case 'minify': {
            const s = minifyJson(v);
            const before = byteSize(input.text);
            const after = byteSize(s);
            const pct = before ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;
            return {
                view: { kind: 'code', text: s, language: 'json', wrap: true },
                copy: s,
                filename: 'minified.json',
                mime: 'application/json',
                meta: `${formatBytes(before)} → ${formatBytes(after)} · `,
                metaStrong: `${pct}% smaller`,
            };
        }
        case 'validate':
            return {
                view: { kind: 'validate', report: inspectJson(v, input.text) },
                copy: null,
                filename: 'data.json',
                mime: 'application/json',
                meta: 'Checked just now',
            };
        case 'schema':
            if (options.schemaMode === 'generate')
                return code(
                    JSON.stringify(generateSchema(v), null, 2),
                    'json',
                    'schema.json',
                    'application/json',
                    { meta: 'JSON Schema draft-07' },
                );
            return {
                view: { kind: 'schema-check', value: v },
                copy: null,
                filename: 'schema.json',
                mime: 'application/json',
            };
        case 'tree':
            return {
                view: { kind: 'tree', value: v },
                copy: formatJson(v, 2),
                filename: 'data.json',
                mime: 'application/json',
                meta: 'Click a row to open or close it',
            };
        case 'inspect': {
            const report = inspectJson(v, input.text);
            return {
                view: { kind: 'inspect', report },
                copy: report.paths.map((p) => p.path).join('\n'),
                filename: 'paths.txt',
                mime: 'text/plain',
                meta: `${report.paths.length} paths`,
            };
        }
        case 'json-query': {
            const matches = queryJsonPath(v, options.jsonPath.trim() || '$');
            // Cards for what is shown; Copy and Download keep every match
            const shown = matches.slice(0, 300);
            const n = matches.length;
            return {
                view: {
                    kind: 'cards',
                    cards: shown.map((m, i) => ({
                        id: `${i}`,
                        name: m.path,
                        group:
                            m.value === null
                                ? 'null'
                                : Array.isArray(m.value)
                                  ? 'array'
                                  : typeof m.value,
                        text: JSON.stringify(m.value, null, 2),
                    })),
                    layout: 'list',
                    empty: 'Nothing matches this query. Check the names (they are case-sensitive), or try $..name to search at any depth.',
                },
                copy: n
                    ? JSON.stringify(
                          matches.map((m) => m.value),
                          null,
                          2,
                      )
                    : null,
                filename: 'matches.json',
                mime: 'application/json',
                meta: `${n} match${n === 1 ? '' : 'es'}${n > shown.length ? ` · showing the first ${shown.length}` : ''}`,
            };
        }
        case 'typescript': {
            const s = toTypeScript(v, options.rootName);
            return code(s, 'typescript', `${options.rootName || 'Root'}.ts`, 'text/plain', {
                meta: `${(s.match(/interface /g) ?? []).length} interface(s)`,
            });
        }
        case 'json-code': {
            const lang = options.codeLanguage ?? 'go';
            const root = options.rootName || 'Root';
            const { code: s, types } = toCode(v, lang, root, options);
            return code(s, codeLanguage(lang), CODE_FILE[lang](root), 'text/plain', {
                meta: `${types} type${types === 1 ? '' : 's'}`,
            });
        }
        case 'yaml':
            return code(toYAML(v), 'yaml', 'data.yaml', 'text/yaml');
        case 'csv': {
            const { cols, rows } = toTable(v);
            return {
                view: { kind: 'table', cols, rows },
                copy: toCSV(v),
                filename: 'data.csv',
                mime: 'text/csv',
                meta: `${rows.length} rows · ${cols.length} columns`,
            };
        }
        case 'xml':
            return code(toXML(v), 'xml', 'data.xml', 'application/xml');
        case 'toon': {
            const s = toTOON(v);
            const saved = Math.round((1 - s.length / minifyJson(v).length) * 100);
            return code(
                s,
                'toon',
                'data.toon',
                'text/plain',
                saved > 0
                    ? { meta: '', metaStrong: `${saved}% fewer characters than minified JSON` }
                    : { meta: 'Same size as JSON' },
            );
        }
        case 'escape': {
            const s = escapeAsJsonString(input.text);
            return {
                view: { kind: 'code', text: s, language: 'string', wrap: true },
                copy: s,
                filename: 'escaped.txt',
                mime: 'text/plain',
                meta: 'Ready to paste inside JSON',
            };
        }
        case 'unescape': {
            let out: string;
            try {
                out = unescapeJsonString(input.text);
            } catch {
                throw new Error(
                    'This doesn’t look like an escaped string. Check for an unescaped " or a lone backslash.',
                );
            }
            return {
                view: { kind: 'code', text: out, language: 'text', wrap: true },
                copy: out,
                filename: 'text.txt',
                mime: 'text/plain',
                meta: `${out.length} characters`,
            };
        }
        case 'from-toon':
            return code(formatJson(v, 2), 'json', 'data.json');
        case 'compare': {
            const b = inputB?.value as Json;
            const changes = diffJson(v, b, {
                ignoreOrder: options.compare.ignoreOrder,
                ignoreCase: options.compare.ignoreCase,
            });
            return {
                view: { kind: 'compare', changes, a: v, b },
                copy: compareReport(changes),
                filename: 'differences.txt',
                mime: 'text/plain',
                meta: `${changes.length} difference${changes.length === 1 ? '' : 's'}`,
            };
        }
        // ---------- Base64 ----------
        case 'b64-encode': {
            const s = base64Encode(input.text, options.b64UrlSafe);
            return {
                view: { kind: 'code', text: s, language: 'text', wrap: true },
                copy: s,
                filename: 'encoded.txt',
                mime: 'text/plain',
                meta: `${formatBytes(byteSize(input.text))} → ${formatBytes(s.length)}`,
            };
        }
        case 'b64-decode': {
            const s = base64Decode(input.text);
            return code(s, 'text', 'decoded.txt', 'text/plain', { meta: sizeLabel(s) });
        }
        case 'b64-from-file':
        case 'b64-to-file': {
            const info = mediaInfo(input.text);
            const toFile = task === 'b64-to-file';
            const out = options.b64Output === 'dataurl' ? info.dataUrl : info.base64;
            return {
                view: { kind: 'media', info, code: toFile ? undefined : out },
                copy: toFile ? info.base64 : out,
                filename: toFile ? `file.${info.extension}` : 'base64.txt',
                mime: toFile ? info.mime : 'text/plain',
                meta: `${info.mime} · ${formatBytes(info.bytes)}`,
                file: toFile ? { dataUrl: info.dataUrl, mime: info.mime } : undefined,
            };
        }
        // ---------- URL and HTML entities ----------
        case 'url-encode':
        case 'html-encode': {
            const s =
                task === 'url-encode'
                    ? urlEncode(input.text, options.urlMode)
                    : htmlEncode(input.text, options.entityMode);
            return {
                view: { kind: 'code', text: s, language: 'text', wrap: true },
                copy: s,
                filename: task === 'url-encode' ? 'encoded.txt' : 'encoded.html',
                mime: 'text/plain',
                meta: `${s.length} characters`,
            };
        }
        case 'url-decode':
        case 'html-decode': {
            const s = task === 'url-decode' ? urlDecode(input.text) : htmlDecode(input.text);
            return {
                view: { kind: 'code', text: s, language: 'text', wrap: true },
                copy: s,
                filename: 'decoded.txt',
                mime: 'text/plain',
                meta: `${s.length} characters`,
            };
        }
        // ---------- Unicode and emoji ----------
        case 'uni-lookup':
        case 'uni-inspect': {
            const all =
                task === 'uni-lookup'
                    ? searchUnicode(input.text)
                    : Array.from(input.text).map(describeChar);
            const group = options.group ?? 'all';
            const entries =
                task === 'uni-lookup' && group !== 'all'
                    ? all.filter((e) => e.category === group)
                    : all;
            return {
                view: {
                    kind: 'unicode',
                    entries,
                    empty: 'No character matches. Try a name (“arrow”), the character itself, or a code like U+2192.',
                },
                copy: entries.map((e) => e.char).join('') || null,
                filename: 'characters.txt',
                mime: 'text/plain',
                meta: `${entries.length} character${entries.length === 1 ? '' : 's'}`,
            };
        }
        case 'emoji-browse':
            return {
                view: {
                    kind: 'emoji',
                    query: input.text.trim(),
                    category: options.group ?? 'all',
                    tone: options.skinTone ?? 'default',
                },
                copy: null,
                filename: 'emoji.txt',
                mime: 'text/plain',
                meta: 'Click an emoji to copy it',
            };
        // ---------- Fancy text, Leet text, Text art ----------
        case 'fancy-generate': {
            const cards = fancyCards(input.text, options.group ?? 'all');
            return {
                view: { kind: 'cards', cards, layout: 'list', empty: 'No style in this group.' },
                copy: cards.map((c) => `${c.name}\n${c.text}`).join('\n\n') || null,
                filename: 'fancy-text.txt',
                mime: 'text/plain',
                meta: `${cards.length} style${cards.length === 1 ? '' : 's'}`,
            };
        }
        case 'leet-encode': {
            const cards = leetCards(input.text, options.group ?? 'all');
            return {
                view: { kind: 'cards', cards, layout: 'list', empty: 'No style in this group.' },
                copy: cards.map((c) => `${c.name}\n${c.text}`).join('\n\n') || null,
                filename: 'leet-text.txt',
                mime: 'text/plain',
                meta: `${cards.length} style${cards.length === 1 ? '' : 's'}`,
            };
        }
        case 'art-generate': {
            const cards = artCards(input.text, options.group ?? 'all');
            return {
                view: { kind: 'cards', cards, layout: 'list', empty: 'No style in this group.' },
                copy: cards.map((c) => `${c.name}\n${c.text}`).join('\n\n') || null,
                filename: 'text-art.txt',
                mime: 'text/plain',
                meta: `${cards.length} style${cards.length === 1 ? '' : 's'}`,
            };
        }
        case 'fancy-chars': {
            const cards = fancyChart(input.text, options.group ?? 'all');
            return {
                view: {
                    kind: 'cards',
                    cards,
                    layout: 'grid',
                    empty: 'No style matches your search.',
                },
                copy: cards.map((c) => `${c.name}\n${c.text}`).join('\n\n') || null,
                filename: 'fancy-characters.txt',
                mime: 'text/plain',
                meta: `${cards.length} style${cards.length === 1 ? '' : 's'}`,
            };
        }
        case 'leet-chars': {
            const cards = leetChart(input.text, options.group ?? 'all');
            return {
                view: {
                    kind: 'cards',
                    cards,
                    layout: 'grid',
                    empty: 'No level matches your search.',
                },
                copy: cards.map((c) => `${c.name}\n${c.text}`).join('\n\n') || null,
                filename: 'leet-characters.txt',
                mime: 'text/plain',
                meta: `${cards.length} style${cards.length === 1 ? '' : 's'}`,
            };
        }
        case 'art-styles': {
            const cards = artStyles(input.text, options.group ?? 'all');
            return {
                view: {
                    kind: 'cards',
                    cards,
                    layout: 'grid',
                    empty: 'No style matches your search.',
                },
                copy: cards.map((c) => `${c.name}\n${c.text}`).join('\n\n') || null,
                filename: 'text-art-styles.txt',
                mime: 'text/plain',
                meta: `${cards.length} style${cards.length === 1 ? '' : 's'}`,
            };
        }
        case 'fancy-decode': {
            const r = decodeFancy(input.text);
            return code(r.text, 'text', 'decoded.txt', 'text/plain', {
                meta: r.found
                    ? `Detected: ${r.found} · ${Math.round(Math.min(1, r.confidence) * 100)}% sure`
                    : 'No fancy style found — shown as is',
            });
        }
        case 'leet-decode': {
            const r = decodeLeet(input.text);
            return code(r.text, 'text', 'decoded.txt', 'text/plain', {
                meta: r.found
                    ? `Detected: ${r.found} · ${Math.round(Math.min(1, r.confidence) * 100)}% sure`
                    : 'No leet style found — shown as is',
            });
        }
        case 'art-decode': {
            const r = decodeArt(input.text);
            return code(r.text, 'text', 'decoded.txt', 'text/plain', {
                meta: r.found
                    ? `Detected: ${r.found} · ${Math.round(Math.min(1, r.confidence) * 100)}% sure`
                    : 'No text art style found — shown as is',
            });
        }

        // ---------- SQL ----------
        case 'sql-diagram': {
            if (input.text.length > 1_000_000) throw new Error('Use at most 1,000,000 characters.');
            const diagram = sqlDiagram(input.text);
            return {
                view: {
                    kind: 'sql-diagram',
                    svg: diagramSvg(diagram),
                    tables: diagram.entities.length,
                    relations: diagram.relations.length,
                },
                copy: diagram.source,
                filename: 'schema.mmd',
                keptInput: diagram.input,
                mime: 'text/plain',
                meta: `${diagram.entities.length} tables · ${diagram.relations.length} foreign ${diagram.relations.length === 1 ? 'key' : 'keys'}`,
            };
        }
        case 'sql-format': {
            const s = formatSql(input.text, {
                dialect: options.sqlDialect,
                keywordCase: options.keywordCase,
            });
            return code(s, 'sql', 'formatted.sql', 'application/sql', { meta: sizeLabel(s) });
        }
        case 'sql-minify': {
            const s = minifySql(input.text);
            const before = byteSize(input.text);
            const after = byteSize(s);
            const pct = before ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;
            return {
                view: { kind: 'code', text: s, language: 'sql', wrap: true },
                copy: s,
                filename: 'minified.sql',
                mime: 'application/sql',
                meta: `${formatBytes(before)} → ${formatBytes(after)} · `,
                metaStrong: `${pct}% smaller`,
            };
        }
        case 'sql-escape':
        case 'sql-unescape': {
            const s =
                task === 'sql-escape' ? escapeSqlString(input.text) : unescapeSqlString(input.text);
            return {
                view: {
                    kind: 'code',
                    text: s,
                    language: task === 'sql-escape' ? 'string' : 'text',
                    wrap: true,
                },
                copy: s,
                filename: 'text.txt',
                mime: 'text/plain',
                meta:
                    task === 'sql-escape'
                        ? "Ready to paste between '…' in SQL"
                        : `${s.length} characters`,
            };
        }
        case 'sql-compare': {
            const { changes, linesA, linesB } = diffLines(input.text, inputB?.text ?? '', {
                ignoreCase: options.compare.ignoreCase,
                ignoreSpace: options.compare.ignoreSpace,
            });
            return {
                view: {
                    kind: 'compare',
                    changes,
                    a: input.text,
                    b: inputB?.text ?? '',
                    sides: {
                        a: input.text.trimEnd(),
                        b: (inputB?.text ?? '').trimEnd(),
                        language: 'sql',
                    },
                    lines: { a: linesA, b: linesB },
                },
                copy: compareReport(changes),
                filename: 'differences.txt',
                mime: 'text/plain',
                meta: `${changes.length} difference${changes.length === 1 ? '' : 's'}`,
            };
        }

        // ---------- CSS ----------
        case 'css-format': {
            const s = formatCss(input.text, options.indent);
            return code(s, 'css', 'formatted.css', 'text/css', { meta: sizeLabel(s) });
        }
        case 'css-minify':
        case 'html-minify': {
            const css = task === 'css-minify';
            const s = css ? minifyCss(input.text) : minifyHtml(input.text);
            const before = byteSize(input.text);
            const after = byteSize(s);
            const pct = before ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;
            return {
                view: { kind: 'code', text: s, language: css ? 'css' : 'html', wrap: true },
                copy: s,
                filename: css ? 'minified.css' : 'minified.html',
                mime: css ? 'text/css' : 'text/html',
                meta: `${formatBytes(before)} → ${formatBytes(after)} · `,
                metaStrong: `${pct}% smaller`,
            };
        }

        // ---------- JavaScript ----------
        case 'js-format': {
            const s = formatJs(input.text, options.indent);
            return code(s, 'javascript', 'formatted.js', 'text/javascript', { meta: sizeLabel(s) });
        }
        case 'js-minify': {
            const s = minifyJs(input.text);
            const before = byteSize(input.text);
            const after = byteSize(s);
            const pct = before ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;
            return {
                view: { kind: 'code', text: s, language: 'javascript', wrap: true },
                copy: s,
                filename: 'minified.js',
                mime: 'text/javascript',
                meta: `${formatBytes(before)} → ${formatBytes(after)} · `,
                metaStrong: `${pct}% smaller`,
            };
        }
        case 'js-validate':
            return {
                view: {
                    kind: 'js-validate',
                    lines: input.text.split('\n').length,
                    chars: input.text.length,
                    size: formatBytes(byteSize(input.text)),
                },
                copy: null,
                filename: 'script.js',
                mime: 'text/javascript',
                meta: 'Checked just now',
            };

        // ---------- HTML ----------
        case 'html-format': {
            const s = formatHtml(input.text, options.indent);
            return code(s, 'html', 'formatted.html', 'text/html', { meta: sizeLabel(s) });
        }
        case 'html-validate': {
            const report = checkHtml(input.text);
            const errors = report.issues.filter((i) => i.severity === 'error').length;
            const warnings = report.issues.length - errors;
            return {
                view: { kind: 'html-validate', report, size: formatBytes(byteSize(input.text)) },
                copy: report.issues.length
                    ? report.issues
                          .map(
                              (i) =>
                                  `Line ${i.line}:${i.col} ${i.severity}: ${i.message}. ${i.hint}.`,
                          )
                          .join('\n')
                    : null,
                filename: 'html-check.txt',
                mime: 'text/plain',
                meta: report.issues.length
                    ? `${errors} error${errors === 1 ? '' : 's'} · ${warnings} warning${warnings === 1 ? '' : 's'}`
                    : 'Checked just now',
            };
        }

        // ---------- Text tools ----------
        case 'text-case': {
            const s = convertCase(input.text, options.textCase);
            return code(s, 'text', 'text.txt', 'text/plain', { meta: sizeLabel(s) });
        }
        case 'text-ai-clean': {
            const text = cleanAiText(input.text, options.aiClean);
            return code(text, 'text', 'cleaned.txt', 'text/plain', { meta: sizeLabel(text) });
        }
        case 'text-clean': {
            const s = cleanText(input.text, options.textClean);
            const before = input.text.split('\n').length;
            const after = s ? s.split('\n').length : 0;
            return code(s, 'text', 'cleaned.txt', 'text/plain', {
                meta:
                    before === after
                        ? sizeLabel(s)
                        : `${before} → ${after} line${after === 1 ? '' : 's'}`,
            });
        }

        // ---------- Line compares: CSS, HTML, text ----------
        case 'css-compare':
        case 'js-compare':
        case 'html-compare':
        case 'text-diff': {
            const { changes, linesA, linesB } = diffLines(input.text, inputB?.text ?? '', {
                ignoreCase: options.compare.ignoreCase,
                ignoreSpace: options.compare.ignoreSpace,
            });
            return {
                view: {
                    kind: 'compare',
                    changes,
                    a: input.text,
                    b: inputB?.text ?? '',
                    sides: {
                        a: input.text.trimEnd(),
                        b: (inputB?.text ?? '').trimEnd(),
                        language:
                            task === 'css-compare'
                                ? 'css'
                                : task === 'js-compare'
                                  ? 'javascript'
                                  : task === 'html-compare'
                                    ? 'html'
                                    : 'text',
                    },
                    lines: { a: linesA, b: linesB },
                },
                copy: compareReport(changes),
                filename: 'differences.txt',
                mime: 'text/plain',
                meta: `${changes.length} difference${changes.length === 1 ? '' : 's'}`,
            };
        }

        // ---------- Markdown ----------
        case 'text-to-pdf':
        case 'md-to-pdf': {
            const html =
                task === 'md-to-pdf'
                    ? safeMarkdownHtml(input.text)
                    : '<div style="white-space:pre-wrap;overflow-wrap:anywhere">' +
                      escapeHtml(input.text) +
                      '</div>';
            return {
                view: { kind: 'html-preview', html },
                copy: input.text,
                filename: 'document.pdf',
                mime: 'application/pdf',
                printHtml: html,
                plainPdf: task === 'text-to-pdf',
            };
        }
        case 'md-to-word': {
            const html = safeMarkdownHtml(input.text);
            return {
                view: { kind: 'html-preview', html },
                copy: input.text,
                filename: 'document.docx',
                mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                printHtml: html,
                wordMarkdown: input.text,
            };
        }
        case 'md-preview': {
            const st = markdownStats(input.text);
            const html = safeMarkdownHtml(input.text);
            return {
                view: { kind: 'html-preview', html },
                copy: html,
                filename: 'document.html',
                mime: 'text/html',
                meta: `${st.words} words · ${st.chars} characters · ${linesLabel(input.text)} · ${st.minutes} min read`,
            };
        }
        case 'md-to-html': {
            const s = safeMarkdownHtml(input.text);
            return code(s, 'html', 'document.html', 'text/html', { meta: sizeLabel(s) });
        }
        case 'md-from-html':
            return code(htmlToMarkdown(input.text), 'markdown', 'document.md', 'text/markdown');
        case 'md-format':
            return code(formatMarkdown(input.text), 'markdown', 'formatted.md', 'text/markdown');
        case 'md-toc': {
            const toc = markdownToc(input.text);
            if (!toc)
                return {
                    view: {
                        kind: 'table',
                        cols: ['Heading'],
                        rows: [],
                        empty: 'Add headings using # or ## to build a table of contents.',
                    },
                    copy: null,
                    filename: 'contents.md',
                    mime: 'text/markdown',
                    meta: '',
                };
            return code(toc, 'markdown', 'contents.md', 'text/markdown');
        }
        case 'md-links': {
            const rows = markdownLinks(input.text);
            const cols = ['Type', 'Label', 'URL'];
            return {
                view: {
                    kind: 'table',
                    cols,
                    rows,
                    note: '',
                    empty: 'Add a link, an image or a reference to your Markdown.',
                },
                copy: rows.length
                    ? writeCsv(
                          cols,
                          rows.map(({ Type, Label, URL }) => [Type, Label, URL]),
                          '\t',
                      )
                    : null,
                filename: 'links.tsv',
                mime: 'text/tab-separated-values',
                meta: '',
            };
        }
        case 'md-compare': {
            const { changes, linesA, linesB } = diffLines(input.text, inputB?.text ?? '', {
                ignoreCase: options.compare.ignoreCase,
                ignoreSpace: options.compare.ignoreSpace,
            });
            return {
                view: {
                    kind: 'compare',
                    changes,
                    a: input.text,
                    b: inputB?.text ?? '',
                    sides: {
                        a: input.text.trimEnd(),
                        b: (inputB?.text ?? '').trimEnd(),
                        language: 'markdown',
                    },
                    lines: { a: linesA, b: linesB },
                },
                copy: compareReport(changes),
                filename: 'differences.txt',
                mime: 'text/plain',
                meta: `${changes.length} difference${changes.length === 1 ? '' : 's'}`,
            };
        }

        // ---------- CSV ----------
        case 'csv-table': {
            const t = input.csv!;
            const rows = (v as Record<string, string>[]).map((r) => ({ ...r }));
            return {
                view: {
                    kind: 'table',
                    cols: t.headers,
                    rows,
                    numbered: true,
                    note: `${DELIMITER_NAMES[t.delimiter]}-separated · the first row names the columns.`,
                },
                copy: formatCsv(t),
                filename: 'data.csv',
                mime: 'text/csv',
                meta: `${t.rows.length} row${t.rows.length === 1 ? '' : 's'} · ${t.headers.length} column${t.headers.length === 1 ? '' : 's'}`,
            };
        }
        case 'csv-format': {
            const d = options.csvOutput ?? ',';
            const parsed = options.csvTrim
                ? undefined
                : parseCsv(input.text, options.csvDelimiter, { trimCells: false, records: false });
            const table = parsed?.ok ? parsed.table : input.csv!;
            const s = writeCsv(
                table.headers,
                table.rows,
                d,
                options.csvLineEndings === 'crlf' ? '\r\n' : '\n',
            );
            return d === '\t'
                ? code(s, 'csv', 'data.tsv', 'text/tab-separated-values', { meta: sizeLabel(s) })
                : code(s, 'csv', 'formatted.csv', 'text/csv', { meta: sizeLabel(s) });
        }
        case 'csv-validate':
            return {
                view: {
                    kind: 'csv-validate',
                    stats: csvStats(input.csv!),
                    size: formatBytes(byteSize(input.text)),
                },
                copy: null,
                filename: 'data.csv',
                mime: 'text/csv',
                meta: 'Checked just now',
            };
        case 'csv-to-json': {
            const s = formatJson(v, options.indent);
            const n = (v as Json[]).length;
            return code(s, 'json', 'data.json', 'application/json', {
                meta: `${n} object${n === 1 ? '' : 's'} · ${linesLabel(s)}`,
            });
        }
        case 'csv-from-json': {
            const { cols, rows } = toTable(v);
            const cell = (x: Json | undefined) =>
                x === undefined || x === null
                    ? ''
                    : typeof x === 'object'
                      ? JSON.stringify(x)
                      : String(x);
            const s = writeCsv(
                cols,
                rows.map((r) => cols.map((c) => cell(r[c]))),
                options.csvOutput ?? ',',
            );
            return code(
                s,
                'csv',
                options.csvOutput === '\t' ? 'data.tsv' : 'data.csv',
                'text/csv',
                {
                    meta: `${rows.length} rows · ${cols.length} columns`,
                },
            );
        }
        case 'csv-compare': {
            const b = inputB?.value as Json;
            const changes = diffJson(v, b, {
                ignoreOrder: options.compare.ignoreOrder,
                ignoreCase: options.compare.ignoreCase,
            });
            return {
                view: {
                    kind: 'compare',
                    changes,
                    a: v,
                    b,
                    sides: {
                        a: formatCsv(input.csv!),
                        b: formatCsv(inputB!.csv!),
                        language: 'csv',
                    },
                },
                copy: compareReport(changes),
                filename: 'differences.txt',
                mime: 'text/plain',
                meta: `${changes.length} difference${changes.length === 1 ? '' : 's'}`,
            };
        }
        // ---------- YAML ----------
        case 'yaml-format': {
            const s = formatYaml(input.yaml!.doc, options.indent);
            return code(s, 'yaml', 'formatted.yaml', 'text/yaml', { meta: sizeLabel(s) });
        }
        case 'yaml-validate':
            return {
                view: { kind: 'validate', report: inspectJson(v, input.text), noun: 'YAML' },
                copy: null,
                filename: 'data.yaml',
                mime: 'text/yaml',
                meta: 'Checked just now',
            };
        case 'yaml-tree':
            return {
                view: { kind: 'tree', value: v },
                copy: formatYaml(input.yaml!.doc, 2),
                filename: 'data.yaml',
                mime: 'text/yaml',
                meta: 'Click a row to open or close it',
            };
        case 'yaml-to-json': {
            const s = formatJson(v, options.indent);
            return code(s, 'json', 'data.json', 'application/json', { meta: sizeLabel(s) });
        }
        case 'yaml-from-json': {
            const s = jsonToYaml(v, options.indent);
            return code(s, 'yaml', 'data.yaml', 'text/yaml', { meta: sizeLabel(s) });
        }
        case 'yaml-compare': {
            const b = inputB?.value as Json;
            const changes = diffJson(v, b, {
                ignoreOrder: options.compare.ignoreOrder,
                ignoreCase: options.compare.ignoreCase,
            });
            return {
                view: {
                    kind: 'compare',
                    changes,
                    a: v,
                    b,
                    sides: {
                        a: formatYaml(input.yaml!.doc, 2),
                        b: formatYaml(inputB!.yaml!.doc, 2),
                        language: 'yaml',
                    },
                },
                copy: compareReport(changes),
                filename: 'differences.txt',
                mime: 'text/plain',
                meta: `${changes.length} difference${changes.length === 1 ? '' : 's'}`,
            };
        }
        // ---------- TOML ----------
        case 'toml-format': {
            const s = formatToml(input.toml!);
            return code(s, 'toml', 'formatted.toml', 'application/toml', { meta: sizeLabel(s) });
        }
        case 'toml-validate':
            return {
                view: { kind: 'validate', report: inspectJson(v, input.text), noun: 'TOML' },
                copy: null,
                filename: 'data.toml',
                mime: 'application/toml',
                meta: 'Checked just now',
            };
        case 'toml-tree':
            return {
                view: { kind: 'tree', value: v },
                copy: formatToml(input.toml!),
                filename: 'data.toml',
                mime: 'application/toml',
                meta: 'Click a row to open or close it',
            };
        case 'toml-to-json': {
            const s = formatJson(v, options.indent);
            return code(s, 'json', 'data.json', 'application/json', { meta: sizeLabel(s) });
        }
        case 'toml-from-json': {
            const s = jsonToToml(v);
            const nulls = countNulls(v);
            return code(s, 'toml', 'data.toml', 'application/toml', {
                meta: nulls
                    ? `${sizeLabel(s)} · ${nulls} null${nulls === 1 ? '' : 's'} left out (TOML has no null)`
                    : sizeLabel(s),
            });
        }
        case 'toml-compare':
        case 'env-compare': {
            const b = inputB?.value as Json;
            const changes = diffJson(v, b, {
                ignoreOrder: options.compare.ignoreOrder,
                ignoreCase: options.compare.ignoreCase,
            });
            const toml = task === 'toml-compare';
            return {
                view: {
                    kind: 'compare',
                    changes,
                    a: v,
                    b,
                    sides: {
                        a: toml ? formatToml(input.toml!) : formatEnv(input.env!.items),
                        b: toml ? formatToml(inputB!.toml!) : formatEnv(inputB!.env!.items),
                        language: toml ? 'toml' : 'env',
                    },
                },
                copy: compareReport(changes),
                filename: 'differences.txt',
                mime: 'text/plain',
                meta: `${changes.length} difference${changes.length === 1 ? '' : 's'}`,
            };
        }
        // ---------- .env ----------
        case 'env-check': {
            const issues = envIssues(input.env!.entries);
            const names = new Set(input.env!.entries.map((e) => e.key)).size;
            const n = `${names} name${names === 1 ? '' : 's'}`;
            // Nothing to look at: the same "valid" answer as the other formats' Validate
            if (!issues.length)
                return {
                    view: {
                        kind: 'validate',
                        report: inspectJson(v, input.text),
                        noun: '.env file',
                    },
                    copy: null,
                    filename: '.env',
                    mime: 'text/plain',
                    meta: `${n} · no duplicates or empty values`,
                };
            const PROBLEM = {
                duplicate: 'Set more than once',
                empty: 'Empty value',
                undefined: 'Uses a name not set here',
            };
            return {
                view: {
                    kind: 'table',
                    cols: ['Name', 'Problem', 'Lines', 'Details'],
                    rows: issues.map((i) => ({
                        Name: i.key,
                        Problem: PROBLEM[i.kind],
                        Lines: i.lines.join(', '),
                        Details: i.message,
                    })),
                    note: 'Line numbers match the editor on the left. Copy or Download gives the list as text.',
                },
                copy: issues.map((i) => `${i.key}: ${i.message}`).join('\n'),
                filename: 'env-check.txt',
                mime: 'text/plain',
                meta: `${n} · ${issues.length} to look at`,
            };
        }
        case 'env-format': {
            const s = formatEnv(input.env!.items);
            return code(s, 'env', '.env', 'text/plain', { meta: sizeLabel(s) });
        }
        case 'env-to-json': {
            const s = formatJson(v, options.indent);
            return code(s, 'json', 'env.json', 'application/json', { meta: sizeLabel(s) });
        }
        case 'env-from-json': {
            const s = jsonToEnv(v);
            return code(s, 'env', '.env', 'text/plain', { meta: sizeLabel(s) });
        }
        // ---------- XML ----------
        case 'xml-format': {
            const s = formatXml(doc, options.indent);
            return code(s, 'xml', 'formatted.xml', 'application/xml', { meta: sizeLabel(s) });
        }
        case 'xml-minify': {
            const s = minifyXml(doc);
            const before = byteSize(input.text);
            const after = byteSize(s);
            const pct = before ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;
            return {
                view: { kind: 'code', text: s, language: 'xml', wrap: true },
                copy: s,
                filename: 'minified.xml',
                mime: 'application/xml',
                meta: `${formatBytes(before)} → ${formatBytes(after)} · `,
                metaStrong: `${pct}% smaller`,
            };
        }
        case 'xml-validate':
            return {
                view: {
                    kind: 'xml-validate',
                    stats: xmlStats(doc),
                    size: formatBytes(byteSize(input.text)),
                },
                copy: null,
                filename: 'data.xml',
                mime: 'application/xml',
                meta: 'Checked just now',
            };
        case 'xml-tree':
            return {
                view: { kind: 'tree', value: v },
                copy: formatXml(doc, 2),
                filename: 'data.xml',
                mime: 'application/xml',
                meta: 'Click a row to open or close it',
            };
        case 'xml-to-json': {
            const s = formatJson(v, options.indent);
            const root = Object.keys(v as object)[0];
            return code(s, 'json', 'data.json', 'application/json', {
                meta: `Root <${root}> · ${linesLabel(s)}`,
            });
        }
        case 'xml-compare': {
            const bDoc = inputB?.xml as XmlDocument;
            const b = inputB?.value as Json;
            const changes = diffJson(v, b, {
                ignoreOrder: options.compare.ignoreOrder,
                ignoreCase: options.compare.ignoreCase,
            });
            return {
                view: {
                    kind: 'compare',
                    changes,
                    a: v,
                    b,
                    sides: { a: formatXml(doc, 2), b: formatXml(bDoc, 2), language: 'xml' },
                },
                copy: compareReport(changes),
                filename: 'differences.txt',
                mime: 'text/plain',
                meta: `${changes.length} difference${changes.length === 1 ? '' : 's'}`,
            };
        }
    }
    throw new Error(`Task ${task} uses its own workspace.`);
}

const KIND_LABEL: Record<Change['kind'], string> = {
    added: 'Added',
    removed: 'Removed',
    changed: 'Changed',
    moved: 'Reordered',
};
export function compareReport(changes: Change[]): string {
    return changes
        .map((c) => {
            const tail =
                c.kind === 'changed'
                    ? `: ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}`
                    : c.kind === 'added'
                      ? `: ${JSON.stringify(c.to)}`
                      : c.kind === 'removed'
                        ? `: ${JSON.stringify(c.from)}`
                        : '';
            return `${KIND_LABEL[c.kind].padEnd(9)} ${c.path}${tail}`;
        })
        .join('\n');
}

export const taskLabel = (task: TaskId) => TASKS[task].label;
