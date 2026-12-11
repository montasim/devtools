import { z } from 'zod';

import { loadTerser } from '@/features/json/engine/javascript';
import { AI_CLEAN_STEPS, DEFAULT_AI_STEPS } from '@/features/json/engine/ai-text';
import { CLEAN_STEPS, TEXT_CASES } from '@/features/json/engine/text';
import type { TaskOptions } from '@/features/json/tasks/options';
import type { TaskResult } from '@/features/json/tasks/run-task';
import {
    escapeRegex,
    escapeRows,
    REGEX_TIMEOUT_MESSAGE,
    REGEX_TIMEOUT_MS,
    regexRunner,
} from '@/features/utilities/regex';
import { REGEX_WORK, type RegexWork, type RegexWorkName } from '@/features/utilities/regex-work';
import { TEXT_OPERATION_ENDPOINTS } from './text-operations-endpoints';

import {
    bytes,
    compareParts,
    type Endpoint,
    indent,
    noOptions,
    percentSmaller,
    type Ran,
} from './endpoint';

/**
 * The REST API of the Code & text tools (/api/v1/tools/<tool>/<slug>): CSS, HTML, Text tools and
 * the Regex tester. Each runs the page's own engine (runTask, or utilities/regex.ts).
 */

const setIndent = (o: Record<string, unknown>, into: TaskOptions) => {
    into.indent = o.indent as TaskOptions['indent'];
};
const formatted = ({ result }: Ran) => {
    const s = result.copy ?? '';
    return { output: s, lines: s.split('\n').length, bytes: bytes(s) };
};
const minified = ({ result, text }: Ran) => {
    const s = result.copy ?? '';
    const before = bytes(text);
    const after = bytes(s);
    return {
        output: s,
        bytesBefore: before,
        bytesAfter: after,
        savedPercent: percentSmaller(before, after),
    };
};
const lineCompare = {
    options: z.object({
        ignoreSpace: z
            .boolean()
            .default(false)
            .describe('Indentation, extra spaces and blank lines don’t count'),
        ignoreCase: z.boolean().default(false).describe('Compare without case'),
    }),
    apply: (o: Record<string, unknown>, into: TaskOptions) => {
        into.compare = {
            ...into.compare,
            ignoreSpace: o.ignoreSpace as boolean,
            ignoreCase: o.ignoreCase as boolean,
        };
    },
};

// ---------- CSS ----------

const css = 'CSS text';
const cssCompare = compareParts('css', false);

export const CSS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'format',
        task: 'css-format',
        summary: 'Format',
        description: 'Indent CSS with 2 or 4 spaces or tabs, one declaration per line.',
        input: 'text',
        inputAbout: css,
        output: 'css',
        options: z.object({ indent }),
        apply: setIndent,
        shape: formatted,
        example: {
            body: { input: 'a{color:red;margin:0 auto}@media (min-width:600px){a{color:blue}}' },
            result: {
                output: 'a {\n  color: red;\n  margin: 0 auto\n}\n\n@media (min-width:600px) {\n  a {\n    color: blue\n  }\n}',
                lines: 10,
                bytes: 92,
            },
        },
    },
    {
        slug: 'minify',
        task: 'css-minify',
        summary: 'Minify',
        description: 'Remove comments, spaces and the last semicolon of each rule.',
        input: 'text',
        inputAbout: css,
        output: 'css',
        options: noOptions,
        shape: minified,
        example: {
            body: { input: '/* links */\na {\n  color: red;\n  margin: 0 auto;\n}\n' },
            result: {
                output: 'a{color:red;margin:0 auto}',
                bytesBefore: 50,
                bytesAfter: 26,
                savedPercent: 48,
            },
        },
    },
    {
        slug: 'compare',
        task: 'css-compare',
        summary: 'Compare',
        description:
            'Every line that differs between two stylesheets (a and b), as a list and a unified diff.',
        input: 'text',
        inputAbout: css,
        pair: true,
        ...lineCompare,
        shape: cssCompare.shape,
        raws: cssCompare.raws,
        example: {
            body: { a: 'a {\n  color: red;\n}', b: 'a {\n  color: blue;\n}' },
            result: {
                identical: false,
                count: 1,
                changes: [
                    {
                        kind: 'changed',
                        path: 'Line 2',
                        from: '  color: red;',
                        to: '  color: blue;',
                    },
                ],
                diff: '--- a/original.css\n+++ b/changed.css\n@@ -1,3 +1,3 @@\n a {\n-  color: red;\n+  color: blue;\n }\n',
            },
        },
    },
];

