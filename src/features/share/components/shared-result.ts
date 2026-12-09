import {
    type Change,
    diffJson,
    escapeAsJsonString,
    formatJson,
    fromTOON,
    generateSchema,
    type Json,
    type Language,
    minifyJson,
    toCSV,
    toTOON,
    toTypeScript,
    toCode,
    CODE_FILE,
    codeLanguage,
    toXML,
    toYAML,
    unescapeJsonString,
    formatXml,
    minifyXml,
    parseXml,
    xmlToJson,
    formatYaml,
    formatCsv,
    parseCsv,
    toTable,
    writeCsv,
    jsonToYaml,
    parseYaml,
    diffLines,
    escapeSqlString,
    checkHtml,
    cleanText,
    convertCase,
    formatCss,
    formatHtml,
    formatSql,
    minifyCss,
    minifyHtml,
    minifySql,
    unescapeSqlString,
} from '@/features/json/engine';
import { DEFAULT_OPTIONS } from '@/features/json/tasks/options';
import { isTextOperation } from '@/features/json/engine/text-operations';
import { safeMarkdownHtml } from '@/features/json/engine/markdown-tools';
import { type InputKind, isSecurityTask, TASKS, type TaskId } from '@/features/json/tasks/registry';
import { readInput, type ResultView, runTask } from '@/features/json/tasks/run-task';

import { queryJsonPath } from '@/features/json/engine/jsonpath';

import { FORMAT } from '../format';
import type { ShareOptions } from '../schemas';

/**
 * The shared page's read-only result: the workspace output reduced to something you can read and copy.
 * Most tasks show code, Tree view stays a tree and Compare lists the differences.
 */
export type SharedResult =
    | {
          kind: 'code';
          text: string;
          language: Language;
          forceWrap?: boolean;
          copy: string;
          file: string;
      }
    | { kind: 'tree'; value: Json; copy: string; file: string }
    /** Encode & decode results shown with the workspace's own views (style cards, characters, emoji, files). */
    | { kind: 'view'; view: ResultView; copy: string; file: string }
    /** Markdown Preview: rendered in a sandboxed frame. */
    | { kind: 'html'; html: string; copy: string; file: string }
    | { kind: 'compare'; changes: Change[]; copy: string; file: string }
    | { kind: 'failed'; message: string; copy: string; file: string };

export const inputKindOf = (task: TaskId): InputKind => TASKS[task].input;

/** XML tasks on the shared page: the same results as the workspace, read-only. */
function computeXml(task: TaskId, text: string, textB: string, opts: ShareOptions): SharedResult {
    const read = (t: string) => {
        const r = parseXml(t);
        if (!r.ok)
            throw new Error(
                r.empty ? 'There is no XML to show.' : `Line ${r.error.line}: ${r.error.message}`,
            );
        return r.doc;
    };
    const doc = read(text);
    const code = (
        s: string,
        language: Language,
        file: string,
        forceWrap = false,
    ): SharedResult => ({ kind: 'code', text: s, language, forceWrap, copy: s, file });
    switch (task) {
        case 'xml-minify':
            return code(minifyXml(doc), 'xml', 'minified.xml', true);
        case 'xml-tree':
            return {
                kind: 'tree',
                value: xmlToJson(doc),
                copy: formatXml(doc, 2),
                file: 'data.xml',
            };
        case 'xml-to-json':
            return code(formatJson(xmlToJson(doc), opts.indent ?? 2), 'json', 'data.json');
        case 'xml-compare': {
            const changes = diffJson(xmlToJson(doc), xmlToJson(read(textB)), {
                ignoreOrder: opts.compare?.ignoreOrder ?? true,
                ignoreCase: !!opts.compare?.ignoreCase,
            });
            return {
                kind: 'compare',
                changes,
                copy: report(changes) || 'No differences',
                file: 'differences.txt',
            };
        }
        default: // format, validate
            return code(formatXml(doc, opts.indent ?? 2), 'xml', 'formatted.xml');
    }
}

