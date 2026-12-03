import { z } from 'zod';

import { markdownStats } from '@/features/json/engine';

import { compareParts, type Endpoint, noOptions } from './endpoint';

/** The Markdown tool's REST API (/api/v1/tools/markdown/<slug>): one endpoint per task on the page. */

const about = 'Markdown text';
const compare = compareParts('md', false);
const doc = '# Notes\n\nSome **bold** text and a [link](https://example.com).\n\n- one\n- two';

export const MARKDOWN_ENDPOINTS: Endpoint[] = [
    {
        slug: 'preview',
        task: 'md-preview',
        summary: 'Preview',
        description:
            'The page as HTML, as the preview draws it, with words, characters, lines, headings and reading time.',
        input: 'text',
        inputAbout: about,
        output: 'html',
        options: noOptions,
        shape: ({ result, text }) => ({ output: result.copy ?? '', stats: markdownStats(text) }),
        example: {
            body: { input: doc },
            result: {
                output: '<h1>Notes</h1>\n<p>Some <strong>bold</strong> text and a <a href="https://example.com">link</a>.</p>\n<ul>\n<li>one</li>\n<li>two</li>\n</ul>',
                stats: { words: 12, chars: 75, lines: 6, headings: 1, minutes: 1 },
            },
        },
    },
    {
        slug: 'to-html',
        task: 'md-to-html',
        summary: 'To HTML',
        description: 'The Markdown as HTML, ready to paste into a page.',
        input: 'text',
        inputAbout: about,
        output: 'html',
        options: noOptions,
        shape: ({ result }) => ({ output: result.copy ?? '' }),
        example: {
            body: { input: doc },
            result: {
                output: '<h1>Notes</h1>\n<p>Some <strong>bold</strong> text and a <a href="https://example.com">link</a>.</p>\n<ul>\n<li>one</li>\n<li>two</li>\n</ul>',
            },
        },
    },
    {
        slug: 'compare',
        task: 'md-compare',
        summary: 'Compare',
        description:
            'Every line that differs between two Markdown texts (a and b), as a list and a unified diff.',
        input: 'text',
        inputAbout: about,
        pair: true,
        options: z.object({
            ignoreSpace: z
                .boolean()
                .default(false)
                .describe('Spacing and blank lines don’t count as differences'),
            ignoreCase: z.boolean().default(false).describe('Compare without case'),
        }),
        apply: (o, into) => {
            into.compare = {
                ...into.compare,
                ignoreSpace: o.ignoreSpace as boolean,
                ignoreCase: o.ignoreCase as boolean,
            };
        },
        shape: compare.shape,
        raws: compare.raws,
        example: {
            body: { a: '# Notes\n\n- one\n- two', b: '# Notes\n\n- one\n- three' },
            result: {
                identical: false,
                count: 1,
                changes: [{ kind: 'changed', path: 'Line 4', from: '- two', to: '- three' }],
                diff: '--- a/original.md\n+++ b/changed.md\n@@ -1,4 +1,4 @@\n # Notes\n \n - one\n-- two\n+- three\n',
            },
        },
    },
];