// ---------- HTML ----------

const html = 'HTML: a whole page or a fragment';
const htmlCompare = compareParts('html', false);

export const HTML_ENDPOINTS: Endpoint[] = [
    {
        slug: 'format',
        task: 'html-format',
        summary: 'Format',
        description: 'Indent HTML with 2 or 4 spaces or tabs, one element per line.',
        input: 'text',
        inputAbout: html,
        output: 'html',
        options: z.object({ indent }),
        apply: setIndent,
        shape: formatted,
        example: {
            body: { input: '<ul><li><a href="/">Home</a></li><li>About</li></ul>' },
            result: {
                output: '<ul>\n  <li><a href="/">Home</a></li>\n  <li>About</li>\n</ul>',
                lines: 4,
                bytes: 59,
            },
        },
    },
    {
        slug: 'minify',
        task: 'html-minify',
        summary: 'Minify',
        description: 'Remove comments and the spaces between tags; <pre> and text are kept.',
        input: 'text',
        inputAbout: html,
        output: 'html',
        options: noOptions,
        shape: minified,
        example: {
            body: { input: '<ul>\n  <!-- menu -->\n  <li>Home</li>\n  <li>About</li>\n</ul>\n' },
            result: {
                output: '<ul><li>Home</li><li>About</li></ul>',
                bytesBefore: 60,
                bytesAfter: 36,
                savedPercent: 40,
            },
        },
    },
    {
        slug: 'validate',
        task: 'html-validate',
        summary: 'Validate',
        description:
            'Tags that never close or close nothing, and common page problems (missing alt, lang, title, duplicate ids). valid is false when there are errors; warnings don’t count.',
        input: 'text',
        inputAbout: html,
        options: noOptions,
        shape: ({ result }) => {
            if (result.view.kind !== 'html-validate') return {};
            const { issues, ...stats } = result.view.report;
            const errors = issues.filter((i) => i.severity === 'error').length;
            return {
                valid: errors === 0,
                errors,
                warnings: issues.length - errors,
                issues,
                stats,
            };
        },
        example: {
            body: { input: '<div><span>Hello<img src="a.png"></div>' },
            result: {
                valid: false,
                errors: 1,
                warnings: 1,
                issues: [
                    {
                        severity: 'error',
                        line: 1,
                        col: 6,
                        message: '<span> is never closed',
                        hint: 'Add </span> before </div>',
                    },
                    {
                        severity: 'warning',
                        line: 1,
                        col: 17,
                        message: '<img> has no alt text',
                        hint: 'Describe the image, or alt="" if it is decoration',
                    },
                ],
                stats: { elements: 3, depth: 2, ids: 0, comments: 0, document: false },
            },
        },
    },
    {
        slug: 'compare',
        task: 'html-compare',
        summary: 'Compare',
        description:
            'Every line that differs between two HTML documents (a and b), as a list and a unified diff.',
        input: 'text',
        inputAbout: html,
        pair: true,
        ...lineCompare,
        shape: htmlCompare.shape,
        raws: htmlCompare.raws,
        example: {
            body: {
                a: '<ul>\n  <li>Home</li>\n</ul>',
                b: '<ul>\n  <li>Home</li>\n  <li>About</li>\n</ul>',
            },
            result: {
                identical: false,
                count: 1,
                changes: [{ kind: 'added', path: 'Line 3 (new)', to: '  <li>About</li>' }],
                diff: '--- a/original.html\n+++ b/changed.html\n@@ -1,3 +1,4 @@\n <ul>\n   <li>Home</li>\n+  <li>About</li>\n </ul>\n',
            },
        },
    },
];

// ---------- Text tools ----------

