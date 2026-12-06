import { generateHead, headOptions, type HeadOptions } from '@/features/utilities/html-head';

import { type Endpoint, output } from './endpoint';
import { carrying } from './generators-endpoints';

export const HTML_HEAD_ENDPOINTS: Endpoint[] = [
    {
        slug: 'generate',
        task: 'html-head-generate',
        summary: 'Generate HTML head',
        description:
            'Build HTML metadata with optional canonical, favicon, robots and Open Graph tags.',
        input: 'none',
        output: 'html',
        options: headOptions,
        run: (options) => {
            const html = generateHead(options as HeadOptions);
            return carrying(html, 'head.html', { output: html }, 'text/html;charset=utf-8');
        },
        shape: output,
        example: {
            body: { options: { title: 'Studio & Co.' } },
            result: {
                output: '<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>Studio &amp; Co.</title>\n</head>',
            },
        },
    },
];
