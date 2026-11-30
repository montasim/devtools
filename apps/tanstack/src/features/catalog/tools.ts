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
    LockPasswordIcon,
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

import type { ToolId } from '@/features/json/tasks/registry';

/** Where a built tool lives in this app (JSON and XML so far): its default task's page. */
export interface ToolRoute {
    to: '/$tool/$task';
    params: { tool: ToolId; task: string };
}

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
                route: { to: '/$tool/$task', params: { tool: 'json', task: 'format' } },
                tabs: [],
            },
            {
                name: 'XML',
                description: 'Format, minify, validate, convert and compare XML',
                icon: CodeSquareIcon,
                route: { to: '/$tool/$task', params: { tool: 'xml', task: 'format' } },
                tabs: [],
            },
            {
                name: 'YAML',
                description: 'Format, validate, convert and compare YAML',
                icon: FileScriptIcon,
                route: { to: '/$tool/$task', params: { tool: 'yaml', task: 'format' } },
                tabs: [],
            },
            {
                name: 'CSV',
                description: 'Preview, format, validate, convert and compare CSV',
                icon: Table02Icon,
                route: { to: '/$tool/$task', params: { tool: 'csv', task: 'table' } },
                tabs: [],
            },
            {
                name: 'SQL',
                description: 'Format, minify, escape and compare SQL',
                icon: DatabaseIcon,
                route: { to: '/$tool/$task', params: { tool: 'sql', task: 'format' } },
                tabs: [],
            },
            {
                name: 'Markdown',
                description: 'Preview Markdown and turn it into HTML',
                icon: Note01Icon,
                route: { to: '/$tool/$task', params: { tool: 'markdown', task: 'preview' } },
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
        items: (
            [
                [
                    'Base64',
                    'Encode and decode text and files',
                    Exchange01Icon,
                    ['Media to Base64', 'Base64 to Media'],
                ],
                ['URL encode', 'Encode and decode URLs', Link01Icon, ['Encode', 'Decode']],
                ['HTML entities', 'Escape and unescape HTML', CodeIcon, ['Encode', 'Decode']],
                ['Unicode', 'Look up any character', TextFontIcon, ['Lookup']],
                ['Emoji', 'Browse and copy emoji', SmileIcon, ['Browse']],
                [
                    'Fancy text',
                    'Stylish Unicode text',
                    MagicWand01Icon,
                    ['Generate', 'Decode', 'Characters'],
                ],
                [
                    'Leet text',
                    'Convert to and from 1337',
                    CursorTextIcon,
                    ['Encode', 'Decode', 'Characters'],
                ],
                ['Text art', 'ASCII art banners', ArtboardIcon, ['Generate', 'Decode', 'Styles']],
            ] satisfies Row[]
        ).map(soon),
    },
    {
        group: 'Security',
        items: (
            [
                ['Hash', 'MD5, SHA and HMAC', FingerPrintScanIcon, ['Generate', 'HMAC']],
                [
                    'Password generator',
                    'Strong random passwords',
                    Key01Icon,
                    ['Generate', 'Strength checker', 'Sample data', 'API reference'],
                ],
                [
                    'Passphrase',
                    'Memorable word passwords',
                    KeyGeneratorFobIcon,
                    ['Generate', 'Sample data'],
                ],
                ['Password hash', 'bcrypt and Argon2', LockPasswordIcon, ['Hash', 'Verify']],
                ['RSA keys', 'Generate key pairs', ShieldKeyIcon, ['Generate']],
                ['Certificate decoder', 'Read SSL/TLS certificates', Certificate01Icon, ['Decode']],
            ] satisfies Row[]
        ).map(soon),
    },
    {
        group: 'Generators',
        items: (
            [
                ['UUID & IDs', 'UUID, ULID and Nano ID', SparklesIcon, ['UUID', 'ULID', 'NanoID']],
                ['QR code', 'Create QR codes', QrCodeIcon, ['Create']],
                ['Git branch name', 'From a ticket title', GitBranchIcon, ['Generator']],
                ['Cron builder', 'Build cron schedules', Calendar03Icon, ['Builder']],
                ['URL shortener', 'Short, shareable links', LinkSquare01Icon, ['Shorten']],
            ] satisfies Row[]
        ).map(soon),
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
        items: (
            [
                ['Timestamp', 'Unix time ⇄ dates', Clock01Icon, ['Convert']],
                ['Timezones', 'World clock and converter', EarthIcon, ['World clock', 'Browser']],
                ['Units', 'Length, data, time…', CalculatorIcon, ['Data size', 'Time', 'Timezone']],
                ['CSS units', 'px, rem, em, vw', RulerIcon, ['Convert']],
                ['Number base', 'Binary, hex, decimal', BinaryCodeIcon, ['Convert']],
                ['Color', 'Pick and convert colors', ColorPickerIcon, ['Picker', 'Palette']],
            ] satisfies Row[]
        ).map(soon),
    },
    {
        group: 'Reference',
        items: (
            [
                ['HTTP status codes', 'What each code means', DashboardSpeed01Icon, ['Reference']],
                ['MIME types', 'File extensions and types', FileAttachmentIcon, ['Reference']],
                ['Content types', 'Common Content-Type values', File01Icon, ['Reference']],
                ['ASCII table', 'Codes for every character', GridTableIcon, ['Reference']],
            ] satisfies Row[]
        ).map(soon),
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
    `${page ? `The ${name} page` : name} isn’t available yet — only JSON is.`;
