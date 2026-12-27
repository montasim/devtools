import SETTINGS from '@/data/tool-settings.json' with { type: 'json' };
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

export type FieldFormat =
    | 'address'
    | 'web'
    | 'request'
    | 'socket'
    | 'ice'
    | 'host'
    | 'ip'
    | 'cidr'
    | 'email'
    | 'phone'
    | 'latitude'
    | 'longitude'
    | 'zone'
    | 'date'
    | 'month'
    | 'day'
    | 'pages'
    | 'json'
    | 'amount'
    | 'percent'
    | 'octal'
    | 'apiKey'
    | 'linkPassword';

export type SettingField = {
    key: string;
    l: string;
    k: string;
    i?: string | number | boolean;
    c?: string[];
    u?: string;
    min?: number;
    max?: number | string;
    view?: number;
    when?: string;
    d?: string;
    ph?: string;
    opt?: number;
    own?: number;
    req?: number | string;
    fmt?: FieldFormat;
    pick?: 'date' | 'time';
};

export type SubTool = { name: string; f: SettingField[] };

export type ToolSettings = { n: string; f: SettingField[]; tl?: SubTool[]; out?: string[] };

const ALL = SETTINGS as Record<string, ToolSettings>;

console.assert(
    Object.values(ALL).every((tool) =>
        [...tool.f, ...(tool.tl ?? []).flatMap((sub) => sub.f)].every(
            (field) => field.k !== 'file' || Boolean(field.u),
        ),
    ),
    'every file setting names its largest file size',
);

export const EXAMPLE_TOOLS: Record<string, string> = {
    'text-xform': 'text-cleaner',
    'pdf-read': 'redact-pdf',
    'pdf-org': 'merge-pdf',
    'media-rec': 'screen-recorder',
    'text-doc': 'markdown-to-html',
    'text-diff': 'text-diff',
    'data-json': 'json-viewer',
    'dev-play': 'regex-tester',
    'dev-build': 'cron-expression-helper',
    'dev-net': 'http-client',
    'dev-ref': 'http-status-codes',
    'dev-code': 'html-css-js-playground',
    'files-hex': 'hex-viewer',
    'design-check': 'contrast-checker',
    'files-browse': 'zip-extractor',
    'util-timer': 'pomodoro-timer',
};

export const FORM_PAGE_TYPES = new Set(['util-calc', 'dev-build']);

export const PANEL_PAGE_TYPES = new Set([
    'social-design',
    'files-browse',
    'files-hex',
    'img-batch',
    'img-edit',
    'pdf-read',
    'pdf-org',
]);

const OWN_PANELS = new Set(['form-builder']);

export function settingsFor(toolId: string, pageType: string) {
    if (OWN_PANELS.has(toolId) || pageType === 'biz-doc' || EXAMPLE_TOOLS[pageType] === toolId)
        return undefined;
    return ALL[toolId];
}

export const fieldNames = (toolId: string): Record<string, string> =>
    Object.fromEntries((ALL[toolId]?.f ?? []).map((field) => [field.key, field.l]));

export function valueText(value: SettingField['i']) {
    if (value === undefined || value === '') return '';
    const text = String(value);
    if (/^\[.*\]$/.test(text)) {
        try {
            const list: unknown = JSON.parse(text);
            if (Array.isArray(list))
                return list
                    .map((item: unknown) =>
                        typeof item === 'object' && item !== null
                            ? String(
                                  (item as { name?: string; label?: string }).name ??
                                      (item as { label?: string }).label ??
                                      '…',
                              )
                            : String(item),
                    )
                    .join(', ');
        } catch {
            return text;
        }
    }
    return text;
}

