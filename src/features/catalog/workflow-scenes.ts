import type { TaskId } from '@/features/json/tasks/registry';

export type WorkflowScene = readonly [
    kind:
        | 'document'
        | 'pages'
        | 'transfer'
        | 'table'
        | 'chart'
        | 'code'
        | 'text'
        | 'design'
        | 'file'
        | 'calculate'
        | 'social'
        | 'secure'
        | 'audio'
        | 'video'
        | 'symbol',
    detail: string,
    output?: string,
];

const pdf: Partial<Record<TaskId, WorkflowScene>> = {
    'pdf-workflow-editor': ['document', 'PDF', 'edit'],
    'pdf-workflow-studio': ['pages', '1 2 3', 'grid'],
    'pdf-workflow-viewer': ['document', 'PDF', 'view'],
    'pdf-workflow-compress': ['transfer', '8 MB', '2 MB'],
    'pdf-workflow-merge': ['pages', '1 2 →', 'merge'],
    'pdf-workflow-split': ['pages', '1 | 2', 'split'],
    'pdf-workflow-extract-pages': ['pages', '1 2 3', 'extract'],
    'pdf-workflow-delete-pages': ['pages', '1 × 3', 'delete'],
    'pdf-pages': ['pages', '3 1 2', 'reorder'],
    'pdf-workflow-duplicate-pages': ['pages', '1 2 2', 'duplicate'],
    'pdf-workflow-reverse-pages': ['pages', '3 2 1', 'reverse'],
    'pdf-workflow-annotator': ['document', 'PDF', 'highlight'],
    'pdf-workflow-sign': ['document', 'PDF', 'sign'],
    'pdf-to-text': ['transfer', 'PDF', 'TXT'],
    'pdf-workflow-metadata-info': ['document', 'Info'],
    'pdf-metadata': ['transfer', 'Info', '∅'],
    'pdf-workflow-size-analyzer': ['chart', 'MB'],
    'pdf-workflow-watermark': ['document', 'Draft', 'watermark'],
    'pdf-workflow-page-numbers': ['document', '01', 'footer'],
    'pdf-workflow-screenshot': ['document', 'PDF', 'capture'],
    'pdf-workflow-remove-range': ['pages', '2 – 4', 'delete'],
    'pdf-workflow-compare': ['pages', 'A ≠ B', 'compare'],
    'pdf-redact': ['document', 'PDF', 'redact'],
    'pdf-workflow-header-footer': ['document', 'PDF', 'header-footer'],
    'pdf-workflow-add-date': ['document', 'Dec 7', 'footer'],
    'pdf-workflow-bates': ['document', '00001', 'footer'],
    'pdf-workflow-flatten-form': ['document', 'Form', 'form'],
    'pdf-workflow-structure': ['code', 'Root', '└ Pages'],
    'pdf-workflow-page-count': ['pages', '1 2 3', 'count'],
    'pdf-workflow-page-size': ['document', 'A4', 'measure'],
    'pdf-workflow-version': ['document', 'PDF 1.7'],
    'pdf-workflow-fonts': ['document', 'Aa', 'type'],
    'pdf-workflow-attachments': ['document', 'PDF', 'attachment'],
    'pdf-workflow-color-spaces': ['design', 'CMYK'],
    'text-to-pdf': ['transfer', 'TXT', 'PDF'],
    'md-to-pdf': ['transfer', 'MD', 'PDF'],
    'md-to-word': ['transfer', 'MD', 'DOCX'],
    'pdf-workflow-excel-to-pdf': ['transfer', 'XLSX', 'PDF'],
    'pdf-workflow-word-to-markdown': ['transfer', 'DOCX', 'MD'],
    'pdf-workflow-to-markdown': ['transfer', 'PDF', 'MD'],
    'pdf-workflow-rasterize': ['transfer', 'PDF', 'Image PDF'],
    'pdf-workflow-grayscale': ['transfer', 'Color', 'B&W'],
    'pdf-workflow-word-to-pdf': ['transfer', 'DOCX', 'PDF'],
    'pdf-workflow-powerpoint-to-pdf': ['transfer', 'PPTX', 'PDF'],
    'pdf-workflow-word-count': ['document', '120 words', 'footer'],
    'pdf-workflow-to-html': ['transfer', 'PDF', 'HTML'],
    'pdf-workflow-presentation': ['video', '▶', 'presentation'],
    'pdf-workflow-to-webp': ['transfer', 'PDF', 'WebP'],
    'pdf-workflow-to-jpg': ['transfer', 'PDF', 'JPG'],
    'pdf-workflow-to-png': ['transfer', 'PDF', 'PNG'],
    'pdf-workflow-odd-even': ['pages', '1 3 5', 'extract'],
    'pdf-unlock': ['secure', 'PDF', 'unlock'],
    'pdf-protect': ['secure', 'PDF', 'lock'],
    'pdf-change-password': ['secure', '••• →', 'key'],
    'pdf-restrict': ['secure', 'PDF', 'restrict'],
    'pdf-workflow-n-up': ['pages', '1 2 3 4', 'grid'],
    'pdf-workflow-booklet': ['pages', 'A B', 'booklet'],
    'pdf-workflow-crop': ['document', 'PDF', 'crop'],
    'pdf-workflow-resize': ['transfer', 'A4', 'A5'],
    'pdf-workflow-margins': ['document', 'PDF', 'measure'],
    'pdf-workflow-interleave': ['pages', 'A 1 B 2', 'reorder'],
    'latex-compile': ['code', '\\LaTeX', '∫ f(x) dx'],
};