/** SQL, Markdown, CSS, HTML and text tasks on the shared page: the same results as the workspace, read-only. */
function computeText(task: TaskId, text: string, textB: string, opts: ShareOptions): SharedResult {
    const code = (
        s: string,
        language: Language,
        file: string,
        forceWrap = false,
    ): SharedResult => ({
        kind: 'code',
        text: s,
        language,
        forceWrap,
        copy: s,
        file,
    });
    switch (task) {
        case 'sql-format':
            return code(
                formatSql(text, {
                    dialect: opts.sqlDialect,
                    keywordCase: opts.keywordCase,
                }),
                'sql',
                'formatted.sql',
            );
        case 'sql-minify':
            return code(minifySql(text), 'sql', 'minified.sql', true);
        case 'sql-escape':
            return code(escapeSqlString(text), 'string', 'text.txt', true);
        case 'sql-unescape':
            return code(unescapeSqlString(text), 'text', 'text.txt', true);
        case 'css-format':
            return code(formatCss(text, opts.indent ?? 2), 'css', 'formatted.css');
        case 'css-minify':
            return code(minifyCss(text), 'css', 'minified.css', true);
        case 'html-format':
            return code(formatHtml(text, opts.indent ?? 2), 'html', 'formatted.html');
        case 'html-minify':
            return code(minifyHtml(text), 'html', 'minified.html', true);
        case 'html-validate': {
            const { issues } = checkHtml(text);
            const s = issues.length
                ? issues
                      .map((i) => `Line ${i.line}:${i.col} ${i.severity}: ${i.message}. ${i.hint}.`)
                      .join('\n')
                : 'Well formed: every tag opens and closes in order.';
            return code(s, 'text', 'html-check.txt', true);
        }
        case 'text-case':
            return code(convertCase(text, opts.textCase ?? 'title'), 'text', 'text.txt');
        case 'text-clean':
            return code(cleanText(text, opts.textClean ?? []), 'text', 'cleaned.txt');
        case 'md-preview': {
            const html = safeMarkdownHtml(text);
            return { kind: 'html', html, copy: html, file: 'document.html' };
        }
        case 'md-to-html':
            return code(safeMarkdownHtml(text), 'html', 'document.html');
        default: {
            // sql-compare, md-compare, css-compare, html-compare, text-diff
            const { changes } = diffLines(text, textB, {
                ignoreCase: !!opts.compare?.ignoreCase,
                ignoreSpace: !!opts.compare?.ignoreSpace,
            });
            return {
                kind: 'compare',
                changes,
                copy: report(changes) || 'No differences',
                file: 'differences.txt',
            };
        }
    }
}

/** CSV tasks on the shared page: the same results as the workspace, read-only. */
function computeCsv(task: TaskId, text: string, textB: string, opts: ShareOptions): SharedResult {
    const out = opts.csvOutput ?? ',';
    const code = (s: string, language: Language, file: string): SharedResult => ({
        kind: 'code',
        text: s,
        language,
        copy: s,
        file,
    });
    if (task === 'csv-from-json') {
        const { cols, rows } = toTable(JSON.parse(text) as Json);
        const cell = (x: Json | undefined) =>
            x === undefined || x === null
                ? ''
                : typeof x === 'object'
                  ? JSON.stringify(x)
                  : String(x);
        return code(
            writeCsv(
                cols,
                rows.map((r) => cols.map((c) => cell(r[c]))),
                out,
            ),
            'csv',
            out === '\t' ? 'data.tsv' : 'data.csv',
        );
    }
    const read = (t: string) => {
        const r = parseCsv(t, opts.csvDelimiter ?? 'auto');
        if (!r.ok)
            throw new Error(
                r.empty ? 'There is no CSV to show.' : `Line ${r.error.line}: ${r.error.message}`,
            );
        return r;
    };
    const a = read(text);
    switch (task) {
        case 'csv-to-json':
            return code(formatJson(a.value, opts.indent ?? 2), 'json', 'data.json');
        case 'csv-format':
            return code(
                formatCsv(a.table, out),
                'csv',
                out === '\t' ? 'data.tsv' : 'formatted.csv',
            );
        case 'csv-compare': {
            const changes = diffJson(a.value, read(textB).value, {
                ignoreOrder: opts.compare?.ignoreOrder ?? true,
                ignoreCase: !!opts.compare?.ignoreCase,
            });
            return {
                kind: 'compare',
                changes,
                copy: report(changes) || 'No differences',
                file: 'differences.txt',
            };
        }
        default: // table, validate
            return code(formatCsv(a.table), 'csv', 'data.csv');
    }
}

