import { z } from 'zod';

import { optimizeSvg } from '@/lib/svg-optimize';
import { fail, sizeChange, textTool } from '@/tools/dev/text-tool';

const remove = (what: string) => z.boolean().default(true).describe(`Take out ${what}`);

export const svgOptimizer = textTool({
    id: 'svg-optimizer',
    description: 'Make an SVG smaller: round its numbers and take out what editors leave behind.',
    options: {
        precision: z.number().int().min(0).max(8).default(2).describe('Decimals kept in numbers'),
        beautify: z.boolean().default(false).describe('Put each tag on its own line'),
        comments: remove('comments'),
        metadata: remove('metadata, titles and descriptions'),
        'editor-data': remove('data from Inkscape, Sketch and other editors'),
        'empty-groups': remove('groups with nothing in them'),
        'xml-declaration': remove('the XML declaration'),
        doctype: remove('the doctype'),
    },
    run: (text, options) => {
        if (!/<svg[\s>]/i.test(text))
            fail(
                'Not an SVG',
                'There is no <svg> element. Paste the whole file, from <svg to </svg>.',
            );
        if (!/<\/svg\s*>|<svg[^>]*\/>/i.test(text))
            fail('The SVG is cut off', 'There is no closing </svg>. Paste the whole file.');
        return optimizeSvg(text.trim(), {
            precision: options.precision,
            beautify: options.beautify,
            comments: options.comments,
            metadata: options.metadata,
            editorData: options['editor-data'],
            emptyGroups: options['empty-groups'],
            xmlDeclaration: options['xml-declaration'],
            doctype: options.doctype,
        }).join('\n');
    },
    summary: sizeChange,
    downloads: ['SVG'],
    api: ['svg-optimizer', 'optimize'],
    examples: [
        [
            '<svg viewBox="0 0 10 10"><!-- dot --><g></g>\n  <circle r="2.0049"/></svg>',
            {},
            '<svg viewBox="0 0 10 10"><circle r="2"/></svg>',
        ],
    ],
});
