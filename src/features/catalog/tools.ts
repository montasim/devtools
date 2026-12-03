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
    Share08Icon,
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
    SquareLock01Icon,
    ParagraphIcon,
    SquareUnlock01Icon,
    TwoFactorAccessIcon,
    FilterIcon,
    Settings02Icon,
    FileSecurityIcon,
    SecurityCheckIcon,
    IdentityCardIcon,
    RoboticIcon,
    HierarchyCircle02Icon,
    Image01Icon,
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
            {
                name: 'Sample data',
                description: 'Fake names, emails and more',
                icon: DiceIcon,
                route: taskLink(TOOLS['sample'].defaultTask),
                tabs: [],
            },
            {
                name: 'jq playground',
                description: 'Run jq filters on JSON',
                icon: FilterIcon,
                route: taskLink(TOOLS['jq'].defaultTask),
                tabs: [],
            },
            {
                name: 'TOML',
                description: 'Format, validate, convert and compare TOML',
                icon: Settings02Icon,
                route: taskLink(TOOLS['toml'].defaultTask),
                tabs: [],
            },
            {
                name: '.env files',
                description:
                    'Check, format, convert and compare .env files: duplicates, empty values',
                icon: FileSecurityIcon,
                route: taskLink(TOOLS['env'].defaultTask),
                tabs: [],
            },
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
            {
                name: 'JWT decoder',
                description: 'Decode, verify and sign tokens',
                icon: SquareUnlock01Icon,
                route: taskLink(TOOLS['jwt'].defaultTask),
                tabs: [],
            },
            {
                name: 'TOTP / 2FA codes',
                description: 'Authenticator codes and setup QR',
                icon: TwoFactorAccessIcon,
                route: taskLink(TOOLS['totp'].defaultTask),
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
            {
                name: 'Share',
                description: 'Share text and snippets as a link',
                icon: Share08Icon,
                route: taskLink(TOOLS['share'].defaultTask),
                tabs: [],
            },
            {
                name: 'Lorem ipsum',
                description: 'Placeholder text',
                icon: ParagraphIcon,
                route: taskLink(TOOLS['lorem'].defaultTask),
                tabs: [],
            },
        ],
    },
    {
        group: 'Web & network',
        items: [
            {
                name: 'API builder',
                description: 'Send HTTP requests',
                icon: ApiIcon,
                route: taskLink(TOOLS['api-builder'].defaultTask),
                tabs: [],
            },
            {
                name: 'cURL converter',
                description: 'Turn cURL into code',
                icon: ArrowDataTransferHorizontalIcon,
                route: taskLink(TOOLS['curl'].defaultTask),
                tabs: [],
            },
            {
                name: 'WebSocket tester',
                description: 'Connect and send messages',
                icon: Plug01Icon,
                route: taskLink(TOOLS['websocket'].defaultTask),
                tabs: [],
            },
            {
                name: 'Webhook inbox',
                description: 'Catch and inspect webhooks',
                icon: Satellite01Icon,
                route: taskLink(TOOLS['webhook'].defaultTask),
                tabs: [],
            },
            {
                name: 'CORS checker',
                description: 'Test cross-origin rules',
                icon: Shield01Icon,
                route: taskLink(TOOLS['cors'].defaultTask),
                tabs: [],
            },
            {
                name: 'DNS lookup',
                description: 'Query DNS records',
                icon: GlobalSearchIcon,
                route: taskLink(TOOLS['dns'].defaultTask),
                tabs: [],
            },
            {
                name: 'IP tools',
                description: 'Analyze IPs and subnets',
                icon: Location01Icon,
                route: taskLink(TOOLS['ip'].defaultTask),
                tabs: [],
            },
            {
                name: 'HTTP headers',
                description: 'Parse request headers',
                icon: InformationSquareIcon,
                route: taskLink(TOOLS['http-headers'].defaultTask),
                tabs: [],
            },
            {
                name: 'User agent',
                description: 'Detect browser and device',
                icon: SmartPhone01Icon,
                route: taskLink(TOOLS['user-agent'].defaultTask),
                tabs: [],
            },
            {
                name: 'STUN / TURN',
                description: 'Check WebRTC servers',
                icon: Radar01Icon,
                route: taskLink(TOOLS['stun-turn'].defaultTask),
                tabs: [],
            },
            {
                name: 'RSS',
                description: 'Analyze feeds',
                icon: RssIcon,
                route: taskLink(TOOLS['rss'].defaultTask),
                tabs: [],
            },
            {
                name: 'SSL/TLS checker',
                description: 'Certificate chain, expiry and TLS versions of a host',
                icon: SecurityCheckIcon,
                route: taskLink(TOOLS['ssl'].defaultTask),
                tabs: [],
            },
            {
                name: 'WHOIS lookup',
                description: 'Registrar, dates and status of a domain (RDAP)',
                icon: IdentityCardIcon,
                route: taskLink(TOOLS['whois'].defaultTask),
                tabs: [],
            },
            {
                name: 'Link preview (Open Graph)',
                description: 'How a link unfurls in chat and social apps',
                icon: Share08Icon,
                route: taskLink(TOOLS['og'].defaultTask),
                tabs: [],
            },
            {
                name: 'robots.txt & sitemap checker',
                description: 'Test URLs against robots.txt and check sitemaps',
                icon: RoboticIcon,
                route: taskLink(TOOLS['robots'].defaultTask),
                tabs: [],
            },
        ],
    },
    {
        group: 'Code & text',
        items: [
            {
                name: 'Regex tester',
                description: 'Build and test patterns',
                icon: SearchReplaceIcon,
                route: taskLink(TOOLS['regex'].defaultTask),
                tabs: [],
            },
            {
                name: 'CSS',
                description: 'Format and minify CSS',
                icon: PaintBoardIcon,
                route: taskLink(TOOLS['css'].defaultTask),
                tabs: [],
            },
            {
                name: 'HTML',
                description: 'Format, minify and validate',
                icon: BrowserIcon,
                route: taskLink(TOOLS['html'].defaultTask),
                tabs: [],
            },
            {
                name: 'Web playground',
                description: 'HTML, CSS and JS live',
                icon: PlayListIcon,
                route: taskLink(TOOLS['web-playground'].defaultTask),
                tabs: [],
            },
            {
                name: 'SVG optimizer',
                description: 'Shrink and preview SVG',
                icon: Layers01Icon,
                route: taskLink(TOOLS['svg-optimizer'].defaultTask),
                tabs: [],
            },
            {
                name: 'Text tools',
                description: 'Case, clean up and diff',
                icon: TextIcon,
                route: taskLink(TOOLS['text'].defaultTask),
                tabs: [],
            },
            {
                name: 'chmod calculator',
                description: 'Unix file permissions, octal and rwx',
                icon: SquareLock01Icon,
                route: taskLink(TOOLS['chmod'].defaultTask),
                tabs: [],
            },
            {
                name: 'GraphQL',
                description: 'Format, validate and send GraphQL queries; introspect a schema',
                icon: HierarchyCircle02Icon,
                route: taskLink(TOOLS['graphql'].defaultTask),
                tabs: [],
            },
        ],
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
            {
                name: 'Image tools',
                description: 'Resize, compress and convert images; make favicons. In your browser',
                icon: Image01Icon,
                route: taskLink(TOOLS['image'].defaultTask),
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
        items: [
            {
                name: 'Temp email checker',
                description: 'Spot disposable addresses',
                icon: MailBlock01Icon,
                route: taskLink(TOOLS['temp-email'].defaultTask),
                tabs: [],
            },
            {
                name: 'Free email checker',
                description: 'Gmail, Outlook and others',
                icon: Mail01Icon,
                route: taskLink(TOOLS['free-email'].defaultTask),
                tabs: [],
            },
            {
                name: 'Spam words',
                description: 'Check copy for spam triggers',
                icon: SpamIcon,
                route: taskLink(TOOLS['spam-words'].defaultTask),
                tabs: [],
            },
        ],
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
