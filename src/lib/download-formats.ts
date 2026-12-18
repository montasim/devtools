import { extensionFor } from '@/lib/shown-result';

const TEXT_FORMATS = [
    'Text (.txt)',
    'Markdown (.md)',
    'HTML page (.html)',
    'PDF document (.pdf)',
    'Word (.docx)',
    'Image (.png)',
];

const DATA_FORMATS = ['PDF document (.pdf)', 'Word (.docx)', 'Image (.png)'];

const DATA = new Set(['json', 'csv', 'tsv', 'yaml', 'xml']);

const TEXTUAL = new Set([
    'txt',
    'md',
    'html',
    'diff',
    'css',
    'js',
    'ts',
    'sql',
    'log',
    'ics',
    'srt',
    'vtt',
    'sh',
    'swift',
    'mmd',
    'docx',
    'pdf',
    ...DATA,
]);

export function missingFormats(labels: string[]) {
    const printed = labels.some((label) => /^print/i.test(label));
    const kinds = labels.filter((label) => !/^print/i.test(label)).map(extensionFor);
    if (kinds.length === 0 || !kinds.every((kind) => TEXTUAL.has(kind))) return [];
    const family =
        kinds.some((kind) => DATA.has(kind)) && !kinds.includes('txt')
            ? DATA_FORMATS
            : TEXT_FORMATS;
    return family.filter((format) => {
        const kind = extensionFor(format);
        return !kinds.includes(kind) && !(kind === 'pdf' && printed);
    });
}

console.assert(
    missingFormats(['Text', 'Markdown']).join() ===
        'HTML page (.html),PDF document (.pdf),Word (.docx),Image (.png)',
    'text gets every text format',
);
console.assert(
    missingFormats(['JSON (.json)']).join() === 'PDF document (.pdf),Word (.docx),Image (.png)',
    'data gets the document formats',
);
console.assert(
    missingFormats(['Word (.docx)', 'Print or save as PDF']).join() ===
        'Text (.txt),Markdown (.md),HTML page (.html),Image (.png)',
    'printing already makes the PDF',
);
console.assert(missingFormats(['PNG image (.png)']).length === 0, 'pictures keep their own');
console.assert(missingFormats([]).length === 0, 'nothing to download stays empty');