const data: Partial<Record<TaskId, WorkflowScene>> = {
    'csv-studio': ['table', 'CSV'],
    'csv-table': ['table', 'A · B · C', 'sort'],
    format: ['code', '{', '  "id": 1'],
    'csv-analyze': ['table', '∑', 'highlight'],
    'csv-clean': ['table', '✓', 'highlight'],
    'csv-charts': ['chart', 'CSV'],
    'csv-duplicates': ['table', '2×', 'duplicate'],
    'csv-missing': ['table', '∅', 'missing'],
    'csv-split': ['table', '←│→', 'split'],
    'csv-merge': ['table', '→│←', 'merge'],
    'csv-sort-filter': ['table', '↑ ↓', 'sort'],
    'csv-to-json': ['transfer', 'CSV', 'JSON'],
    csv: ['transfer', 'JSON', 'CSV'],
    validate: ['code', '{…}', '✓ Valid'],
    tree: ['code', '▾ root', '└ id: 1'],
    schema: ['code', '{ schema }', 'type: string'],
    compare: ['code', '− "a": 1', '+ "a": 2'],
    'csv-from-tsv': ['transfer', 'TSV', 'CSV'],
    'csv-to-tsv': ['transfer', 'CSV', 'TSV'],
    'csv-format': ['transfer', 'a,b', 'a;b'],
    'csv-validate': ['table', 'CSV ✓'],
    'stats-summary': ['chart', 'x̄'],
    'stats-deviation': ['chart', 'σ', 'spread'],
    'stats-percentile': ['chart', '%', 'percentile'],
    'yaml-to-json': ['transfer', 'YAML', 'JSON'],
    minify: ['code', '{ "a": 1 }', '{"a":1}'],
    'json-sort-keys': ['code', 'b, a, c', 'a, b, c'],
    'json-flatten': ['transfer', '{a:{b}}', 'a.b'],
    'json-unflatten': ['transfer', 'a.b', '{a:{b}}'],
    escape: ['code', 'Line 1', '\\nLine 2'],
    unescape: ['code', '\\nLine 2', 'Line 2'],
    'json-query': ['code', '$.items[*]', '→ [1, 2]'],
    typescript: ['transfer', 'JSON', 'TS'],
    'csv-to-sql': ['transfer', 'CSV', 'SQL'],
    'json-to-sql': ['transfer', 'JSON', 'SQL'],
    'sample-generate': ['table', 'Mock', 'sort'],
    'sample-mock-csv': ['table', 'Mock CSV'],
};

