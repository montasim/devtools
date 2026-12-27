const BY_EXTENSION: Record<string, string> = {
    png: 'png',
    jpg: 'jpg',
    jpeg: 'jpg',
    webp: 'webp',
    gif: 'gif',
    svg: 'svg',
    ico: 'favicon',
    pdf: 'pdf',
    json: 'json',
    csv: 'csv',
    tsv: 'csv',
    xml: 'xml',
    yaml: 'yaml',
    yml: 'yaml',
    md: 'markdown',
    markdown: 'markdown',
    txt: 'text',
    zip: 'zip',
    ttf: 'font',
    otf: 'font',
    woff: 'font',
    woff2: 'font',
    doc: 'word',
    docx: 'word',
    xls: 'excel',
    xlsx: 'excel',
    xlsm: 'excel',
    xlsb: 'excel',
    ods: 'excel',
    numbers: 'excel',
    parquet: 'parquet',
    pq: 'parquet',
    html: 'html',
    htm: 'html',
    eml: 'email',
    msg: 'email',
    har: 'har viewer',
    sql: 'sql',
    db: 'sqlite',
    db3: 'sqlite',
    sqlite: 'sqlite',
    sqlite3: 'sqlite',
    tex: 'latex',
};

const BY_KIND: [string, string][] = [
    ['image/', 'image'],
    ['video/', 'video'],
    ['audio/', 'audio'],
    ['text/', 'text'],
];

export function dropQuery(name: string, type: string): string {
    const extension = name.includes('.') ? (name.split('.').pop() ?? '').toLowerCase() : '';
    return (
        BY_EXTENSION[extension] ??
        BY_KIND.find(([prefix]) => type.startsWith(prefix))?.[1] ??
        'file'
    );
}

console.assert(dropQuery('Photo.JPEG', 'image/jpeg') === 'jpg', 'extensions map case-blind');
console.assert(dropQuery('IMG_1.heic', 'image/heic') === 'image', 'unknown images fall back');
console.assert(dropQuery('clip.mov', 'video/quicktime') === 'video', 'video by type');
console.assert(dropQuery('budget.ods', '') === 'excel', 'every spreadsheet finds Excel tools');
console.assert(dropQuery('README', '') === 'file', 'unknown files still search');

const PASTED_TOOLS: Record<string, string[]> = {
    jwt: ['jwt-decoder', 'token-inspector'],
    curl: ['curl-converter'],
    url: ['url-parser', 'url-cleaner', 'query-string-parser', 'url-decoder', 'url-encoder'],
    timestamp: ['timestamp-converter', 'unix-timestamp'],
    base64: ['base64-decoder'],
    tsv: ['tsv-to-csv', 'csv-studio', 'csv-viewer', 'csv-delimiter-converter'],
    sql: [],
    yaml: [],
    md: [],
};

export const pastedTools = (name: string): string[] | undefined =>
    PASTED_TOOLS[/^pasted\.(\w+)$/.exec(name)?.[1] ?? ''];

const TABLES = ['pivot-table', 'combine-tables', 'compare-tables'];

const ALSO_OPENS: Record<string, string[]> = {
    excel: [
        'excel-viewer',
        'excel-to-pdf',
        ...TABLES,
        'csv-studio',
        'csv-charts',
        'chart-generator',
    ],
    csv: [...TABLES, 'chart-generator'],
    sqlite: ['database-studio', 'file-inspector', 'hex-viewer'],
    sql: ['database-studio'],
    yaml: ['kubernetes-checker'],
};

export const sheetTools = (kind: string) => ALSO_OPENS[kind] ?? [];

const SAME_FORMAT: Record<string, string> = { jpeg: 'jpg', images: 'image' };

export function opensFile(toolName: string, kind: string) {
    const from = /^(\S+) to /i.exec(toolName)?.[1].toLowerCase();
    if (!from) return true;
    const format = SAME_FORMAT[from] ?? from;
    return format === kind || format === 'image' || format === 'file';
}

console.assert(
    opensFile('PNG to JPG', 'png') &&
        !opensFile('GIF to PNG', 'png') &&
        !opensFile('JPEG to PNG', 'png') &&
        opensFile('Image resizer', 'png') &&
        opensFile('Image to ASCII art', 'png'),
    'a dropped file is offered only to tools that start from it',
);
