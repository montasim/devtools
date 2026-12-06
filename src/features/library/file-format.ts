import { TASKS, type InputKind, type TaskId } from '@/features/json/tasks/registry';

type Format = {
    name: string;
    task: TaskId;
    extensions: RegExp;
    mime?: RegExp;
    inputs?: readonly InputKind[];
    file?: true;
};

const formats: Format[] = [
    {
        name: 'PDF',
        task: 'pdf-pages',
        extensions: /\.pdf$/i,
        mime: /^application\/pdf$/,
        file: true,
    },
    {
        name: 'JSON',
        task: 'format',
        extensions: /\.json$/i,
        mime: /^application\/(?:[^;]+\+)?json$/,
        inputs: ['json', 'yaml'],
    },
    {
        name: 'XML',
        task: 'xml-format',
        extensions: /\.(xml|rss|atom|xsd|xsl|xslt)$/i,
        mime: /^(?:text|application)\/(?:[^;]+\+)?xml$/,
        inputs: ['xml'],
    },
    {
        name: 'CSV or TSV',
        task: 'csv-table',
        extensions: /\.(csv|tsv)$/i,
        mime: /^text\/(?:csv|tab-separated-values)$/,
        inputs: ['csv'],
    },
    {
        name: 'YAML',
        task: 'yaml-format',
        extensions: /\.ya?ml$/i,
        mime: /^(?:application|text)\/(?:x-)?yaml$/,
        inputs: ['yaml'],
    },
    {
        name: 'TOML',
        task: 'toml-format',
        extensions: /\.toml$/i,
        mime: /^(?:application|text)\/toml$/,
        inputs: ['toml'],
    },
    {
        name: 'HTML',
        task: 'html-format',
        extensions: /\.html?$/i,
        mime: /^text\/html$/,
        inputs: ['html', 'html-encoded'],
    },
    {
        name: 'CSS',
        task: 'css-format',
        extensions: /\.css$/i,
        mime: /^text\/css$/,
        inputs: ['css'],
    },
    {
        name: 'JavaScript',
        task: 'js-format',
        extensions: /\.(?:[cm]?js|jsx|tsx?)$/i,
        mime: /^(?:application|text)\/javascript$/,
        inputs: ['javascript', 'js-strict'],
    },
    {
        name: 'Markdown',
        task: 'md-preview',
        extensions: /\.(?:md|markdown)$/i,
        mime: /^text\/markdown$/,
        inputs: ['markdown'],
    },
    { name: 'SQL', task: 'sql-format', extensions: /\.sql$/i, inputs: ['sql', 'sql-ddl'] },
    {
        name: 'SVG',
        task: 'svg-optimize',
        extensions: /\.svg$/i,
        mime: /^image\/svg\+xml$/,
        inputs: ['xml'],
        file: true,
    },
    { name: 'Spreadsheet', task: 'csv-from-excel', extensions: /\.(xlsx?|xlsm|ods)$/i, file: true },
    {
        name: 'Email message',
        task: 'mail-read',
        extensions: /\.(eml|msg)$/i,
        mime: /^(?:message\/rfc822|application\/vnd\.ms-outlook)$/,
        file: true,
    },
    { name: 'HAR capture', task: 'har-view', extensions: /\.har$/i, file: true },
    {
        name: 'Image',
        task: 'image-resize',
        extensions: /\.(png|jpe?g|webp|gif|avif|bmp|ico|heic|heif)$/i,
        mime: /^image\//,
        file: true,
    },
    {
        name: 'Video',
        task: 'video-clean',
        extensions: /\.(mp4|mov|qt|m4v|3gp|3g2|mkv|webm)$/i,
        mime: /^video\/(?:mp4|quicktime|x-m4v|3gpp2?|x-matroska|webm)$/,
        file: true,
    },
];

const byTask = (task: TaskId) => formats.find((format) => format.task === task);

/** Prefer distinctive content, then the filename and MIME type. Plain text is ambiguous. */
export async function detectFileFormat(file: File): Promise<Format | undefined> {
    const head = (await file.slice(0, 1024).text()).trimStart();
    if (head.startsWith('%PDF-')) return byTask('pdf-pages');
    if (/^(?:<\?xml[^>]*>\s*)?<svg(?:\s|>)/i.test(head)) return byTask('svg-optimize');
    if (/^<!doctype\s+html\b|^<html(?:\s|>)/i.test(head)) return byTask('html-format');
    if (/^<\?xml\b/i.test(head)) return byTask('xml-format');
    const named = formats.find((format) => format.extensions.test(file.name));
    if (named?.task === 'format' || !named) {
        const root = /^<([A-Za-z_][\w:.-]*)(?:\s|\/?>)/.exec(head)?.[1];
        if (root && (head.includes('</' + root + '>') || /^<[^>]+\/>\s*$/.test(head))) {
            return byTask('xml-format');
        }
    }
    return (
        named ??
        formats.find((format) => format.mime?.test(file.type.split(';', 1)[0].toLowerCase()))
    );
}

const binaryReaders = new Set<TaskId>([
    'pdf-pages',
    'mail-read',
    'har-view',
    'csv-from-excel',
    'video-clean',
    'image-metadata-clean',
    'qr-read',
    'cert-details',
    'cert-decode',
    'asn-inspect',
    'msgpack-decode',
    'cbor-decode',
    'protobuf-decode',
]);
const anyFile = new Set<TaskId>(['b64-encode', 'b64-from-file', 'check-crc']);
const typedEditors: Partial<Record<TaskId, InputKind>> = {
    'xml-inspect': 'xml',
    'csv-to-excel': 'csv',
    'jq-run': 'json',
    'msgpack-encode': 'json',
    'cbor-encode': 'json',
    'web-playground': 'html',
    'web-live': 'html',
};

export function acceptsFileFormat(task: TaskId, format: Format): boolean {
    const def = TASKS[task];
    const tool = def.tool;
    const input = typedEditors[task] ?? def.input;
    if (anyFile.has(task) || task === format.task) return true;
    if (tool === 'pdf' && ['image-resize', 'svg-optimize'].includes(format.task)) return true;
    if (
        (tool === 'image' || task === 'qr-read') &&
        (format.task === 'image-resize' || format.task === 'svg-optimize')
    )
        return true;
    if (task === 'har-view' && format.task === 'format') return true;
    if (binaryReaders.has(task) || tool === 'image') return false;
    if (tool === 'svg-optimizer')
        return format.task === 'svg-optimize' || format.task === 'xml-format';
    if (format.task === 'svg-optimize')
        return input === 'xml' || input === 'html' || input === 'text';
    return !format.file && (input === 'text' || !!format.inputs?.includes(input));
}