/** YAML tasks on the shared page: the same results as the workspace, read-only. */
function computeYaml(task: TaskId, text: string, textB: string, opts: ShareOptions): SharedResult {
    const code = (s: string, language: Language, file: string): SharedResult => ({
        kind: 'code',
        text: s,
        language,
        copy: s,
        file,
    });
    if (task === 'yaml-from-json')
        return code(jsonToYaml(JSON.parse(text) as Json, opts.indent ?? 2), 'yaml', 'data.yaml');
    const read = (t: string) => {
        const r = parseYaml(t);
        if (!r.ok)
            throw new Error(
                r.empty ? 'There is no YAML to show.' : `Line ${r.error.line}: ${r.error.message}`,
            );
        return r;
    };
    const a = read(text);
    switch (task) {
        case 'yaml-tree':
            return { kind: 'tree', value: a.value, copy: formatYaml(a.doc, 2), file: 'data.yaml' };
        case 'yaml-to-json':
            return code(formatJson(a.value, opts.indent ?? 2), 'json', 'data.json');
        case 'yaml-compare': {
            const changes = diffJson(a.value, read(textB).value, {
                ignoreOrder: opts.compare?.ignoreOrder ?? true,
                ignoreCase: !!opts.compare?.ignoreCase,
            });
            return {
                kind: 'compare',
                changes,
                copy: report(changes) || 'No differences',
                file: 'differences.txt',
            };
        }
        default: // format, validate
            return code(formatYaml(a.doc, opts.indent ?? 2), 'yaml', 'formatted.yaml');
    }
}

const LABEL: Record<Change['kind'], string> = {
    added: 'Added',
    removed: 'Removed',
    changed: 'Changed',
    moved: 'Reordered',
};
const report = (changes: Change[]) =>
    changes
        .map((c) => {
            const tail =
                c.kind === 'changed'
                    ? `: ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}`
                    : c.kind === 'added'
                      ? `: ${JSON.stringify(c.to)}`
                      : c.kind === 'removed'
                        ? `: ${JSON.stringify(c.from)}`
                        : '';
            return `${LABEL[c.kind].padEnd(9)} ${c.path}${tail}`;
        })
        .join('\n');

/** Tools whose shared result is the workspace's own (Encode & decode). */
const RUNS_IN_PLACE = new Set([
    'base64',
    'url-encode',
    'html-entity',
    'unicode',
    'emoji',
    'fancy-text',
    'leet-text',
    'text-art',
    'toml',
    'env',
    'javascript',
]);

/** Run the workspace task itself; code stays code, everything else keeps its view. */
function computeInPlace(task: TaskId, text: string, opts: ShareOptions, textB = ''): SharedResult {
    const def = TASKS[task];
    const ready = (t: string) => {
        const read = readInput(t, def.input, { preserveWhitespace: def.preserveWhitespace });
        if (read.status === 'error')
            throw new Error(`Line ${read.error.line}: ${read.error.message}`);
        return read.status === 'ok' ? read : { status: 'ok' as const, kind: def.input, text: '' };
    };
    const r = runTask(
        task,
        ready(text),
        {
            ...DEFAULT_OPTIONS,
            ...opts,
            compare: { ...DEFAULT_OPTIONS.compare, ...opts.compare },
        },
        def.twoInputs ? ready(textB) : undefined,
    );
    if (r.view.kind === 'compare')
        return {
            kind: 'compare',
            changes: r.view.changes,
            copy: report(r.view.changes) || 'No differences',
            file: r.filename,
        };
    if (r.view.kind === 'code')
        return {
            kind: 'code',
            text: r.view.text,
            language: r.view.language,
            forceWrap: r.view.wrap,
            copy: r.copy ?? '',
            file: r.filename,
        };
    if (r.view.kind === 'html-preview')
        return { kind: 'html', html: r.view.html, copy: r.copy ?? '', file: 'document.txt' };
    return { kind: 'view', view: r.view, copy: r.copy ?? '', file: r.filename };
}

/** Share: the text as its format — JSON pretty-printed, Markdown rendered, the rest coloured. */
function computeShare(text: string, opts: ShareOptions): SharedResult {
    const format = opts.shareFormat ?? 'text';
    const file = `shared.${FORMAT[format].ext}`;
    if (format === 'markdown')
        return { kind: 'html', html: safeMarkdownHtml(text), copy: text, file };
    let shown = text;
    if (format === 'json')
        try {
            shown = JSON.stringify(JSON.parse(text), null, 2);
        } catch {
            /* not valid JSON after all: shown as it was written */
        }
    return {
        kind: 'code',
        text: shown,
        language: FORMAT[format].language,
        forceWrap: format === 'text',
        copy: text,
        file,
    };
}