const examples: Partial<Record<TaskId, WorkflowScene>> = {
    'xml-format': ['code', '<root>', '  <item/>'],
    'yaml-format': ['code', 'items:', '  - one'],
    'sql-format': ['code', 'SELECT *', 'FROM items'],
    'b64-encode': ['transfer', 'Hi', 'SGk='],
    'b64-decode': ['transfer', 'SGk=', 'Hi'],
    'url-encode': ['transfer', 'a b', 'a%20b'],
    'url-decode': ['transfer', 'a%20b', 'a b'],
    'html-encode': ['transfer', '<', '&lt;'],
    'html-decode': ['transfer', '&lt;', '<'],
    'uni-lookup': ['text', 'U+0041', 'preview'],
    'emoji-browse': ['text', '🙂 ✨', 'preview'],
    'fancy-generate': ['text', '𝓐𝓪', 'preview'],
    'leet-encode': ['transfer', 'leet', '1337'],
    'art-generate': ['code', ' /\\_/\\', '( o.o )'],
    'regex-test': ['code', '/[a-z]+/g', '✓ match'],
    'text-diff': ['code', '− old line', '+ new line'],
    'api-request': ['code', 'GET /items', '200 OK'],
    'curl-convert': ['transfer', 'cURL', 'HTTP'],
    'developer-generate': ['code', '$ curl', 'https://…'],
    'color-picker': ['design', '#80D2A6', 'pick'],
    'color-palette': ['design', 'RGB'],
    'design-gradient': ['design', '∇', 'gradient'],
    'design-shadow': ['design', '▣', 'shadow'],
    'design-border-radius': ['design', 'r', 'radius'],
    'design-contrast': ['design', 'Aa', 'contrast'],
    'svg-preview': ['design', 'SVG', 'preview'],
    'design-svg-inspector': ['code', '<svg>', '└ <path>'],
    'text-clean': ['text', 'Aa', 'clean'],
    'md-preview': ['text', '# Heading', 'preview'],
    'text-word-count': ['text', '42 words', 'count'],
    'timestamp-convert': ['transfer', '1704…', 'UTC'],
    'utility-scientific': ['calculate', '√64 = 8'],
    'utility-measure': ['transfer', '1 km', '1000 m'],
    'utility-length': ['transfer', '1 m', '100 cm'],
    'utility-weight': ['transfer', '1 kg', '1000 g'],
    'utility-temperature': ['transfer', '0°C', '32°F'],
    'utility-speed': ['transfer', '1 m/s', '3.6 km/h'],
    'utility-area': ['transfer', '1 m²', '10⁴ cm²'],
    'utility-volume': ['transfer', '1 L', '1,000 mL'],
    'unit-data': ['transfer', '1 MiB', '1024 KiB'],
    'social-image-maker': ['social', '＋', 'square'],
    'social-image-resizer': ['social', '↗', 'square'],
    'social-utm': ['code', '?utm_source', '=newsletter'],
    'password-generate': ['secure', '••••••••', 'lock'],
    'passphrase-generate': ['secure', 'word–word', 'key'],
    'random-string': ['secure', 'X7p4…', 'random'],
    'random-pin': ['secure', '0 4 8 2', 'lock'],
    'totp-code': ['secure', '123 456', 'time'],
    'media-workflow-audio-inspector': ['audio', '44.1 kHz', 'inspect'],
    'media-workflow-waveform': ['audio', '', 'wave'],
    'media-workflow-audio-trim': ['audio', '↔', 'trim'],
    'media-workflow-spectrogram': ['audio', 'Hz', 'spectrum'],
    'media-workflow-audio-fade': ['audio', '↗ ↘', 'fade'],
    'media-workflow-audio-join': ['audio', '+', 'join'],
    'media-workflow-audio-speed': ['audio', '1.5×', 'fast'],
    'media-workflow-audio-reverse': ['audio', '←', 'reverse'],
    'media-workflow-audio-to-wav': ['transfer', 'MP3', 'WAV'],
    'media-workflow-video-convert': ['transfer', 'WebM', 'MP4'],
    'media-workflow-video-to-gif': ['transfer', 'MP4', 'GIF'],
    'media-workflow-video-trim': ['video', '↔', 'trim'],
    'media-workflow-video-crop': ['video', '⌗', 'crop'],
    'media-workflow-video-resize': ['video', '↗', 'crop'],
    'media-workflow-video-compress': ['transfer', '24 MB', '8 MB'],
    'media-workflow-video-speed': ['video', '2×'],
    'media-workflow-video-rotate': ['video', '↻'],
    'media-workflow-video-mute': ['video', ' ♪ ×'],
};