const CASES = TEXT_CASES.map((c) => c.value) as [
    TaskOptions['textCase'],
    ...TaskOptions['textCase'][],
];
const STEPS = CLEAN_STEPS.map((c) => c.value) as [
    TaskOptions['textClean'][number],
    ...TaskOptions['textClean'][number][],
];
const textCompare = compareParts('txt', false);

export const TEXT_ENDPOINTS: Endpoint[] = [
    {
        slug: 'ai-clean',
        task: 'text-ai-clean',
        summary: 'AI text cleaner',
        description: 'Normalize invisible characters, typography and citations in copied text.',
        input: 'text',
        output: 'text',
        options: z.object({
            steps: z
                .array(z.enum(AI_CLEAN_STEPS.map((step) => step.value)))
                .default(DEFAULT_AI_STEPS),
        }),
        apply: (options, into) => {
            into.aiClean = options.steps as TaskOptions['aiClean'];
        },
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: { body: { input: '“hello” 【4†source】' }, result: { output: '"hello"' } },
    },
    {
        slug: 'case',
        task: 'text-case',
        summary: 'Change case',
        description:
            'Each line in another case: words are found across spaces, punctuation and camelCase humps, so a list stays a list.',
        input: 'text',
        options: z.object({
            case: z
                .enum(CASES)
                .default('title')
                .describe(`The case to convert to: ${CASES.join(', ')}`),
        }),
        apply: (o, into) => {
            into.textCase = o.case as TaskOptions['textCase'];
        },
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: {
            body: { input: 'user id\nfirstName\nLAST-LOGIN at', options: { case: 'snake' } },
            result: { output: 'user_id\nfirst_name\nlast_login_at' },
        },
    },
    {
        slug: 'clean',
        task: 'text-clean',
        summary: 'Clean up',
        description:
            'Tidy text with the steps you list, always run in this order: trim-lines, spaces, empty, duplicates, numbers, tags, quotes, sort.',
        input: 'text',
        options: z.object({
            steps: z
                .array(z.enum(STEPS))
                .default(['trim-lines', 'spaces', 'empty'])
                .describe(`The steps to apply: ${STEPS.join(', ')}`),
        }),
        apply: (o, into) => {
            into.textClean = o.steps as TaskOptions['textClean'];
        },
        shape: ({ result, text }) => {
            const s = result.copy ?? '';
            return {
                output: s,
                linesBefore: text.split('\n').length,
                linesAfter: s ? s.split('\n').length : 0,
            };
        },
        example: {
            body: {
                input: '  1. banana  \n\n2. apple\n3.   banana',
                options: {
                    steps: ['trim-lines', 'spaces', 'empty', 'numbers', 'duplicates', 'sort'],
                },
            },
            result: { output: 'apple\nbanana', linesBefore: 4, linesAfter: 2 },
        },
    },
    {
        slug: 'diff',
        task: 'text-diff',
        summary: 'Compare',
        description:
            'Every line that differs between two texts (a and b), as a list and a unified diff.',
        input: 'text',
        pair: true,
        ...lineCompare,
        shape: textCompare.shape,
        raws: textCompare.raws,
        example: {
            body: { a: 'milk\neggs\nbread', b: 'milk\nbread\nbutter' },
            result: {
                identical: false,
                count: 2,
                changes: [
                    { kind: 'removed', path: 'Line 2', from: 'eggs' },
                    { kind: 'added', path: 'Line 3 (new)', to: 'butter' },
                ],
                diff: '--- a/original.txt\n+++ b/changed.txt\n@@ -1,3 +1,3 @@\n milk\n-eggs\n bread\n+butter\n',
            },
        },
    },
    ...TEXT_OPERATION_ENDPOINTS,
];

// ---------- Regex tester ----------

const carrying = <T>(copy: string, filename: string, data: T) =>
    ({
        view: { kind: 'code', text: copy, language: 'text', wrap: true },
        copy,
        filename,
        mime: 'text/plain',
        data,
    }) as TaskResult & { data: T };
const asData = (r: Ran) => (r.result as TaskResult & { data: object }).data;