function compute(task: TaskId, text: string, textB: string, opts: ShareOptions): SharedResult {
    if (task === 'text-share') return computeShare(text, opts);
    if (isSecurityTask(task))
        return {
            kind: 'code',
            text,
            language: 'text',
            forceWrap: true,
            copy: text,
            file: 'security-result.txt',
        };
    if (
        isTextOperation(task) ||
        [
            'md-toc',
            'md-links',
            'md-format',
            'md-from-html',
            'md-to-pdf',
            'md-to-word',
            'text-to-pdf',
        ].includes(task) ||
        RUNS_IN_PLACE.has(TASKS[task].tool)
    )
        return computeInPlace(task, text, opts, textB);
    if (TASKS[task].tool === 'xml') return computeXml(task, text, textB, opts);
    if (TASKS[task].tool === 'yaml') return computeYaml(task, text, textB, opts);
    if (TASKS[task].tool === 'csv') return computeCsv(task, text, textB, opts);
    if (['sql', 'markdown', 'css', 'html', 'text'].includes(TASKS[task].tool))
        return computeText(task, text, textB, opts);
    if (task === 'escape') {
        const s = escapeAsJsonString(text);
        return {
            kind: 'code',
            text: s,
            language: 'string',
            forceWrap: true,
            copy: s,
            file: 'escaped.txt',
        };
    }
    if (task === 'unescape') {
        const s = unescapeJsonString(text);
        return {
            kind: 'code',
            text: s,
            language: 'text',
            forceWrap: true,
            copy: s,
            file: 'text.txt',
        };
    }
    if (task === 'compare') {
        const changes = diffJson(JSON.parse(text) as Json, JSON.parse(textB) as Json, {
            ignoreOrder: opts.compare?.ignoreOrder ?? true,
            ignoreCase: !!opts.compare?.ignoreCase,
        });
        return {
            kind: 'compare',
            changes,
            copy: report(changes) || 'No differences',
            file: 'differences.txt',
        };
    }
    const v = task === 'from-toon' ? fromTOON(text) : (JSON.parse(text) as Json);
    const fmt = (x: Json) => formatJson(x, opts.indent ?? 2, !!opts.sortKeys);
    const code = (
        s: string,
        language: Language,
        file: string,
        forceWrap = false,
    ): SharedResult => ({ kind: 'code', text: s, language, forceWrap, copy: s, file });
    switch (task) {
        case 'minify':
            return code(minifyJson(v), 'json', 'minified.json', true);
        case 'schema':
            return code(JSON.stringify(generateSchema(v), null, 2), 'json', 'schema.json');
        case 'tree':
            return { kind: 'tree', value: v, copy: fmt(v), file: 'data.json' };
        case 'json-query': {
            // The matches with their paths, as the page lists them
            const found = queryJsonPath(v, opts.jsonPath || '$');
            return code(JSON.stringify(found, null, 2), 'json', 'matches.json');
        }
        case 'typescript': {
            const root = opts.rootName || 'Root';
            return code(toTypeScript(v, root), 'typescript', `${root}.ts`);
        }
        case 'json-code': {
            const root = opts.rootName || 'Root';
            const lang = opts.codeLanguage ?? 'go';
            return code(
                toCode(v, lang, root, opts).code,
                codeLanguage(lang),
                CODE_FILE[lang](root),
            );
        }
        case 'yaml':
            return code(toYAML(v), 'yaml', 'data.yaml');
        case 'xml':
            return code(toXML(v), 'xml', 'data.xml');
        case 'toon':
            return code(toTOON(v), 'text', 'data.toon');
        case 'csv':
            return code(toCSV(v), 'text', 'data.csv');
        default: // format, validate, inspect, from-toon
            return code(fmt(v), 'json', 'formatted.json');
    }
}

/** Never throws: input that can't be processed becomes a `failed` result with the reason. */
export function sharedResult(
    task: TaskId,
    text: string,
    textB: string,
    opts: ShareOptions,
): SharedResult {
    try {
        return compute(task, text, textB, opts);
    } catch (e) {
        return {
            kind: 'failed',
            message: e instanceof Error ? e.message : String(e),
            copy: '',
            file: 'result.txt',
        };
    }
}
