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
    HashtagIcon,
    GridTableIcon,
    InformationSquareIcon,
    JavaScriptIcon,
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
    Tag01Icon,
    SquareLock02Icon,
    CodeFolderIcon,
    ContainerIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { type TaskId, taskLink, TOOLS } from '@/features/json/tasks/registry';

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
    /** An on-device AI model does part of the work (shows the AI badge). */
    ai?: boolean;
}

export interface CatalogGroup {
    group: string;
    items: CatalogTool[];
}

export const catalogGroupId = (group: string) => group.toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Every tool, grouped by what you're working on (prototype app.js → CATALOG + TABS). */
export const CATALOG: CatalogGroup[] = [
    {
        group: 'Files',
        items: [
            {
                name: 'ZIP tools',
                description: 'Create, browse and extract ZIP archives',
                icon: TOOLS.zip.icon,
                route: taskLink(TOOLS.zip.defaultTask),
                tabs: [],
            },
            {
                name: 'File organizer',
                description: 'Analyze folder sizes, find duplicate files and batch rename',
                icon: TOOLS['file-organizer'].icon,
                route: taskLink(TOOLS['file-organizer'].defaultTask),
                tabs: [],
            },
            {
                name: 'File inspector',
                description: 'Detect file types, view bytes and compare local files',
                icon: TOOLS['file-inspector'].icon,
                route: taskLink(TOOLS['file-inspector'].defaultTask),
                tabs: [],
            },
        ],
    },
    {
        group: 'Data & formats',
        items: [
            {
                name: 'Statistics',
                description: 'Calculate distributions, variance, quartiles and percentiles',
                icon: TOOLS.statistics.icon,
                route: taskLink(TOOLS.statistics.defaultTask),
                tabs: [],
            },
            {
                name: 'DB diagram',
                description: 'Edit database tables and relationships from DBML, SQL or Mermaid',
                icon: DatabaseIcon,
                route: taskLink(TOOLS['db-diagram'].defaultTask),
                tabs: [],
            },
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
                description: 'Format, minify, escape and compare SQL, or draw an ER diagram',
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
                name: 'Text encodings',
                description: 'Hex, Base32, binary, Morse, Unicode and other text encodings',
                icon: BinaryCodeIcon,
                route: taskLink(TOOLS['text-bytes'].defaultTask),
                tabs: [],
            },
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
                name: 'Random values',
                description: 'Generate random strings, hexadecimal, secret keys and PINs',
                icon: TOOLS['random-values'].icon,
                route: taskLink(TOOLS['random-values'].defaultTask),
                tabs: [],
            },
            {
                name: 'Checksum',
                description: 'Calculate CRCs and generate or validate Luhn check digits',
                icon: HashtagIcon,
                route: taskLink(TOOLS['checksum'].defaultTask),
                tabs: [],
            },
            {
                name: 'ASN.1 inspector',
                description: 'Inspect DER and BER tags, offsets and decoded values',
                icon: BinaryCodeIcon,
                route: taskLink(TOOLS['asn1'].defaultTask),
                tabs: [],
            },
            {
                name: 'Secret & PII redactor',
                description: 'Mask credentials and email addresses in logs, JSON and text',
                icon: FileSecurityIcon,
                route: taskLink(TOOLS.redactor.defaultTask),
                tabs: [],
            },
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
                name: 'SSH & RSA keys',
                description: 'SSH (Ed25519, RSA) and RSA key pairs',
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
                name: 'Encrypt / decrypt',
                description: 'AES text encryption, OpenSSL compatible',
                icon: SquareLock02Icon,
                route: taskLink(TOOLS['encrypt'].defaultTask),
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
                name: TOOLS['business-documents'].name,
                description:
                    'Create invoices, receipts, estimates, orders and other printable documents',
                icon: TOOLS['business-documents'].icon,
                route: taskLink(TOOLS['business-documents'].defaultTask),
                tabs: [],
            },
            {
                name: TOOLS.barcode.name,
                description: 'Create EAN, UPC, Code 128, and Code 39 barcodes',
                icon: TOOLS.barcode.icon,
                route: taskLink(TOOLS.barcode.defaultTask),
                tabs: [],
            },
            {
                name: 'UUID & IDs',
                description: 'UUID, ULID and Nano ID',
                icon: SparklesIcon,
                route: taskLink(TOOLS['ids'].defaultTask),
                tabs: [],
            },
            {
                name: 'QR code',
                description: 'Create and read QR codes',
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
                name: 'HAR viewer',
                description: 'Filter browser requests, inspect timing and export a timing-only HAR',
                icon: DashboardSpeed01Icon,
                route: taskLink(TOOLS.har.defaultTask),
                tabs: [],
            },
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
                description: 'Parse headers, grade security headers, build a CSP',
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
                name: 'HTML head generator',
                description:
                    'Build HTML metadata, canonical and favicon links, and Open Graph tags',
                icon: SourceCodeIcon,
                route: taskLink(TOOLS['html-head'].defaultTask),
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
                name: 'Mermaid renderer',
                description: 'Draw flowcharts and render Mermaid to SVG or PNG',
                icon: CodeSquareIcon,
                route: taskLink(TOOLS['mermaid'].defaultTask),
                tabs: [],
            },
            {
                name: TOOLS['web-playground'].name,
                description:
                    'Preview web pages with HTML and CSS, or run JavaScript and see console output',
                icon: TOOLS['web-playground'].icon,
                route: taskLink(TOOLS['web-playground'].defaultTask),
                tabs: [],
            },
            {
                name: 'Video metadata cleaner',
                description: 'Inspect and remove supported video metadata locally',
                icon: PlayListIcon,
                route: taskLink(TOOLS['video-metadata'].defaultTask),
                tabs: [],
            },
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
                name: 'JavaScript',
                description: 'Format, minify and validate',
                icon: JavaScriptIcon,
                route: taskLink(TOOLS['javascript'].defaultTask),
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
                name: 'SVG optimizer',
                description: 'Shrink and preview SVG',
                icon: Layers01Icon,
                route: taskLink(TOOLS['svg-optimizer'].defaultTask),
                tabs: [],
            },
            {
                name: 'Token counter',
                description: 'Count input tokens, estimate other encodings and check context usage',
                icon: HashtagIcon,
                route: taskLink(TOOLS['token-counter'].defaultTask),
                tabs: [],
            },
            {
                name: 'Text tools',
                description:
                    'Change case, count words, extract matches, clean up lines and compare text',
                icon: TextIcon,
                route: taskLink(TOOLS['text'].defaultTask),
                tabs: [],
            },
            {
                name: 'Social tools',
                description:
                    'Make social images, format captions and threads, and build campaign links',
                icon: TOOLS.social.icon,
                route: taskLink(TOOLS.social.defaultTask),
                tabs: [],
            },
            {
                name: 'Design tools',
                description:
                    'Generate gradients, CSS effects, type scales, patterns, wallpapers and image assets',
                icon: TOOLS.design.icon,
                route: taskLink(TOOLS.design.defaultTask),
                tabs: [],
            },
            {
                name: 'Semver',
                description: 'Check versions against ranges, sort and bump them',
                icon: Tag01Icon,
                route: taskLink(TOOLS['semver'].defaultTask),
                tabs: [],
            },
            {
                name: '.gitignore & license',
                description: 'Merge .gitignore templates; a LICENSE with your name',
                icon: CodeFolderIcon,
                route: taskLink(TOOLS['project-files'].defaultTask),
                tabs: [],
            },
            {
                name: 'MessagePack, CBOR & Protobuf',
                description: 'Binary data as JSON, and JSON as MessagePack or CBOR',
                icon: BinaryCodeIcon,
                route: taskLink(TOOLS['binary'].defaultTask),
                tabs: [],
            },
            {
                name: 'Docker run ↔ Compose',
                description: 'docker run commands to compose.yaml, and back',
                icon: ContainerIcon,
                route: taskLink(TOOLS['docker'].defaultTask),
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
                name: TOOLS['business-calculators'].name,
                description: 'Profit, pricing, revenue and marketing metrics',
                icon: TOOLS['business-calculators'].icon,
                route: taskLink(TOOLS['business-calculators'].defaultTask),
                tabs: [],
            },
            ...(
                [
                    ['math-tools', 'Scientific calculator, percentages, fractions, and algebra'],
                    ['money-tools', 'Loans, interest, savings, taxes, and pay'],
                    [
                        'daily-tools',
                        'Dates, random generators, number words, and everyday calculations',
                    ],
                ] as const
            ).map(([id, description]) => ({
                name: TOOLS[id].name,
                description,
                icon: TOOLS[id].icon,
                route: taskLink(TOOLS[id].defaultTask),
                tabs: [],
            })),
            {
                name: 'Stopwatch',
                description:
                    'Record lap splits or set a countdown timer with Pomodoro and custom durations',
                icon: Clock01Icon,
                route: taskLink(TOOLS['stopwatch'].defaultTask),
                tabs: [],
            },
            {
                name: 'Timestamp',
                description: 'Unix time ⇄ dates, date calculator',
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
                name: 'PDF tools',
                description: 'Edit, sign, organize, compress, inspect and convert PDFs locally',
                icon: File01Icon,
                route: taskLink(TOOLS.pdf.defaultTask),
                tabs: [],
            },
            {
                name: 'Media tools',
                description:
                    'Inspect, edit and convert audio and video, generate sounds, and record on your device',
                icon: TOOLS.media.icon,
                route: taskLink(TOOLS.media.defaultTask),
                tabs: [],
            },
            {
                name: 'Image tools',
                description:
                    'Edit, compare, convert and batch-process images, apply effects, and make GIFs',
                icon: Image01Icon,
                route: taskLink(TOOLS['image'].defaultTask),
                tabs: [],
            },
            {
                name: 'LaTeX editor',
                description: 'Compile LaTeX documents to PDF in your browser',
                icon: TOOLS.latex.icon,
                route: taskLink(TOOLS.latex.defaultTask),
                tabs: [],
            },
        ],
    },
    {
        group: 'Reference',
        items: [
            {
                name: 'Browser and keyboard',
                description: 'Inspect browser capabilities and keyboard events',
                icon: TOOLS['developer-reference'].icon,
                route: taskLink(TOOLS['developer-reference'].defaultTask),
                tabs: [],
            },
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
                name: 'Email reader',
                description:
                    'Open EML and Outlook MSG files, read messages and download attachments',
                icon: Mail01Icon,
                route: taskLink(TOOLS['email-reader'].defaultTask),
                tabs: [],
            },
            {
                name: 'Email header analyzer',
                description: 'Read delivery hops, timing, SPF, DKIM, DMARC and ARC',
                icon: Mail01Icon,
                route: taskLink(TOOLS['email-headers'].defaultTask),
                tabs: [],
            },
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

/** The tool's tasks, in the order its menu lists them. */
export function tasksOf(tool: CatalogTool): TaskId[] {
    const id = tool.route?.params.tool;
    return id ? TOOLS[id].groups.flatMap((group) => group.tasks) : [];
}

export const findTool = (name: string) => ALL_TOOLS.find((t) => t.name === name);

/** What a not-yet-built tool says when it's picked (prototype: an info toast instead of a dead link). */
export const notBuiltMessage = (name: string, page = false) =>
    `${page ? `The ${name} page` : name} isn’t available yet.`;