type Vm = typeof import('node:vm');
let vm: Vm | undefined;
/** Run on the server with a time limit (a catastrophic pattern would block every other call). */
export async function readyRegex() {
    vm ??= await import('node:vm');
}
function limited<T>(work: () => T): T {
    if (!vm) throw new Error('Still starting; try again.');
    try {
        return vm.runInNewContext('work()', { work }, { timeout: REGEX_TIMEOUT_MS }) as T;
    } catch (e) {
        if ((e as { code?: string }).code === 'ERR_SCRIPT_EXECUTION_TIMEOUT')
            throw new Error(REGEX_TIMEOUT_MESSAGE);
        throw e;
    }
}
/** A pattern's work under the time limit: in the AI workspace's worker when set, else Node's vm. */
export async function guarded<K extends RegexWorkName>(
    name: K,
    ...args: Parameters<RegexWork[K]>
): Promise<ReturnType<RegexWork[K]>> {
    const work = REGEX_WORK[name] as (...a: unknown[]) => ReturnType<RegexWork[K]>;
    const runner = regexRunner();
    return runner
        ? ((await runner(name, args)) as ReturnType<RegexWork[K]>)
        : limited(() => work(...args));
}

export const REGEX_ENDPOINTS: Endpoint[] = [
    {
        slug: 'test',
        task: 'regex-test',
        summary: 'Test',
        description:
            'Every match of a JavaScript pattern in your text, with where it is and its groups, and the text with a replacement when you send one. Up to 10,000 matches.',
        input: 'text',
        inputAbout: 'The text to search',
        options: z.object({
            pattern: z.string().min(1).describe('The pattern, without slashes: \\d{3}-\\d{4}'),
            literal: z.boolean().default(false).describe('Search and replace plain text'),
            deleteMatches: z
                .boolean()
                .default(false)
                .describe('Replace matched text with an empty string'),
            flags: z
                .string()
                .regex(/^(?!.*(.).*\1)[gimsuy]*$/, 'flags: each of g, i, m, s, u, y at most once')
                .default('g')
                .describe('Any of g, i, m, s, u, y'),
            replace: z
                .string()
                .default('')
                .describe(
                    'Replace each match with this ($1, $<name>, $&); leave out to only match',
                ),
        }),
        ready: readyRegex,
        run: async (o, text) => {
            const literal = o.literal === true;
            const pattern = literal ? escapeRegex(o.pattern as string) : (o.pattern as string);
            const flags = o.flags as string;
            const by = o.deleteMatches ? '' : (o.replace as string);
            const { matches, error } = await guarded('match', pattern, flags, text);
            if (error) throw new Error(`This pattern doesn’t compile: ${error}`);
            const replaced =
                by || o.deleteMatches
                    ? await guarded('replace', pattern, flags, text, by, literal)
                    : null;
            return carrying(
                [
                    `/${pattern}/${flags}`,
                    ...matches.map((m) => m.text),
                    ...(replaced !== null ? ['', replaced] : []),
                ].join('\n'),
                'matches.txt',
                {
                    pattern: `/${pattern}/${flags}`,
                    count: matches.length,
                    matches,
                    ...(replaced !== null && { replaced }),
                },
            );
        },
        shape: asData,
        example: {
            body: {
                input: 'Call 555-1234 or 555-9876.',
                options: {
                    pattern: '(?<area>\\d{3})-(?<line>\\d{4})',
                    flags: 'g',
                    replace: '$<area>-XXXX',
                },
            },
            result: {
                pattern: '/(?<area>\\d{3})-(?<line>\\d{4})/g',
                count: 2,
                matches: [
                    {
                        text: '555-1234',
                        index: 5,
                        groups: [
                            { name: 'area', value: '555' },
                            { name: 'line', value: '1234' },
                        ],
                    },
                    {
                        text: '555-9876',
                        index: 17,
                        groups: [
                            { name: 'area', value: '555' },
                            { name: 'line', value: '9876' },
                        ],
                    },
                ],
                replaced: 'Call 555-XXXX or 555-XXXX.',
            },
        },
    },
    {
        slug: 'escape',
        task: 'regex-escape',
        summary: 'Escape',
        description:
            'Text to a pattern that matches it exactly (every . * + ? $ ( ) [ ] { } | \\ ^ gets a backslash), as a pattern, a JavaScript literal and a string; or a pattern back to its text.',
        input: 'text',
        options: z.object({
            mode: z
                .enum(['escape', 'unescape'])
                .default('escape')
                .describe('escape: text to pattern; unescape: pattern to text'),
        }),
        run: (o, text) => {
            const rows = escapeRows(text, o.mode as 'escape' | 'unescape');
            const data =
                o.mode === 'unescape'
                    ? { text: rows[0].value }
                    : { pattern: rows[0].value, literal: rows[1].value, string: rows[2].value };
            return carrying(rows[0].value, 'pattern.txt', data);
        },
        shape: asData,
        example: {
            body: { input: '$9.99 (VAT)' },
            result: {
                pattern: '\\$9\\.99 \\(VAT\\)',
                literal: '/\\$9\\.99 \\(VAT\\)/',
                string: '"\\\\$9\\\\.99 \\\\(VAT\\\\)"',
            },
        },
    },
];

