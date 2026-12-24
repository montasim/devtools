import { escapeHtml } from '@/lib/markdown';

export const XML_UNSAFE = /[^\t\n\r -\ud7ff\ue000-\ufffd]/g;
export const xmlText = (text: string) => escapeHtml(text.replace(XML_UNSAFE, ''));

console.assert(
    xmlText('a\u0001<b>&"') === 'a&lt;b&gt;&amp;&quot;',
    'text is safe inside Office and e-book files',
);
