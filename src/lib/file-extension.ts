const EXTENSIONS: Record<string, string> = {
    'All takes': '.zip',
    'As cURL': '.sh',
    'As fetch': '.js',
    'CSS variables': '.css',
    'Crontab line': '.txt',
    'Each image separately': '.png',
    'HTML report': '.html',
    'JSON, formatted': '.json',
    'JSON, minified': '.json',
    'Latest take': '.webm',
    'Matches as CSV': '.csv',
    'Matches as JSON': '.json',
    'Mermaid source': '.mmd',
    'One PDF': '.pdf',
    'Pages as images': '.zip',
    'Project as ZIP': '.zip',
    'Schedule as CSV': '.csv',
    'Selected pages only': '.pdf',
    'Selection as binary': '.bin',
    'Single HTML file': '.html',
    'Summary as text': '.txt',
    'Text file': '.txt',
    'ZIP of 24 images': '.zip',
    'systemd timer': '.timer',
    CSS: '.css',
    CSV: '.csv',
    Excel: '.xlsx',
    GIF: '.gif',
    HTML: '.html',
    JPEG: '.jpg',
    JSON: '.json',
    M4A: '.m4a',
    MP3: '.mp3',
    MP4: '.mp4',
    Markdown: '.md',
    PDF: '.pdf',
    PNG: '.png',
    SVG: '.svg',
    SwiftUI: '.swift',
    TSV: '.tsv',
    Tailwind: '.js',
    Text: '.txt',
    WAV: '.wav',
    WebM: '.webm',
    WebP: '.webp',
};

const INLINE = /\s*\((\.[a-z0-9]+)\)$/i;

export function splitFormat(label: string): { name: string; extension?: string } {
    const inline = INLINE.exec(label);
    if (inline) return { name: label.replace(INLINE, ''), extension: inline[1].toLowerCase() };
    return { name: label, extension: EXTENSIONS[label] };
}

console.assert(splitFormat('PNG').extension === '.png', 'format names map to extensions');
console.assert(
    splitFormat('Report (.txt)').name === 'Report' &&
        splitFormat('Report (.txt)').extension === '.txt',
    'an extension written in the label moves out of it',
);
console.assert(splitFormat('Print').extension === undefined, 'labels without a file have none');