// ---------- JavaScript ----------

const js = 'JavaScript; Format also reads most TypeScript';
const jsCompare = compareParts('js', false);

export const JS_ENDPOINTS: Endpoint[] = [
    {
        slug: 'format',
        task: 'js-format',
        summary: 'Format',
        description: 'Indent JavaScript with 2 or 4 spaces or tabs, one statement per line.',
        input: 'text',
        inputAbout: js,
        output: 'javascript',
        options: z.object({ indent }),
        apply: setIndent,
        shape: formatted,
        example: {
            body: { input: 'function add(a,b){return a+b}const sum=add(1,2);' },
            result: {
                output: 'function add(a, b) {\n  return a + b\n}\nconst sum = add(1, 2);',
                lines: 4,
                bytes: 60,
            },
        },
    },
    {
        slug: 'minify',
        task: 'js-minify',
        summary: 'Minify',
        description:
            'Shorten local names and remove comments and spaces (terser). Plain JavaScript only.',
        input: 'text',
        inputAbout: 'JavaScript (not TypeScript or JSX)',
        output: 'javascript',
        options: noOptions,
        ready: loadTerser,
        shape: minified,
        example: {
            body: {
                input: '// add two numbers\nfunction add(first, second) {\n  return first + second;\n}\nexport { add };\n',
            },
            result: {
                output: 'function n(n,r){return n+r}export{n as add};',
                bytesBefore: 92,
                bytesAfter: 44,
                savedPercent: 52,
            },
        },
    },
    {
        slug: 'validate',
        task: 'js-validate',
        summary: 'Validate',
        description:
            'Check that the code parses as JavaScript. Invalid code is still a 200: valid is false and error says where and how to fix it.',
        input: 'text',
        inputAbout: 'JavaScript (not TypeScript or JSX)',
        answersInvalid: true,
        options: noOptions,
        ready: loadTerser,
        shape: ({ result }) => {
            if (result.view.kind !== 'js-validate') return { valid: true };
            const { lines, chars, size } = result.view;
            return { valid: true, lines, chars, size };
        },
        example: {
            body: { input: 'const total = [1, 2, 3].reduce((a, b) => a + b, 0);' },
            result: { valid: true, lines: 1, chars: 51, size: '51 B' },
        },
    },
    {
        slug: 'compare',
        task: 'js-compare',
        summary: 'Compare',
        description:
            'Every line that differs between two scripts (a and b), as a list and a unified diff.',
        input: 'text',
        inputAbout: js,
        pair: true,
        ...lineCompare,
        shape: jsCompare.shape,
        raws: jsCompare.raws,
        example: {
            body: { a: 'let count = 1;\nlog(count);', b: 'let count = 2;\nlog(count);' },
            result: {
                identical: false,
                count: 1,
                changes: [
                    {
                        kind: 'changed',
                        path: 'Line 1',
                        from: 'let count = 1;',
                        to: 'let count = 2;',
                    },
                ],
                diff: '--- a/original.js\n+++ b/changed.js\n@@ -1,2 +1,2 @@\n-let count = 1;\n+let count = 2;\n log(count);\n',
            },
        },
    },
];