const kindByCategory = {
    images: 'symbol',
    pdf: 'document',
    data: 'table',
    developer: 'code',
    text: 'text',
    design: 'design',
    files: 'file',
    utilities: 'calculate',
    business: 'calculate',
    social: 'social',
    security: 'secure',
    media: 'audio',
} satisfies Record<string, WorkflowScene[0]>;

export type IllustratedCollection = keyof typeof kindByCategory;

const formats = /^(?:[a-z][\w+.]{0,7}|\.\w+) (?:to|⇄|↔) (?:[a-z][\w+.]{0,7}|\.\w+)(?:\b|$)/i;
const actionWords =
    /\b(generator|calculator|converter|formatter|viewer|inspector|analyzer|tester|builder|checker|helper|extractor|reference|lookup|tool)\b/gi;

export function workflowScene(
    category: IllustratedCollection,
    task: TaskId,
    name: string,
): WorkflowScene {
    const curated =
        (category === 'pdf' ? pdf[task] : category === 'data' ? data[task] : undefined) ??
        examples[task] ??
        data[task];
    if (curated) return curated;

    const pair = name.match(formats)?.[0].split(/ (?:to|⇄|↔) /i);
    if (pair) return ['transfer', pair[0], pair[1]];

    const detail =
        name
            .split(/\s+[(/]|, /)[0]
            .replace(actionWords, '')
            .trim() || name;
    if (task.startsWith('zip-')) return ['file', 'ZIP', task.slice(4)];
    if (task.startsWith('business-')) return ['document', detail, 'receipt'];
    if (/video|screen recorder|webcam/i.test(name)) return ['video', detail];
    if (/preview|thumbnail|banner|post|story|picture/i.test(name) && category === 'social')
        return [
            'social',
            detail,
            /story/i.test(name)
                ? 'story'
                : /banner|header|thumbnail/i.test(name)
                  ? 'wide'
                  : 'square',
        ];
    if (/date|timer|stopwatch|time zone|timezone|clock/i.test(name))
        return ['symbol', detail, 'time'];
    if (/\b(archive|file|folder|zip|mime)\b/i.test(name)) return ['file', detail];
    if (
        /\b(chart|percentile|rate|interest|revenue|growth|break-even|deviation)\b/i.test(name) &&
        category !== 'text'
    )
        return ['chart', detail];
    if (/\b(uri|url|http|dns|webhook|websocket|curl|ip address)\b/i.test(name))
        return ['code', detail, '→'];
    if (category === 'security' || /password|key pair|encrypt|decrypt/i.test(name))
        return [
            'secure',
            detail,
            /decrypt|unlock/i.test(name) ? 'unlock' : /key/i.test(name) ? 'key' : 'lock',
        ];
    return [kindByCategory[category], detail];
}
