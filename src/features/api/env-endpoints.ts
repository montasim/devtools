import { z } from 'zod';

import { envIssues, parseEnv } from '@/features/json/engine';
import type { TaskOptions } from '@/features/json/tasks/options';

import { bytes, compareParts, type Endpoint, indent, noOptions } from './endpoint';
import { applyCompare, compareOptions } from './toml-endpoints';

/** The .env tool's REST API (/api/v1/tools/env/<slug>): one endpoint per task on the .env page. */

const about = 'The text of a .env file';
const compare = compareParts('env', true);
const file = '# web\nPORT=3000\nAPI_URL=https://api.example.com\nPORT=8080\nDEBUG=\n';

export const ENV_ENDPOINTS: Endpoint[] = [
    {
        slug: 'check',
        task: 'env-check',
        summary: 'Check',
        description:
            'Read the file and list duplicate names (the last one wins), empty values and ${VAR}s the file does not set. A file that can’t be read is still a 200: valid is false and error says where.',
        input: 'text',
        inputAbout: about,
        answersInvalid: true,
        options: noOptions,
        shape: ({ text }) => {
            const r = parseEnv(text);
            if (!r.ok) return { valid: true };
            return {
                valid: true,
                names: new Set(r.entries.map((e) => e.key)).size,
                issues: envIssues(r.entries),
            };
        },
        example: {
            body: { input: file },
            result: {
                valid: true,
                names: 3,
                issues: [
                    {
                        kind: 'duplicate',
                        key: 'PORT',
                        lines: [2, 4],
                        message: 'Set 2 times (lines 2, 4); the last one, line 4, wins.',
                    },
                    { kind: 'empty', key: 'DEBUG', lines: [5], message: 'Empty on line 5.' },
                ],
            },
        },
    },
    {
        slug: 'format',
        task: 'env-format',
        summary: 'Format',
        description:
            'One NAME=value a line, no spaces around =, single blank lines. Values, quotes and comments stay as written.',
        input: 'text',
        inputAbout: about,
        output: 'env',
        options: noOptions,
        shape: ({ result }) => {
            const s = result.copy ?? '';
            return { output: s, lines: s.split('\n').length, bytes: bytes(s) };
        },
        example: {
            body: { input: 'export  NAME = "Ada"\n\n\nPORT=3000   # web\n' },
            result: { output: 'export NAME="Ada"\n\nPORT=3000 # web', lines: 3, bytes: 34 },
        },
    },
    {
        slug: 'to-json',
        task: 'env-to-json',
        summary: 'To JSON',
        description:
            'The names and values as a JSON object (values are text; the last of a duplicate wins).',
        input: 'text',
        inputAbout: about,
        output: 'json',
        options: z.object({ indent }),
        apply: (o: Record<string, unknown>, into: TaskOptions) => {
            into.indent = o.indent as TaskOptions['indent'];
        },
        shape: ({ result, value }) => ({ output: result.copy ?? '', value }),
        example: {
            body: { input: 'NAME=Ada\nPORT=3000\n' },
            result: {
                output: '{\n  "NAME": "Ada",\n  "PORT": "3000"\n}',
                value: { NAME: 'Ada', PORT: '3000' },
            },
        },
    },
    {
        slug: 'from-json',
        task: 'env-from-json',
        summary: 'From JSON',
        description:
            'A flat JSON object as a .env file. Values are quoted when they need it (single quotes keep a $ as it is); nested objects and lists are an error.',
        input: 'json',
        output: 'env',
        options: noOptions,
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: {
            body: { input: { NAME: 'Ada Lovelace', PORT: 3000, PRICE: '$5' } },
            result: { output: "NAME='Ada Lovelace'\nPORT=3000\nPRICE='$5'" },
        },
    },
    {
        slug: 'compare',
        task: 'env-compare',
        summary: 'Compare',
        description:
            'Which names were added or removed and which values changed between two .env files (a and b), as a list, a JSON Patch and a unified diff.',
        input: 'text',
        inputAbout: about,
        pair: true,
        options: compareOptions,
        apply: applyCompare,
        shape: compare.shape,
        raws: compare.raws,
        example: {
            body: { a: 'NAME=Ada\nPORT=3000\n', b: 'NAME=Ada\nPORT=8080\nDEBUG=true\n' },
            result: {
                identical: false,
                count: 2,
                changes: [
                    { kind: 'changed', path: '$.PORT', from: '3000', to: '8080' },
                    { kind: 'added', path: '$.DEBUG', to: 'true' },
                ],
                patch: [
                    { op: 'replace', path: '/PORT', value: '8080' },
                    { op: 'add', path: '/DEBUG', value: 'true' },
                ],
                diff: '--- a/original.env\n+++ b/changed.env\n@@ -1,2 +1,3 @@\n NAME=Ada\n-PORT=3000\n+PORT=8080\n+DEBUG=true\n',
            },
        },
    },
];
