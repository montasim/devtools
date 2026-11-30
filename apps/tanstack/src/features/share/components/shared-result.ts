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
    toXML,
    toYAML,
    unescapeJsonString,
} from '@/features/json/engine';
import type { InputKind, TaskId } from '@/features/json/tasks/registry';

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
    | { kind: 'compare'; changes: Change[]; copy: string; file: string }
    | { kind: 'failed'; message: string; copy: string; file: string };

export const inputKindOf = (task: TaskId): InputKind =>
    task === 'escape' || task === 'unescape' ? 'text' : task === 'from-toon' ? 'toon' : 'json';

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

function compute(task: TaskId, text: string, textB: string, opts: ShareOptions): SharedResult {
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
        case 'typescript': {
            const root = opts.rootName || 'Root';
            return code(toTypeScript(v, root), 'typescript', `${root}.ts`);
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
