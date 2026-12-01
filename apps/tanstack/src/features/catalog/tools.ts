import {
    ApiIcon,
    ArrowDataTransferHorizontalIcon,
    ArtboardIcon,
    BinaryCodeIcon,
    BrowserIcon,
    CalculatorIcon,
    Calendar03Icon,
    Certificate01Icon,
    Clock01Icon,
    CodeIcon,
    CodeSquareIcon,
    ColorPickerIcon,
    CursorTextIcon,
    DashboardSpeed01Icon,
    DatabaseIcon,
    DiceIcon,
    EarthIcon,
    Exchange01Icon,
    File01Icon,
    FileAttachmentIcon,
    FileScriptIcon,
    FingerPrintScanIcon,
    GitBranchIcon,
    GlobalSearchIcon,
    GridTableIcon,
    InformationSquareIcon,
    Key01Icon,
    KeyGeneratorFobIcon,
    Layers01Icon,
    Link01Icon,
    LinkSquare01Icon,
    Location01Icon,
    Mail01Icon,
    MailBlock01Icon,
    MagicWand01Icon,
    Note01Icon,
    PaintBoardIcon,
    PlayListIcon,
    Plug01Icon,
    QrCodeIcon,
    Radar01Icon,
    RssIcon,
    RulerIcon,
    Satellite01Icon,
    SearchReplaceIcon,
    Shield01Icon,
    ShieldKeyIcon,
    SmartPhone01Icon,
    SmileIcon,
    SourceCodeIcon,
    SparklesIcon,
    SpamIcon,
    Table02Icon,
    TextFontIcon,
    TextIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { taskLink, TOOLS } from '@/features/json/tasks/registry';

/** Where a built tool lives in this app: its default task's page (just /emoji for a one-task tool). */
export type ToolRoute = ReturnType<typeof taskLink>;

export interface CatalogTool {
    name: string;
    /** One line, shown under the name. */
    description: string;
    icon: IconSvgElement;
    /** The tool's page, or null while it isn't built yet (the prototype's `href="#"`). */
    route: ToolRoute | null;
    /** The tool's tabs, for ⌘K search. Built tools' come from the task registry instead. */
    tabs: readonly string[];
}

export interface CatalogGroup {
    group: string;
    items: CatalogTool[];
}

type Row = [name: string, description: string, icon: IconSvgElement, tabs: readonly string[]];

const soon = ([name, description, icon, tabs]: Row): CatalogTool => ({
    name,
    description,
    icon,
    route: null,
    tabs,
});

/** Every tool, grouped by what you're working on (prototype app.js → CATALOG + TABS). */
export const CATALOG: CatalogGroup[] = [
    {
        group: 'Data & formats',
        items: [
            {
                name: 'JSON',
                description: 'Format, validate, convert and explore JSON',
                icon: SourceCodeIcon,
                route: { to: '/tools/$tool/$task', params: { tool: 'json', task: 'format' } },
                tabs: [],
            },
            {
                name: 'XML',
                description: 'Format, minify, validate, convert and compare XML',
                icon: CodeSquareIcon,
                route: { to: '/tools/$tool/$task', params: { tool: 'xml', task: 'format' } },
                tabs: [],
            },
            {
                name: 'YAML',
                description: 'Format, validate, convert and compare YAML',
                icon: FileScriptIcon,
                route: { to: '/tools/$tool/$task', params: { tool: 'yaml', task: 'format' } },
                tabs: [],
            },
            {
                name: 'CSV',
                description: 'Preview, format, validate, convert and compare CSV',
                icon: Table02Icon,
                route: { to: '/tools/$tool/$task', params: { tool: 'csv', task: 'table' } },
                tabs: [],
            },
            {
                name: 'SQL',
                description: 'Format, minify, escape and compare SQL',
                icon: DatabaseIcon,
                route: { to: '/tools/$tool/$task', params: { tool: 'sql', task: 'format' } },
                tabs: [],
            },
            {
                name: 'Markdown',
                description: 'Preview Markdown and turn it into HTML',
                icon: Note01Icon,
                route: { to: '/tools/$tool/$task', params: { tool: 'markdown', task: 'preview' } },
                tabs: [],
            },
            ...(
                [
                    ['Sample data', 'Fake names, emails and more', DiceIcon, ['Reference']],
                ] satisfies Row[]
            ).map(soon),
        ],
    },
    {
        group: 'Encode & decode',
        items: [
            {
                name: 'Base64',
                description: 'Encode and decode text and files',
                icon: Exchange01Icon,
                route: { to: '/tools/$tool/$task', params: { tool: 'base64', task: 'encode' } },
                tabs: [],
            },
            {
                name: 'URL encode',
                description: 'Encode and decode URLs',
                icon: Link01Icon,
                route: { to: '/tools/$tool/$task', params: { tool: 'url-encode', task: 'encode' } },
                tabs: [],
            },
            {
                name: 'HTML entities',
                description: 'Escape and unescape HTML',
                icon: CodeIcon,
                route: {
                    to: '/tools/$tool/$task',
                    params: { tool: 'html-entity', task: 'encode' },
                },
                tabs: [],
            },
            {
                name: 'Unicode',
                description: 'Look up any character',
                icon: TextFontIcon,
                route: { to: '/tools/$tool/$task', params: { tool: 'unicode', task: 'lookup' } },
                tabs: [],
            },
            {
                name: 'Emoji',
                description: 'Browse and copy emoji',
                icon: SmileIcon,
                route: taskLink(TOOLS.emoji.defaultTask),
                tabs: [],
            },
            {
                name: 'Fancy text',
                description: 'Stylish Unicode text',
                icon: MagicWand01Icon,
                route: {
                    to: '/tools/$tool/$task',
                    params: { tool: 'fancy-text', task: 'generate' },
                },
                tabs: [],
            },
            {
                name: 'Leet text',
                description: 'Convert to and from 1337',
                icon: CursorTextIcon,
                route: { to: '/tools/$tool/$task', params: { tool: 'leet-text', task: 'encode' } },
                tabs: [],
            },
            {
                name: 'Text art',
                description: 'ASCII art banners',
                icon: ArtboardIcon,
                route: { to: '/tools/$tool/$task', params: { tool: 'text-art', task: 'generate' } },
                tabs: [],
            },
        ],
    },
    {
        group: 'Security',
        items: [
            {
                name: 'Hash',
                description: 'MD5, SHA and HMAC',
                icon: FingerPrintScanIcon,
                route: taskLink(TOOLS['hash'].defaultTask),
                tabs: [],
            },
            {
                // One tool, one card: generating, checking, hashing (bcrypt, Argon2) and verifying
                name: 'Password',
                description: 'Generate, check, hash and verify (bcrypt, Argon2)',
                icon: Key01Icon,
                route: taskLink(TOOLS['password'].defaultTask),
                tabs: [],
            },
            {
                name: 'Passphrase',
                description: 'Memorable word passwords',
                icon: KeyGeneratorFobIcon,
                route: taskLink(TOOLS['passphrase'].defaultTask),
                tabs: [],
            },
            {
                name: 'RSA keys',
                description: 'Generate key pairs',
                icon: ShieldKeyIcon,
                route: taskLink(TOOLS['rsa-key'].defaultTask),
                tabs: [],
            },
            {
                name: 'Certificate decoder',
                description: 'Read SSL/TLS certificates',
                icon: Certificate01Icon,
                route: taskLink(TOOLS['cert-decoder'].defaultTask),
                tabs: [],
            },
        ],
    },
    {
        group: 'Generators',
        items: [
            {
                name: 'UUID & IDs',
                description: 'UUID, ULID and Nano ID',
                icon: SparklesIcon,
                route: taskLink(TOOLS['ids'].defaultTask),
                tabs: [],
            },
            {
                name: 'QR code',
                description: 'Create QR codes',
                icon: QrCodeIcon,
                route: taskLink(TOOLS['qr-code'].defaultTask),
                tabs: [],
            },
            {
                name: 'Git branch name',
                description: 'From a ticket title',
                icon: GitBranchIcon,
                route: taskLink(TOOLS['git-branch'].defaultTask),
                tabs: [],
            },
            {
                name: 'Cron builder',
                description: 'Build cron schedules',
                icon: Calendar03Icon,
                route: taskLink(TOOLS['cron'].defaultTask),
                tabs: [],
            },
            {
                name: 'URL shortener',
                description: 'Short, shareable links',
                icon: LinkSquare01Icon,
                route: taskLink(TOOLS['url-shortener'].defaultTask),
                tabs: [],
            },
        ],
    },
    {
        group: 'Web & network',
        items: (
            [
                ['API builder', 'Send HTTP requests', ApiIcon, ['Request', 'Load balancer']],
                [
                    'cURL converter',
                    'Turn cURL into code',
                    ArrowDataTransferHorizontalIcon,
                    ['Convert', 'Test'],
                ],
                ['WebSocket tester', 'Connect and send messages', Plug01Icon, ['Test']],
                ['Webhook inbox', 'Catch and inspect webhooks', Satellite01Icon, ['Inbox']],
                ['CORS checker', 'Test cross-origin rules', Shield01Icon, ['Check']],
                ['DNS lookup', 'Query DNS records', GlobalSearchIcon, ['Lookup']],
                [
                    'IP tools',
                    'Analyze IPs and subnets',
                    Location01Icon,
                    ['Analyze', 'CIDR calculator'],
                ],
                ['HTTP headers', 'Parse request headers', InformationSquareIcon, ['Parser']],
                [
                    'User agent',
                    'Detect browser and device',
                    SmartPhone01Icon,
                    ['Analyzer', 'Sample data'],
                ],
                ['STUN / TURN', 'Check WebRTC servers', Radar01Icon, ['STUN check', 'TURN check']],
                ['RSS', 'Analyze feeds', RssIcon, ['Analyzer', 'URL analyzer']],
            ] satisfies Row[]
        ).map(soon),
    },
    {
        group: 'Code & text',
        items: (
            [
                ['Regex tester', 'Build and test patterns', SearchReplaceIcon, ['Test', 'Escape']],
                ['CSS', 'Format and minify CSS', PaintBoardIcon, ['Format', 'Minify']],
                [
                    'HTML',
                    'Format, minify and validate',
                    BrowserIcon,
                    ['Format', 'Minify', 'Validate'],
                ],
                [
                    'Web playground',
                    'HTML, CSS and JS live',
                    PlayListIcon,
                    ['Playground', 'Live editor'],
                ],
                [
                    'SVG optimizer',
                    'Shrink and preview SVG',
                    Layers01Icon,
                    ['Optimizer', 'Previewer'],
                ],
                ['Text tools', 'Case, clean up and diff', TextIcon, ['Diff', 'Convert', 'Clean']],
            ] satisfies Row[]
        ).map(soon),
    },
    {
        group: 'Convert & time',
        items: [
            {
                name: 'Timestamp',
                description: 'Unix time ⇄ dates',
                icon: Clock01Icon,
                route: taskLink(TOOLS['timestamp'].defaultTask),
                tabs: [],
            },
            {
                name: 'Timezones',
                description: 'World clock and converter',
                icon: EarthIcon,
                route: taskLink(TOOLS['timezones'].defaultTask),
                tabs: [],
            },
            {
                name: 'Units',
                description: 'Data size, time, timezones',
                icon: CalculatorIcon,
                route: taskLink(TOOLS['units'].defaultTask),
                tabs: [],
            },
            {
                name: 'CSS units',
                description: 'px, rem, em, vw',
                icon: RulerIcon,
                route: taskLink(TOOLS['css-units'].defaultTask),
                tabs: [],
            },
            {
                name: 'Number base',
                description: 'Binary, hex, decimal',
                icon: BinaryCodeIcon,
                route: taskLink(TOOLS['number-base'].defaultTask),
                tabs: [],
            },
            {
                name: 'Color',
                description: 'Pick and convert colors',
                icon: ColorPickerIcon,
                route: taskLink(TOOLS['color'].defaultTask),
                tabs: [],
            },
        ],
    },
    {
        group: 'Reference',
        items: [
            {
                name: 'HTTP status codes',
                description: 'What each code means',
                icon: DashboardSpeed01Icon,
                route: taskLink(TOOLS['http-status'].defaultTask),
                tabs: [],
            },
            {
                name: 'MIME types',
                description: 'File extensions and types',
                icon: FileAttachmentIcon,
                route: taskLink(TOOLS['mime-types'].defaultTask),
                tabs: [],
            },
            {
                name: 'Content types',
                description: 'Common Content-Type values',
                icon: File01Icon,
                route: taskLink(TOOLS['content-types'].defaultTask),
                tabs: [],
            },
            {
                name: 'ASCII table',
                description: 'Codes for every character',
                icon: GridTableIcon,
                route: taskLink(TOOLS['ascii-table'].defaultTask),
                tabs: [],
            },
        ],
    },
    {
        group: 'Email',
        items: (
            [
                [
                    'Temp email checker',
                    'Spot disposable addresses',
                    MailBlock01Icon,
                    ['Checker', 'Sample data', 'API reference'],
                ],
                [
                    'Free email checker',
                    'Gmail, Outlook and others',
                    Mail01Icon,
                    ['Checker', 'Sample data'],
                ],
                [
                    'Spam words',
                    'Check copy for spam triggers',
                    SpamIcon,
                    ['Checker', 'Browser', 'API reference'],
                ],
            ] satisfies Row[]
        ).map(soon),
    },
];

/** Every tool with its group, in catalogue order. */
export const ALL_TOOLS: (CatalogTool & { group: string })[] = CATALOG.flatMap((g) =>
    g.items.map((t) => ({ ...t, group: g.group })),
);

export const TOOL_COUNT = ALL_TOOLS.length;

export const findTool = (name: string) => ALL_TOOLS.find((t) => t.name === name);

/** What a not-yet-built tool says when it's picked (prototype: an info toast instead of a dead link). */
export const notBuiltMessage = (name: string, page = false) =>
    `${page ? `The ${name} page` : name} isn’t available yet.`;