const KNOWN_NAMES: Record<string, string> = {
    'system-ui': 'System',
    'ecdsa-p256': 'ECDSA P-256',
    'rsa-2048': 'RSA 2048',
    'rsa-3072': 'RSA 3072',
    'rsa-4096': 'RSA 4096',
    openssh: 'OpenSSH',
    pkcs8: 'PKCS #8',
    pem: 'PEM',
    'der-base64': 'DER as Base64',
    base64url: 'URL-safe Base64',
    sql: 'Standard SQL',
    postgresql: 'PostgreSQL',
    postgres: 'PostgreSQL',
    mssql: 'SQL Server',
    mysql: 'MySQL',
    mariadb: 'MariaDB',
    sqlite: 'SQLite',
    tsql: 'SQL Server',
    plsql: 'Oracle PL/SQL',
    bigquery: 'BigQuery',
    duckdb: 'DuckDB',
    spark: 'Spark SQL',
    fetch: 'JavaScript fetch()',
    httpie: 'HTTPie',
    powershell: 'PowerShell',
    cmd: 'cmd',
    bcrypt: 'bcrypt',
    scrypt: 'scrypt',
    go: 'Go',
    php: 'PHP',
    node: 'Node.js',
    nolookalikes: 'No look-alikes',
    lf: 'LF',
    crlf: 'CRLF',
    '\t': 'Tab',
    ' ': 'Space',
};

export function pretty(value: string) {
    const known = KNOWN_NAMES[value];
    if (known) return known;
    return /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(value) && value.length > 2
        ? (value.charAt(0).toUpperCase() + value.slice(1)).replace(/-/g, ' ')
        : value;
}

export function isSegmented(field: SettingField) {
    return (
        field.k === 'choice' &&
        field.c !== undefined &&
        field.c.length <= 4 &&
        field.c.join('').length <= 28
    );
}

export function segmentedFitsRow(field: SettingField, width = 260) {
    if (!isSegmented(field)) return false;
    const choices = field.c ?? [];
    const control = choices.reduce((sum, choice) => sum + pretty(choice).length * 6.6 + 18, 2);
    return field.l.length * 5.5 + 8 + control <= width;
}

console.assert(
    segmentedFitsRow({
        key: 'p',
        l: 'Text position',
        k: 'choice',
        c: ['top', 'middle', 'bottom'],
    }) &&
        segmentedFitsRow({
            key: 'b',
            l: 'Background',
            k: 'choice',
            c: ['solid', 'gradient', 'blurred'],
        }) &&
        segmentedFitsRow({
            key: 'h',
            l: 'Horizontal align',
            k: 'choice',
            c: ['Left', 'Center', 'Right'],
        }) &&
        !segmentedFitsRow(
            { key: 'f', l: 'Fit', k: 'choice', c: ['cover', 'contain', 'stretch', 'center'] },
            160,
        ),
    'a short segmented choice sits on one row beside its label',
);

function fieldWidth(field: SettingField) {
    const label = field.l.length * 6.6 + 10;
    if (field.k === 'switch') return label + 26;
    if (isSegmented(field))
        return label + (field.c ?? []).reduce((sum, choice) => sum + choice.length * 7 + 19, 2);
    if (['multiline', 'list', 'file', 'stops'].includes(field.k)) return 999;
    return label + Math.max(64, Math.min(180, valueText(field.i).length * 7 + 30));
}

const SECRET_WORDS = /pass(word|phrase|code)|secret|token|private[\s_-]?key|api[\s_-]?key/i;

export function isSecretField(field: Pick<SettingField, 'key' | 'l' | 'k'>) {
    return field.k === 'password' || SECRET_WORDS.test(`${field.key} ${field.l}`);
}

export const isBlankField = (field: SettingField) =>
    ['text', 'number', 'multiline'].includes(field.k) &&
    !field.opt &&
    !field.view &&
    valueText(field.i) === '';

const SWITCH_WORDS: Record<string, string> = { on: 'true', off: 'false' };

