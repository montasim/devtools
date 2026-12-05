import { z } from 'zod';

import { type KeywordCase, SQL_DIALECTS, type SqlDialect } from '@/features/json/engine';
import type { TaskOptions } from '@/features/json/tasks/options';

import { bytes, compareParts, type Endpoint, noOptions, percentSmaller } from './endpoint';

/** The SQL tool's REST API (/api/v1/tools/sql/<slug>): one endpoint per task on the SQL page. */

const about = 'SQL text';
const dialect = z
    .enum(SQL_DIALECTS.map((d) => d.value) as [SqlDialect, ...SqlDialect[]])
    .default('sql')
    .describe(
        `The SQL dialect: ${SQL_DIALECTS.map((d) => `"${d.value}" (${d.label})`).join(', ')}`,
    );
const setDialect = (o: Record<string, unknown>, into: TaskOptions) => {
    into.sqlDialect = o.dialect as SqlDialect;
};
const compare = compareParts('sql', false);

export const SQL_ENDPOINTS: Endpoint[] = [
    {
        slug: 'diagram',
        task: 'sql-diagram',
        summary: 'ER diagram',
        description:
            'Turn CREATE TABLE statements into a Mermaid ER diagram. Use ?raw=svg for the rendered diagram.',
        input: 'text',
        inputAbout: 'CREATE TABLE statements',
        output: 'text',
        options: noOptions,
        shape: ({ result }) => {
            const view = result.view;
            return {
                output: result.copy ?? '',
                ...(view.kind === 'sql-diagram' && {
                    tables: view.tables,
                    relations: view.relations,
                }),
            };
        },
        raws: {
            svg: {
                mime: 'image/svg+xml',
                build: ({ result }) => (result.view.kind === 'sql-diagram' ? result.view.svg : ''),
            },
        },
        example: {
            body: { input: 'CREATE TABLE users (id INT PRIMARY KEY);' },
            result: {
                output: 'erDiagram\n    users {\n        INT id PK\n    }',
                tables: 1,
                relations: 0,
            },
        },
    },
    {
        slug: 'format',
        task: 'sql-format',
        summary: 'Format',
        description: 'Lay SQL out one clause per line, with keywords in the case you pick.',
        input: 'text',
        inputAbout: about,
        output: 'sql',
        options: z.object({
            dialect,
            keywordCase: z
                .enum(['upper', 'lower', 'preserve'])
                .default('upper')
                .describe('Keywords in "upper" or "lower" case, or "preserve" as written'),
        }),
        apply: (o, into) => {
            setDialect(o, into);
            into.keywordCase = o.keywordCase as KeywordCase;
        },
        shape: ({ result }) => {
            const s = result.copy ?? '';
            return { output: s, lines: s.split('\n').length };
        },
        example: {
            body: { input: 'select id, name from users where active = 1 order by name' },
            result: {
                output: 'SELECT\n  id,\n  name\nFROM\n  users\nWHERE\n  active = 1\nORDER BY\n  name',
                lines: 9,
            },
        },
    },
    {
        slug: 'minify',
        task: 'sql-minify',
        summary: 'Minify',
        description: 'SQL on one line, without comments or extra spaces.',
        input: 'text',
        inputAbout: about,
        output: 'sql',
        options: z.object({ dialect }),
        apply: setDialect,
        shape: ({ result, text }) => {
            const s = result.copy ?? '';
            const before = bytes(text);
            const after = bytes(s);
            return {
                output: s,
                bytesBefore: before,
                bytesAfter: after,
                savedPercent: percentSmaller(before, after),
            };
        },
        example: {
            body: { input: 'SELECT id,\n       name\nFROM users -- everyone\nWHERE active = 1;' },
            result: {
                output: 'SELECT id,name FROM users WHERE active = 1;',
                bytesBefore: 63,
                bytesAfter: 43,
                savedPercent: 32,
            },
        },
    },
    {
        slug: 'escape',
        task: 'sql-escape',
        summary: 'Escape',
        description: "Any text made safe to paste between '…' in SQL (each ' doubled).",
        input: 'text',
        output: 'text',
        options: noOptions,
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: { body: { input: "O'Brien's pub" }, result: { output: "O''Brien''s pub" } },
    },
    {
        slug: 'unescape',
        task: 'sql-unescape',
        summary: 'Unescape',
        description: "A SQL string literal back into plain text ('' becomes ').",
        input: 'text',
        output: 'text',
        options: noOptions,
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: { body: { input: "O''Brien''s pub" }, result: { output: "O'Brien's pub" } },
    },
    {
        slug: 'compare',
        task: 'sql-compare',
        summary: 'Compare',
        description:
            'Every line that differs between two SQL texts (a and b), as a list and a unified diff.',
        input: 'text',
        inputAbout: about,
        pair: true,
        options: z.object({
            dialect,
            ignoreSpace: z
                .boolean()
                .default(false)
                .describe('Spacing and blank lines don’t count as differences'),
            ignoreCase: z.boolean().default(false).describe('Compare without case'),
        }),
        apply: (o, into) => {
            setDialect(o, into);
            into.compare = {
                ...into.compare,
                ignoreSpace: o.ignoreSpace as boolean,
                ignoreCase: o.ignoreCase as boolean,
            };
        },
        shape: compare.shape,
        raws: compare.raws,
        example: {
            body: {
                a: 'SELECT id, name\nFROM users\nWHERE active = 1;',
                b: 'SELECT id, name, email\nFROM users\nWHERE active = 1;',
            },
            result: {
                identical: false,
                count: 1,
                changes: [
                    {
                        kind: 'changed',
                        path: 'Line 1',
                        from: 'SELECT id, name',
                        to: 'SELECT id, name, email',
                    },
                ],
                diff: '--- a/original.sql\n+++ b/changed.sql\n@@ -1,3 +1,3 @@\n-SELECT id, name\n+SELECT id, name, email\n FROM users\n WHERE active = 1;\n',
            },
        },
    },
];