export function fieldShown(
    field: SettingField,
    all: SettingField[],
    values: Record<string, string | number | boolean>,
): boolean {
    const when = field.when;
    if (!when) return true;
    if (/^(?:files added|a file is chosen|archive is open|file chosen)(?: \(|$)/i.test(when))
        return values.__filesAdded === true;
    const parts = when.split(' and ');
    if (parts.length > 1 && parts.every((part) => / (?:=|is|>) /.test(part)))
        return parts.every((part) => fieldShown({ ...field, when: part }, all, values));
    const current = (key: string) =>
        String(values[key] ?? all.find((other) => other.key === key)?.i ?? '').toLowerCase();
    const clauses = when.split(' or ');
    if (clauses.length > 1 && clauses.every((clause) => /^.+? (=|is|>) .+$/.test(clause)))
        return clauses.some((clause) => fieldShown({ ...field, when: clause }, all, values));
    const match = /^(.+?) (=|is|>) ([^(]+?)\s*(?:\((.*)\))?$/.exec(when);
    const target = match && all.find((other) => other.l.toLowerCase() === match[1]?.toLowerCase());
    if (!match || !target) return true;
    const value = current(target.key);
    if (match[2] === '>') return Number(value) > Number(match[3]);
    if (match[3] === 'set') return value.trim() !== '';
    if (match[3]?.startsWith('not ')) return value !== match[3].slice(4).trim().toLowerCase();
    const wanted = (match[2] === 'is' && match[4] ? match[4] : (match[3] ?? ''))
        .toLowerCase()
        .split(/,| or /)
        .map((option) => SWITCH_WORDS[option.trim()] ?? option.trim())
        .filter(Boolean);
    return wanted.some((option) => option.startsWith(value) || value.startsWith(option));
}

export function layoutSettings(
    settings: ToolSettings,
    size: WorkspaceSize,
    hasInspector: boolean,
    subTool = 0,
    values: Record<string, string | number | boolean> = {},
    allInPanel = false,
) {
    const every = [...settings.f, ...(settings.tl ?? []).flatMap((group) => group.f)];
    const shown = (field: SettingField) => fieldShown(field, every, values);
    const usable = (field: SettingField) =>
        !['button', 'file', 'canvas'].includes(field.k) &&
        !field.view &&
        !field.own &&
        shown(field);
    const fields = settings.f.filter(usable);
    const hidden = settings.f.filter((field) => field.when && !field.view && !shown(field)).length;
    const views = settings.f.filter(
        (field) => field.view && !(size === 'phone' && field.key === 'panes'),
    );
    const canvas = settings.f.filter((field) => field.k === 'canvas');
    const tools = settings.tl?.length ? settings.tl : undefined;
    const current = tools?.[subTool] ?? tools?.[0];
    const list = [...(current?.f ?? []).filter(usable), ...fields];
    const budget = size === 'desktop' ? (hasInspector ? 760 : 1000) : 520;
    const strip: SettingField[] = [];
    const rest: SettingField[] = [];
    let used = 0;
    for (const field of list) {
        const width = fieldWidth(field);
        if (
            !allInPanel &&
            size !== 'phone' &&
            strip.length < 6 &&
            used + width <= budget &&
            width < 999
        ) {
            strip.push(field);
            used += width + 14;
        } else rest.push(field);
    }
    return {
        list,
        strip: size === 'phone' ? list : strip,
        rest: size === 'phone' ? [] : allInPanel ? [...rest, ...views] : rest,
        hidden,
        views: allInPanel && size !== 'phone' ? [] : views,
        canvas,
        tools,
        current,
    };
}

export function overflowsToolbar(settings: ToolSettings, size: WorkspaceSize) {
    const always = { ...settings, f: settings.f.map((field) => ({ ...field, when: undefined })) };
    return layoutSettings(always, size, false).rest.length > 0;
}

const sample: ToolSettings = {
    n: 'Sample',
    f: [
        { key: 'a', l: 'Mode', k: 'choice', i: 'A', c: ['A', 'B'] },
        { key: 'b', l: 'Notes', k: 'multiline' },
        { key: 'c', l: 'Only sometimes', k: 'text', when: 'Mode = B' },
        { key: 'd', l: 'Zoom', k: 'number', view: 1 },
    ],
};
const desk = layoutSettings(sample, 'desktop', true);
console.assert(desk.strip.length === 1 && desk.rest.length === 1, 'wide fields go to the panel');
console.assert(overflowsToolbar(sample, 'desktop'), 'a field that does not fit needs the panel');
console.assert(desk.hidden === 1 && desk.views.length === 1, 'conditional and view fields split');
console.assert(layoutSettings(sample, 'phone', true).strip.length === 2, 'phone shows every field');
const grouped = { ...sample, f: [], tl: [{ name: 'Group', f: sample.f }] } as ToolSettings;
console.assert(
    layoutSettings(grouped, 'desktop', true, 0, { a: 'A' }).list.length === 2 &&
        layoutSettings(grouped, 'desktop', true, 0, { a: 'B' }).list.length === 3,
    'a grouped setting follows the others in its tool',
);
console.assert(valueText('["a",{"name":"b"}]') === 'a, b', 'lists read as text');
console.assert(pretty('dark-mode') === 'Dark mode', 'slugs read as words');
console.assert(pretty('\t') === 'Tab', 'a choice that is only white space still has a name');
const designer = settingsFor('instagram-post', 'social-design')?.f ?? [];
const colorTwo = designer.find((field) => field.key === 'accent');
const angle = designer.find((field) => field.key === 'angle');
const showsFor = (field: SettingField | undefined, mode: string) =>
    Boolean(field && fieldShown(field, designer, { backgroundMode: mode }));
console.assert(
    ['Gradient', 'Dots', 'Mesh'].every((mode) => showsFor(colorTwo, mode)) &&
        !['Solid', 'Blurred'].some((mode) => showsFor(colorTwo, mode)) &&
        showsFor(angle, 'Grain') &&
        !showsFor(angle, 'Grid'),
    'designer colors and angle show only for the backgrounds that use them',
);

console.assert(
    fieldShown(
        { key: 'color', l: 'Color', k: 'color', when: 'Transparent background is Off' },
        [{ key: 'clear', l: 'Transparent background', k: 'switch', i: false }],
        {},
    ) &&
        !fieldShown(
            { key: 'color', l: 'Color', k: 'color', when: 'Fill background is On' },
            [{ key: 'fill', l: 'Fill background', k: 'switch', i: false }],
            {},
        ) &&
        !fieldShown(
            { key: 'q', l: 'Quality', k: 'number', when: 'Output is JPEG, WebP or AVIF' },
            [{ key: 'out', l: 'Output', k: 'choice', i: 'PNG' }],
            {},
        ) &&
        fieldShown(
            { key: 'w', l: 'Width', k: 'number', when: 'Resize by = Pixels (blank: placeholder)' },
            [{ key: 'by', l: 'Resize by', k: 'choice', i: 'Pixels' }],
            {},
        ),
    'fieldShown',
);
console.assert(
    !fieldShown(
        { key: 'c', l: 'Color', k: 'color', when: 'Border > 0' },
        [{ key: 'b', l: 'Border', k: 'number', i: 0 }],
        {},
    ) &&
        fieldShown(
            { key: 'k', l: 'Keep', k: 'switch', when: 'W > 0 or Filter is set' },
            [
                { key: 'w', l: 'W', k: 'number' },
                { key: 'f', l: 'Filter', k: 'text' },
            ],
            { f: 'x' },
        ) &&
        !fieldShown(
            { key: 'q', l: 'Quality', k: 'number', when: 'Format is not PNG' },
            [{ key: 'o', l: 'Format', k: 'choice', i: 'PNG' }],
            {},
        ),
    'fieldShown compares numbers, set values and negations',
);

export function ownFields(toolId: string) {
    return ALL[toolId]?.f ?? [];
}

console.assert(
    isSecretField({ key: 'key', l: 'Secret / public key', k: 'password' }),
    'password kind',
);
console.assert(isSecretField({ key: 'pin', l: 'Passphrase', k: 'text' }), 'passphrase label');
console.assert(
    pretty('pkcs8') === 'PKCS #8' &&
        pretty('ecdsa-p256') === 'ECDSA P-256' &&
        pretty('lower') === 'Lower',
    'technical choices keep their names',
);
console.assert(isSecretField({ key: 'apiKey', l: 'Key', k: 'text' }), 'api key name');
console.assert(isSecretField({ key: 'private-key', l: 'Key', k: 'text' }), 'private key name');
console.assert(isSecretField({ key: 'authToken', l: 'Auth', k: 'text' }), 'token name');
console.assert(
    !isSecretField({ key: 'sortKeys', l: 'Sort keys', k: 'switch' }),
    'sort keys is safe',
);
console.assert(!isSecretField({ key: 'size', l: 'Key size', k: 'choice' }), 'key size is safe');
console.assert(
    !isSecretField({ key: 'key', l: 'Background color', k: 'color' }),
    'color key is safe',
);
