import {
    FingerPrintScanIcon,
    Key01Icon,
    KeyGeneratorFobIcon,
    LockPasswordIcon,
    ShieldKeyIcon,
    Certificate01Icon,
    CheckmarkCircle02Icon,
    CodeSquareIcon,
    DatabaseIcon,
    Html5Icon,
    Exchange01Icon,
    FileScriptIcon,
    GitCompareIcon,
    HierarchySquare01Icon,
    Layers01Icon,
    LeftToRightBlockQuoteIcon,
    Minimize01Icon,
    Note01Icon,
    QuotesIcon,
    SearchList01Icon,
    Shield01Icon,
    SourceCodeIcon,
    Table02Icon,
    TableIcon,
    TextIcon,
    TextIndentIcon,
    Typescript01Icon,
    ViewIcon,
    Xml01Icon,
    ArtboardIcon,
    CharacterPhoneticIcon,
    CodeIcon,
    CursorTextIcon,
    Download04Icon,
    GridViewIcon,
    Link01Icon,
    MagicWand01Icon,
    Search01Icon,
    SmileIcon,
    SquareLock02Icon,
    SquareUnlock02Icon,
    TextFontIcon,
    Upload04Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

/** The tools that share the workspace UI (same components; their own tasks, samples and saved text). */
export const TOOL_IDS = [
    'json',
    'xml',
    'yaml',
    'csv',
    'sql',
    'markdown',
    'base64',
    'url-encode',
    'html-entity',
    'unicode',
    'emoji',
    'fancy-text',
    'leet-text',
    'text-art',
    'hash',
    'password',
    'passphrase',
    'rsa-key',
    'cert-decoder',
] as const;
export type ToolId = (typeof TOOL_IDS)[number];
export const isToolId = (v: unknown): v is ToolId =>
    typeof v === 'string' && (TOOL_IDS as readonly string[]).includes(v);

/** Every task of every tool: what it's called, what it takes, and how it's grouped. Single source of truth. */
export const TASK_IDS = [
    'format',
    'minify',
    'validate',
    'compare',
    'schema',
    'tree',
    'inspect',
    'typescript',
    'yaml',
    'csv',
    'xml',
    'toon',
    'escape',
    'from-toon',
    'unescape',
    'xml-format',
    'xml-minify',
    'xml-validate',
    'xml-tree',
    'xml-to-json',
    'xml-compare',
    'yaml-format',
    'yaml-validate',
    'yaml-tree',
    'yaml-to-json',
    'yaml-from-json',
    'yaml-compare',
    'csv-table',
    'csv-format',
    'csv-validate',
    'csv-to-json',
    'csv-from-json',
    'csv-compare',
    'sql-format',
    'sql-minify',
    'sql-escape',
    'sql-unescape',
    'sql-compare',
    'md-preview',
    'md-to-html',
    'md-compare',
    'b64-encode',
    'b64-decode',
    'b64-from-file',
    'b64-to-file',
    'url-encode',
    'url-decode',
    'html-encode',
    'html-decode',
    'uni-lookup',
    'uni-inspect',
    'emoji-browse',
    'fancy-generate',
    'fancy-decode',
    'fancy-chars',
    'leet-encode',
    'leet-decode',
    'leet-chars',
    'art-generate',
    'art-decode',
    'art-styles',
    'hash-generate',
    'hash-hmac',
    'password-generate',
    'password-strength',
    'password-samples',
    'password-api',
    'passphrase-generate',
    'passphrase-samples',
    'password-hash',
    'password-verify',
    'rsa-generate',
    'cert-decode',
] as const;
export type TaskId = (typeof TASK_IDS)[number];
export type InputKind =
    | 'json'
    | 'toon'
    | 'text'
    | 'xml'
    | 'yaml'
    | 'csv'
    | 'sql'
    | 'markdown'
    /** Base64 text (or a data: URL). */
    | 'base64'
    /** A file, read as a data: URL. */
    | 'file'
    | 'url-encoded'
    | 'html-encoded'
    | 'fancy'
    | 'leet'
    | 'art'
    /** A search box: the task also runs with nothing typed (browse everything). */
    | 'search';

export interface TaskDef {
    id: TaskId;
    tool: ToolId;
    /** The task's URL segment: /xml/format → 'xml-format'. */
    slug: string;
    label: string;
    description: string;
    icon: IconSvgElement;
    input: InputKind;
    /** Compare takes two inputs (Original A, Changed B). */
    twoInputs?: boolean;
    /** The input is an optional search: with nothing typed the task shows everything. */
    browse?: boolean;
    /** A short input (search, a few words, one file) in a bar above a full-width result, not side by side. */
    stacked?: boolean;
    /** false: no Save / Share / Recent for this task (a file too big to store). */
    library?: false;
}

export const TASKS: Record<TaskId, TaskDef> = {
    format: {
        id: 'format',
        tool: 'json',
        slug: 'format',
        label: 'Format',
        description: 'Make it readable with indentation',
        icon: TextIndentIcon,
        input: 'json',
    },
    minify: {
        id: 'minify',
        tool: 'json',
        slug: 'minify',
        label: 'Minify',
        description: 'Remove spaces to make it smaller',
        icon: Minimize01Icon,
        input: 'json',
    },
    validate: {
        id: 'validate',
        tool: 'json',
        slug: 'validate',
        label: 'Validate',
        description: 'Find and explain syntax errors',
        icon: CheckmarkCircle02Icon,
        input: 'json',
    },
    compare: {
        id: 'compare',
        tool: 'json',
        slug: 'compare',
        label: 'Compare',
        description: 'See what changed between two versions',
        icon: GitCompareIcon,
        input: 'json',
        twoInputs: true,
    },
    schema: {
        id: 'schema',
        tool: 'json',
        slug: 'schema',
        label: 'Schema',
        description: 'Create a schema or check against one',
        icon: Shield01Icon,
        input: 'json',
    },
    tree: {
        id: 'tree',
        tool: 'json',
        slug: 'tree',
        label: 'Tree view',
        description: 'Browse nested data step by step',
        icon: HierarchySquare01Icon,
        input: 'json',
    },
    inspect: {
        id: 'inspect',
        tool: 'json',
        slug: 'inspect',
        label: 'Inspect',
        description: 'See types, paths, size and depth',
        icon: SearchList01Icon,
        input: 'json',
    },
    typescript: {
        id: 'typescript',
        tool: 'json',
        slug: 'typescript',
        label: 'TypeScript',
        description: 'Generate interfaces from the data',
        icon: Typescript01Icon,
        input: 'json',
    },
    yaml: {
        id: 'yaml',
        tool: 'json',
        slug: 'yaml',
        label: 'YAML',
        description: 'For config files',
        icon: FileScriptIcon,
        input: 'json',
    },
    csv: {
        id: 'csv',
        tool: 'json',
        slug: 'csv',
        label: 'CSV',
        description: 'For spreadsheets (needs a list)',
        icon: Table02Icon,
        input: 'json',
    },
    xml: {
        id: 'xml',
        tool: 'json',
        slug: 'xml',
        label: 'XML',
        description: 'For older systems and feeds',
        icon: CodeSquareIcon,
        input: 'json',
    },
    toon: {
        id: 'toon',
        tool: 'json',
        slug: 'toon',
        label: 'TOON',
        description: 'Compact format for AI prompts',
        icon: Layers01Icon,
        input: 'json',
    },
    escape: {
        id: 'escape',
        tool: 'json',
        slug: 'escape',
        label: 'Escaped string',
        description: 'Put text safely inside a JSON string',
        icon: QuotesIcon,
        input: 'text',
    },
    'from-toon': {
        id: 'from-toon',
        tool: 'json',
        slug: 'from-toon',
        label: 'From TOON',
        description: 'Turn TOON back into JSON',
        icon: Exchange01Icon,
        input: 'toon',
    },
    unescape: {
        id: 'unescape',
        tool: 'json',
        slug: 'unescape',
        label: 'Unescape string',
        description: 'Turn \\n and \\" back into plain text',
        icon: LeftToRightBlockQuoteIcon,
        input: 'text',
    },

    // ---------- XML (the old XML tool's Diff, Format, Minify, Viewer and Parser, plus Validate) ----------
    'xml-format': {
        id: 'xml-format',
        tool: 'xml',
        slug: 'format',
        label: 'Format',
        description: 'Make it readable with indentation',
        icon: TextIndentIcon,
        input: 'xml',
    },
    'xml-minify': {
        id: 'xml-minify',
        tool: 'xml',
        slug: 'minify',
        label: 'Minify',
        description: 'Remove spaces to make it smaller',
        icon: Minimize01Icon,
        input: 'xml',
    },
    'xml-validate': {
        id: 'xml-validate',
        tool: 'xml',
        slug: 'validate',
        label: 'Validate',
        description: 'Find and explain syntax errors',
        icon: CheckmarkCircle02Icon,
        input: 'xml',
    },
    'xml-tree': {
        id: 'xml-tree',
        tool: 'xml',
        slug: 'tree',
        label: 'Tree view',
        description: 'Browse elements and attributes',
        icon: HierarchySquare01Icon,
        input: 'xml',
    },
    'xml-to-json': {
        id: 'xml-to-json',
        tool: 'xml',
        slug: 'to-json',
        label: 'To JSON',
        description: 'Turn elements and attributes into JSON',
        icon: Exchange01Icon,
        input: 'xml',
    },
    'xml-compare': {
        id: 'xml-compare',
        tool: 'xml',
        slug: 'compare',
        label: 'Compare',
        description: 'See what changed between two versions',
        icon: GitCompareIcon,
        input: 'xml',
        twoInputs: true,
    },

    // ---------- YAML (the old YAML tool's Format, YAML → JSON, JSON → YAML and Validate, plus Tree view and Compare) ----------
    'yaml-format': {
        id: 'yaml-format',
        tool: 'yaml',
        slug: 'format',
        label: 'Format',
        description: 'Tidy the indentation (comments are kept)',
        icon: TextIndentIcon,
        input: 'yaml',
    },
    'yaml-validate': {
        id: 'yaml-validate',
        tool: 'yaml',
        slug: 'validate',
        label: 'Validate',
        description: 'Find and explain syntax errors',
        icon: CheckmarkCircle02Icon,
        input: 'yaml',
    },
    'yaml-tree': {
        id: 'yaml-tree',
        tool: 'yaml',
        slug: 'tree',
        label: 'Tree view',
        description: 'Browse nested keys step by step',
        icon: HierarchySquare01Icon,
        input: 'yaml',
    },
    'yaml-to-json': {
        id: 'yaml-to-json',
        tool: 'yaml',
        slug: 'to-json',
        label: 'To JSON',
        description: 'Turn YAML into JSON',
        icon: Exchange01Icon,
        input: 'yaml',
    },
    'yaml-from-json': {
        id: 'yaml-from-json',
        tool: 'yaml',
        slug: 'from-json',
        label: 'From JSON',
        description: 'Turn JSON into YAML',
        icon: FileScriptIcon,
        input: 'json',
    },
    'yaml-compare': {
        id: 'yaml-compare',
        tool: 'yaml',
        slug: 'compare',
        label: 'Compare',
        description: 'See what changed between two versions',
        icon: GitCompareIcon,
        input: 'yaml',
        twoInputs: true,
    },

    // ---------- CSV (the old CSV tool's Preview and Convert both ways, plus Format, Validate and Compare) ----------
    'csv-table': {
        id: 'csv-table',
        tool: 'csv',
        slug: 'table',
        label: 'Table view',
        description: 'See the rows as a table',
        icon: TableIcon,
        input: 'csv',
    },
    'csv-format': {
        id: 'csv-format',
        tool: 'csv',
        slug: 'format',
        label: 'Format',
        description: 'Tidy quotes and spacing, or change the delimiter',
        icon: TextIndentIcon,
        input: 'csv',
    },
    'csv-validate': {
        id: 'csv-validate',
        tool: 'csv',
        slug: 'validate',
        label: 'Validate',
        description: 'Find broken quotes and uneven rows',
        icon: CheckmarkCircle02Icon,
        input: 'csv',
    },
    'csv-to-json': {
        id: 'csv-to-json',
        tool: 'csv',
        slug: 'to-json',
        label: 'To JSON',
        description: 'Turn rows into a JSON list',
        icon: Exchange01Icon,
        input: 'csv',
    },
    'csv-from-json': {
        id: 'csv-from-json',
        tool: 'csv',
        slug: 'from-json',
        label: 'From JSON',
        description: 'Turn a JSON list into CSV',
        icon: Table02Icon,
        input: 'json',
    },
    'csv-compare': {
        id: 'csv-compare',
        tool: 'csv',
        slug: 'compare',
        label: 'Compare',
        description: 'See which rows and cells changed',
        icon: GitCompareIcon,
        input: 'csv',
        twoInputs: true,
    },

    // ---------- SQL (the old SQL tool's Format, Minify and Escape both ways, plus Compare) ----------
    'sql-format': {
        id: 'sql-format',
        tool: 'sql',
        slug: 'format',
        label: 'Format',
        description: 'Indent clauses and set keyword case, in your dialect',
        icon: TextIndentIcon,
        input: 'sql',
    },
    'sql-minify': {
        id: 'sql-minify',
        tool: 'sql',
        slug: 'minify',
        label: 'Minify',
        description: 'One line, no comments (quoted text is kept)',
        icon: Minimize01Icon,
        input: 'sql',
    },
    'sql-escape': {
        id: 'sql-escape',
        tool: 'sql',
        slug: 'escape',
        label: 'Escape',
        description: "Put text safely inside a SQL string ('')",
        icon: QuotesIcon,
        input: 'text',
    },
    'sql-unescape': {
        id: 'sql-unescape',
        tool: 'sql',
        slug: 'unescape',
        label: 'Unescape',
        description: 'Turn a SQL string back into plain text',
        icon: LeftToRightBlockQuoteIcon,
        input: 'text',
    },
    'sql-compare': {
        id: 'sql-compare',
        tool: 'sql',
        slug: 'compare',
        label: 'Compare',
        description: 'See which lines changed between two queries',
        icon: GitCompareIcon,
        input: 'sql',
        twoInputs: true,
    },

    // ---------- Markdown (the old Markdown tool's Preview, Copy HTML as its own task, plus Compare) ----------
    'md-preview': {
        id: 'md-preview',
        tool: 'markdown',
        slug: 'preview',
        label: 'Preview',
        description: 'See it rendered as you type',
        icon: ViewIcon,
        input: 'markdown',
    },
    'md-to-html': {
        id: 'md-to-html',
        tool: 'markdown',
        slug: 'to-html',
        label: 'To HTML',
        description: 'Get the HTML for a web page or email',
        icon: Html5Icon,
        input: 'markdown',
    },
    'md-compare': {
        id: 'md-compare',
        tool: 'markdown',
        slug: 'compare',
        label: 'Compare',
        description: 'See which lines changed between two drafts',
        icon: GitCompareIcon,
        input: 'markdown',
        twoInputs: true,
    },

    // ---------- Base64 (the old tool’s Media ↔ Base64, plus text Encode / Decode) ----------
    'b64-encode': {
        id: 'b64-encode',
        tool: 'base64',
        slug: 'encode',
        label: 'Encode',
        description: 'Turn text into Base64',
        icon: SquareLock02Icon,
        input: 'text',
    },
    'b64-decode': {
        id: 'b64-decode',
        tool: 'base64',
        slug: 'decode',
        label: 'Decode',
        description: 'Turn Base64 back into text',
        icon: SquareUnlock02Icon,
        input: 'base64',
    },
    'b64-from-file': {
        id: 'b64-from-file',
        tool: 'base64',
        slug: 'from-file',
        label: 'From file',
        description: 'Turn an image, PDF or any file into Base64',
        icon: Upload04Icon,
        input: 'file',
        stacked: true,
        library: false,
    },
    'b64-to-file': {
        id: 'b64-to-file',
        tool: 'base64',
        slug: 'to-file',
        label: 'To file',
        description: 'Preview and download the file inside Base64',
        icon: Download04Icon,
        input: 'base64',
    },

    // ---------- URL encode ----------
    'url-encode': {
        id: 'url-encode',
        tool: 'url-encode',
        slug: 'encode',
        label: 'Encode',
        description: 'Make text safe to put in a web address',
        icon: SquareLock02Icon,
        input: 'text',
    },
    'url-decode': {
        id: 'url-decode',
        tool: 'url-encode',
        slug: 'decode',
        label: 'Decode',
        description: 'Turn %20-style codes back into text',
        icon: SquareUnlock02Icon,
        input: 'url-encoded',
    },

    // ---------- HTML entities ----------
    'html-encode': {
        id: 'html-encode',
        tool: 'html-entity',
        slug: 'encode',
        label: 'Encode',
        description: 'Turn < > & and symbols into HTML entities',
        icon: SquareLock02Icon,
        input: 'text',
    },
    'html-decode': {
        id: 'html-decode',
        tool: 'html-entity',
        slug: 'decode',
        label: 'Decode',
        description: 'Turn &amp;-style entities back into text',
        icon: SquareUnlock02Icon,
        input: 'html-encoded',
    },

    // ---------- Unicode (Lookup, plus Inspect text) ----------
    'uni-lookup': {
        id: 'uni-lookup',
        tool: 'unicode',
        slug: 'lookup',
        label: 'Lookup',
        description: 'Find a character by name, symbol or code',
        icon: Search01Icon,
        input: 'search',
        browse: true,
        stacked: true,
    },
    'uni-inspect': {
        id: 'uni-inspect',
        tool: 'unicode',
        slug: 'inspect',
        label: 'Inspect text',
        description: 'See every character in your text and its codes',
        icon: CharacterPhoneticIcon,
        input: 'text',
    },

    // ---------- Emoji ----------
    'emoji-browse': {
        id: 'emoji-browse',
        tool: 'emoji',
        slug: 'browse',
        label: 'Browse',
        description: 'Find an emoji and copy it',
        icon: SmileIcon,
        input: 'search',
        browse: true,
        stacked: true,
    },

    // ---------- Fancy text ----------
    'fancy-generate': {
        id: 'fancy-generate',
        tool: 'fancy-text',
        slug: 'generate',
        label: 'Generate',
        description: 'Your text in every fancy Unicode style',
        icon: MagicWand01Icon,
        input: 'text',
        stacked: true,
    },
    'fancy-decode': {
        id: 'fancy-decode',
        tool: 'fancy-text',
        slug: 'decode',
        label: 'Decode',
        description: 'Turn fancy text back into plain text',
        icon: SquareUnlock02Icon,
        input: 'fancy',
    },
    'fancy-chars': {
        id: 'fancy-chars',
        tool: 'fancy-text',
        slug: 'characters',
        label: 'Characters',
        description: 'Every style’s character chart',
        icon: GridViewIcon,
        input: 'search',
        browse: true,
        stacked: true,
    },

    // ---------- Leet text ----------
    'leet-encode': {
        id: 'leet-encode',
        tool: 'leet-text',
        slug: 'encode',
        label: 'Encode',
        description: 'Your text in every 1337 style',
        icon: CursorTextIcon,
        input: 'text',
        stacked: true,
    },
    'leet-decode': {
        id: 'leet-decode',
        tool: 'leet-text',
        slug: 'decode',
        label: 'Decode',
        description: 'Turn 1337 back into plain text',
        icon: SquareUnlock02Icon,
        input: 'leet',
    },
    'leet-chars': {
        id: 'leet-chars',
        tool: 'leet-text',
        slug: 'characters',
        label: 'Characters',
        description: 'Every level’s character chart',
        icon: GridViewIcon,
        input: 'search',
        browse: true,
        stacked: true,
    },

    // ---------- Text art ----------
    'art-generate': {
        id: 'art-generate',
        tool: 'text-art',
        slug: 'generate',
        label: 'Generate',
        description: 'Your text as ASCII banners, boxes and blocks',
        icon: ArtboardIcon,
        input: 'text',
        stacked: true,
    },
    'art-decode': {
        id: 'art-decode',
        tool: 'text-art',
        slug: 'decode',
        label: 'Decode',
        description: 'Read the text inside text art',
        icon: SquareUnlock02Icon,
        input: 'art',
    },
    'art-styles': {
        id: 'art-styles',
        tool: 'text-art',
        slug: 'styles',
        label: 'Styles',
        description: 'Browse every text art style',
        icon: GridViewIcon,
        input: 'search',
        browse: true,
        stacked: true,
    },
    'hash-generate': {
        id: 'hash-generate',
        tool: 'hash',
        slug: 'generate',
        label: 'Generate',
        description: 'Generate MD5 and SHA digests',
        icon: FingerPrintScanIcon,
        input: 'text',
    },
    'hash-hmac': {
        id: 'hash-hmac',
        tool: 'hash',
        slug: 'hmac',
        label: 'HMAC',
        description: 'Compute keyed SHA message authentication codes',
        icon: FingerPrintScanIcon,
        input: 'text',
    },
    'password-generate': {
        id: 'password-generate',
        tool: 'password',
        slug: 'generate',
        label: 'Generate',
        description: 'Create random passwords and passphrases',
        icon: Key01Icon,
        input: 'text',
    },
    'password-strength': {
        id: 'password-strength',
        tool: 'password',
        slug: 'strength-checker',
        label: 'Strength checker',
        description: 'Check password strength and common patterns',
        icon: Key01Icon,
        input: 'text',
    },
    'password-samples': {
        id: 'password-samples',
        tool: 'password',
        slug: 'sample-data',
        label: 'Common passwords',
        description: 'Browse common-password statistics and samples',
        icon: Key01Icon,
        input: 'text',
    },
    'password-api': {
        id: 'password-api',
        tool: 'password',
        slug: 'api-ref',
        label: 'API reference',
        description: 'Try and integrate the password leak checker API',
        icon: Key01Icon,
        input: 'text',
    },
    'passphrase-generate': {
        id: 'passphrase-generate',
        tool: 'passphrase',
        slug: 'generate',
        label: 'Generate',
        description: 'Create memorable word passphrases',
        icon: KeyGeneratorFobIcon,
        input: 'text',
    },
    'passphrase-samples': {
        id: 'passphrase-samples',
        tool: 'passphrase',
        slug: 'sample-data',
        label: 'Word list',
        description: 'Browse the passphrase word list',
        icon: KeyGeneratorFobIcon,
        input: 'text',
    },
    'password-hash': {
        id: 'password-hash',
        tool: 'password',
        slug: 'hash',
        label: 'Hash',
        description: 'Hash passwords with bcrypt or Argon2',
        icon: LockPasswordIcon,
        input: 'text',
    },
    'password-verify': {
        id: 'password-verify',
        tool: 'password',
        slug: 'verify',
        label: 'Verify',
        description: 'Verify a password against an encoded hash',
        icon: LockPasswordIcon,
        input: 'text',
    },
    'rsa-generate': {
        id: 'rsa-generate',
        tool: 'rsa-key',
        slug: 'generate',
        label: 'Generate',
        description: 'Generate RSA public and private keys',
        icon: ShieldKeyIcon,
        input: 'text',
    },
    'cert-decode': {
        id: 'cert-decode',
        tool: 'cert-decoder',
        slug: 'decode',
        label: 'Decode',
        description: 'Inspect a PEM-encoded SSL or TLS certificate',
        icon: Certificate01Icon,
        input: 'text',
    },
};

export interface TaskGroup {
    name: string;
    tasks: TaskId[];
}

/** Everything that differs between tools; the workspace UI reads it instead of assuming JSON. */
export interface ToolDef {
    id: ToolId;
    /** "JSON", "XML" — in titles, breadcrumbs and messages ("Valid XML"). */
    name: string;
    icon: IconSvgElement;
    /** Grouped by intent for the "More" menu. Compare lives in the Workspace · Compare switch instead. */
    groups: TaskGroup[];
    /** The "More" menu's columns, as lists of group names. */
    menuColumns: string[][];
    /** The chips shown directly in the toolbar. */
    quick: TaskId[];
    /** Example words for the More menu's filter. */
    filterHint: string;
    defaultTask: TaskId;
    /** Tools without one (Encode & decode) hide the Workspace · Compare switch. */
    compareTask?: TaskId;
    workspace?: 'security';
    /** false: quick lookups and generators — nothing worth saving, sharing or listing in Recent. */
    library?: false;
}

export const TOOLS: Record<ToolId, ToolDef> = {
    json: {
        id: 'json',
        name: 'JSON',
        icon: SourceCodeIcon,
        groups: [
            { name: 'Clean up', tasks: ['format', 'minify'] },
            { name: 'Check', tasks: ['validate', 'schema'] },
            { name: 'Explore', tasks: ['tree', 'inspect'] },
            {
                name: 'Convert JSON to…',
                tasks: ['typescript', 'yaml', 'csv', 'xml', 'toon', 'escape'],
            },
            { name: 'Convert to JSON', tasks: ['from-toon', 'unescape'] },
        ],
        menuColumns: [['Clean up', 'Check'], ['Convert JSON to…'], ['Explore', 'Convert to JSON']],
        quick: ['format', 'minify', 'validate', 'tree', 'typescript', 'yaml'],
        filterHint: 'e.g. “csv” or “types”',
        defaultTask: 'format',
        compareTask: 'compare',
    },
    xml: {
        id: 'xml',
        name: 'XML',
        icon: Xml01Icon,
        groups: [
            { name: 'Clean up', tasks: ['xml-format', 'xml-minify'] },
            { name: 'Check', tasks: ['xml-validate'] },
            { name: 'Explore', tasks: ['xml-tree'] },
            { name: 'Convert XML to…', tasks: ['xml-to-json'] },
        ],
        menuColumns: [['Clean up', 'Check'], ['Explore'], ['Convert XML to…']],
        quick: ['xml-format', 'xml-minify', 'xml-validate', 'xml-tree', 'xml-to-json'],
        filterHint: 'e.g. “json” or “tree”',
        defaultTask: 'xml-format',
        compareTask: 'xml-compare',
    },
    yaml: {
        id: 'yaml',
        name: 'YAML',
        icon: FileScriptIcon,
        groups: [
            { name: 'Clean up', tasks: ['yaml-format'] },
            { name: 'Check', tasks: ['yaml-validate'] },
            { name: 'Explore', tasks: ['yaml-tree'] },
            { name: 'Convert YAML to…', tasks: ['yaml-to-json'] },
            { name: 'Convert to YAML', tasks: ['yaml-from-json'] },
        ],
        menuColumns: [['Clean up', 'Check'], ['Explore', 'Convert to YAML'], ['Convert YAML to…']],
        quick: ['yaml-format', 'yaml-validate', 'yaml-tree', 'yaml-to-json', 'yaml-from-json'],
        filterHint: 'e.g. “json” or “tree”',
        defaultTask: 'yaml-format',
        compareTask: 'yaml-compare',
    },
    csv: {
        id: 'csv',
        name: 'CSV',
        icon: Table02Icon,
        groups: [
            { name: 'Explore', tasks: ['csv-table'] },
            { name: 'Clean up', tasks: ['csv-format'] },
            { name: 'Check', tasks: ['csv-validate'] },
            { name: 'Convert CSV to…', tasks: ['csv-to-json'] },
            { name: 'Convert to CSV', tasks: ['csv-from-json'] },
        ],
        menuColumns: [['Explore', 'Clean up'], ['Check', 'Convert to CSV'], ['Convert CSV to…']],
        quick: ['csv-table', 'csv-format', 'csv-validate', 'csv-to-json', 'csv-from-json'],
        filterHint: 'e.g. “json” or “table”',
        defaultTask: 'csv-table',
        compareTask: 'csv-compare',
    },
    sql: {
        id: 'sql',
        name: 'SQL',
        icon: DatabaseIcon,
        groups: [
            { name: 'Clean up', tasks: ['sql-format', 'sql-minify'] },
            { name: 'Strings', tasks: ['sql-escape', 'sql-unescape'] },
        ],
        menuColumns: [['Clean up'], ['Strings']],
        quick: ['sql-format', 'sql-minify', 'sql-escape', 'sql-unescape'],
        filterHint: 'e.g. “minify” or “escape”',
        defaultTask: 'sql-format',
        compareTask: 'sql-compare',
    },
    markdown: {
        id: 'markdown',
        name: 'Markdown',
        icon: Note01Icon,
        groups: [
            { name: 'View', tasks: ['md-preview'] },
            { name: 'Convert Markdown to…', tasks: ['md-to-html'] },
        ],
        menuColumns: [['View'], ['Convert Markdown to…']],
        quick: ['md-preview', 'md-to-html'],
        filterHint: 'e.g. “html”',
        defaultTask: 'md-preview',
        compareTask: 'md-compare',
    },
    base64: {
        id: 'base64',
        name: 'Base64',
        icon: Exchange01Icon,
        groups: [
            { name: 'Text', tasks: ['b64-encode', 'b64-decode'] },
            { name: 'Files', tasks: ['b64-from-file', 'b64-to-file'] },
        ],
        menuColumns: [['Text'], ['Files']],
        quick: ['b64-encode', 'b64-decode', 'b64-from-file', 'b64-to-file'],
        filterHint: 'e.g. “file” or “decode”',
        defaultTask: 'b64-encode',
    },
    'url-encode': {
        id: 'url-encode',
        name: 'URL',
        icon: Link01Icon,
        groups: [{ name: 'Convert', tasks: ['url-encode', 'url-decode'] }],
        menuColumns: [['Convert']],
        quick: ['url-encode', 'url-decode'],
        filterHint: 'e.g. “decode”',
        defaultTask: 'url-encode',
    },
    'html-entity': {
        id: 'html-entity',
        name: 'HTML entities',
        icon: CodeIcon,
        groups: [{ name: 'Convert', tasks: ['html-encode', 'html-decode'] }],
        menuColumns: [['Convert']],
        quick: ['html-encode', 'html-decode'],
        filterHint: 'e.g. “decode”',
        defaultTask: 'html-encode',
    },
    unicode: {
        id: 'unicode',
        library: false,
        name: 'Unicode',
        icon: TextFontIcon,
        groups: [{ name: 'Find', tasks: ['uni-lookup', 'uni-inspect'] }],
        menuColumns: [['Find']],
        quick: ['uni-lookup', 'uni-inspect'],
        filterHint: 'e.g. “inspect”',
        defaultTask: 'uni-lookup',
    },
    emoji: {
        id: 'emoji',
        library: false,
        name: 'Emoji',
        icon: SmileIcon,
        groups: [{ name: 'Find', tasks: ['emoji-browse'] }],
        menuColumns: [['Find']],
        quick: ['emoji-browse'],
        filterHint: 'e.g. “browse”',
        defaultTask: 'emoji-browse',
    },
    'fancy-text': {
        id: 'fancy-text',
        library: false,
        name: 'Fancy text',
        icon: MagicWand01Icon,
        groups: [
            { name: 'Convert', tasks: ['fancy-generate', 'fancy-decode'] },
            { name: 'Reference', tasks: ['fancy-chars'] },
        ],
        menuColumns: [['Convert'], ['Reference']],
        quick: ['fancy-generate', 'fancy-decode', 'fancy-chars'],
        filterHint: 'e.g. “decode”',
        defaultTask: 'fancy-generate',
    },
    'leet-text': {
        id: 'leet-text',
        library: false,
        name: 'Leet text',
        icon: CursorTextIcon,
        groups: [
            { name: 'Convert', tasks: ['leet-encode', 'leet-decode'] },
            { name: 'Reference', tasks: ['leet-chars'] },
        ],
        menuColumns: [['Convert'], ['Reference']],
        quick: ['leet-encode', 'leet-decode', 'leet-chars'],
        filterHint: 'e.g. “decode”',
        defaultTask: 'leet-encode',
    },
    'text-art': {
        id: 'text-art',
        library: false,
        name: 'Text art',
        icon: ArtboardIcon,
        groups: [
            { name: 'Convert', tasks: ['art-generate', 'art-decode'] },
            { name: 'Reference', tasks: ['art-styles'] },
        ],
        menuColumns: [['Convert'], ['Reference']],
        quick: ['art-generate', 'art-decode', 'art-styles'],
        filterHint: 'e.g. “decode”',
        defaultTask: 'art-generate',
    },
    hash: {
        id: 'hash',
        name: 'Hash',
        icon: FingerPrintScanIcon,
        groups: [{ name: 'Security', tasks: ['hash-generate', 'hash-hmac'] }],
        menuColumns: [['Security']],
        quick: ['hash-generate', 'hash-hmac'],
        filterHint: 'Hash',
        defaultTask: 'hash-generate',
        workspace: 'security',
    },
    password: {
        id: 'password',
        name: 'Password',
        icon: Key01Icon,
        groups: [
            {
                name: 'Security',
                tasks: [
                    'password-generate',
                    'password-strength',
                    'password-hash',
                    'password-verify',
                    'password-samples',
                    'password-api',
                ],
            },
        ],
        menuColumns: [['Security']],
        quick: [
            'password-generate',
            'password-strength',
            'password-hash',
            'password-verify',
            'password-samples',
            'password-api',
        ],
        filterHint: 'Password',
        defaultTask: 'password-generate',
        workspace: 'security',
    },
    passphrase: {
        id: 'passphrase',
        name: 'Passphrase',
        icon: KeyGeneratorFobIcon,
        groups: [{ name: 'Security', tasks: ['passphrase-generate', 'passphrase-samples'] }],
        menuColumns: [['Security']],
        quick: ['passphrase-generate', 'passphrase-samples'],
        filterHint: 'Passphrase',
        defaultTask: 'passphrase-generate',
        workspace: 'security',
    },
    'rsa-key': {
        id: 'rsa-key',
        name: 'RSA keys',
        icon: ShieldKeyIcon,
        groups: [{ name: 'Security', tasks: ['rsa-generate'] }],
        menuColumns: [['Security']],
        quick: ['rsa-generate'],
        filterHint: 'RSA keys',
        defaultTask: 'rsa-generate',
        workspace: 'security',
    },
    'cert-decoder': {
        id: 'cert-decoder',
        name: 'Certificate decoder',
        icon: Certificate01Icon,
        groups: [{ name: 'Security', tasks: ['cert-decode'] }],
        menuColumns: [['Security']],
        quick: ['cert-decode'],
        filterHint: 'Certificate decoder',
        defaultTask: 'cert-decode',
        workspace: 'security',
    },
};

/** A tool's tasks in menu order (Compare excluded — it has its own switch). */
export const toolOrder = (tool: ToolId): TaskId[] => TOOLS[tool].groups.flatMap((g) => g.tasks);
/** The tool a task belongs to. */
export const toolOf = (task: TaskId): ToolDef => TOOLS[TASKS[task].tool];
export const isSecurityTask = (task: TaskId) => toolOf(task).workspace === 'security';

/** /xml/format → 'xml-format'; null when the tool has no such task. */
export const taskBySlug = (tool: ToolId, slug: string): TaskId | null =>
    TASK_IDS.find((t) => TASKS[t].tool === tool && TASKS[t].slug === slug) ?? null;
/** Typed route params for a task's page: { tool: 'xml', task: 'format' }. */
export const taskParams = (task: TaskId) => ({ tool: TASKS[task].tool, task: TASKS[task].slug });

export const isTaskId = (v: unknown): v is TaskId =>
    typeof v === 'string' && (TASK_IDS as readonly string[]).includes(v);

export const INPUT_COPY: Record<
    InputKind,
    {
        title: string;
        icon: IconSvgElement;
        placeholder: string;
        noun: string;
        /** Files Import offers (the picker's accept list). */
        accept?: string;
        /** Import and drop read the file as a data: URL instead of text. */
        binary?: boolean;
    }
> = {
    base64: {
        title: 'Your Base64',
        icon: Exchange01Icon,
        placeholder: 'Paste Base64 or a data: URL here',
        noun: 'Base64',
        accept: '.txt,.b64,text/plain',
    },
    file: {
        title: 'Your file',
        icon: Upload04Icon,
        placeholder: 'Drop a file here, or use Import (images, PDF, audio, video… up to 5 MB)',
        noun: 'file',
        binary: true,
    },
    'url-encoded': {
        title: 'Encoded text',
        icon: Link01Icon,
        placeholder: 'Paste encoded text, e.g. hello%20world',
        noun: 'encoded text',
    },
    'html-encoded': {
        title: 'Encoded HTML',
        icon: CodeIcon,
        placeholder: 'Paste text with entities, e.g. &lt;b&gt;',
        noun: 'encoded HTML',
        accept: '.html,.htm,.txt,text/html,text/plain',
    },
    fancy: {
        title: 'Fancy text',
        icon: MagicWand01Icon,
        placeholder: 'Paste fancy text, e.g. 𝐇𝐞𝐥𝐥𝐨',
        noun: 'fancy text',
    },
    leet: {
        title: 'Leet text',
        icon: CursorTextIcon,
        placeholder: 'Paste 1337 text, e.g. h3ll0',
        noun: 'leet text',
    },
    art: {
        title: 'Text art',
        icon: ArtboardIcon,
        placeholder: 'Paste text art here',
        noun: 'text art',
    },
    search: {
        title: 'Search',
        icon: Search01Icon,
        placeholder: 'Type to search, or leave empty to see everything',
        noun: 'search',
    },
    json: {
        title: 'Your JSON',
        icon: SourceCodeIcon,
        placeholder: '{ "paste": "your JSON here" }',
        noun: 'JSON',
        accept: '.json,.txt,application/json,text/plain',
    },
    toon: {
        title: 'Your TOON',
        icon: Layers01Icon,
        placeholder: 'name: Ada\ntags[2]: admin,editor',
        noun: 'TOON',
        accept: '.toon,.txt,text/plain',
    },
    text: { title: 'Your text', icon: TextIcon, placeholder: 'Paste any text here', noun: 'text' },
    sql: {
        title: 'Your SQL',
        icon: DatabaseIcon,
        placeholder: 'SELECT * FROM your_table;',
        noun: 'SQL',
        accept: '.sql,.txt,text/plain',
    },
    markdown: {
        title: 'Your Markdown',
        icon: Note01Icon,
        placeholder: '# Write your Markdown here',
        noun: 'Markdown',
        accept: '.md,.markdown,.txt,text/markdown,text/plain',
    },
    csv: {
        title: 'Your CSV',
        icon: Table02Icon,
        placeholder: 'paste,your,CSV\nfirst row,names,the columns',
        noun: 'CSV',
        accept: '.csv,.tsv,.txt,text/csv,text/plain',
    },
    yaml: {
        title: 'Your YAML',
        icon: FileScriptIcon,
        placeholder: 'paste: your YAML here',
        noun: 'YAML',
        accept: '.yaml,.yml,.txt,text/yaml,text/plain',
    },
    xml: {
        title: 'Your XML',
        icon: Xml01Icon,
        placeholder: '<note>paste your XML here</note>',
        noun: 'XML',
        accept: '.xml,.svg,.rss,.txt,application/xml,text/xml,text/plain',
    },
};

/** Save, Share and My library → Recent: off for quick utilities and for files too big to keep. */
export const keepsInLibrary = (task: TaskId) =>
    TASKS[task].library !== false && TOOLS[TASKS[task].tool].library !== false;
/** A tool with just one task and no Compare needs no task bar. */
export const isSingleTask = (tool: ToolId) =>
    toolOrder(tool).length === 1 && !TOOLS[tool].compareTask;

/** Results copied one item at a time (each card / character / emoji has its own Copy). */
const PER_ITEM_COPY = new Set<TaskId>([
    'uni-lookup',
    'uni-inspect',
    'emoji-browse',
    'fancy-generate',
    'fancy-chars',
    'leet-encode',
    'leet-chars',
    'art-generate',
    'art-styles',
]);
/** Short "this is valid" reports: nothing to copy, save or enlarge. */
const REPORTS = new Set<TaskId>(['validate', 'xml-validate', 'yaml-validate', 'csv-validate']);

/**
 * Which result actions mean something for a task: whole-result Copy / Download only when the result
 * is one thing to take away, Full screen only when there is more to see than the page already shows.
 */
export function resultActions(task: TaskId) {
    const none = PER_ITEM_COPY.has(task) || REPORTS.has(task);
    return {
        // Base64 → file: copying would give back your own input; the file is what you download
        copy: !none && task !== 'b64-to-file',
        download: !none,
        // Single-card pages already fill the page
        fullScreen: !none && !TASKS[task].stacked,
    };
}

/**
 * Where a task's page is: just /emoji for a tool with one task (no task bar, so no task in the address),
 * /json/format for the rest. Every link to a tool goes through this.
 */
export function taskLink(task: TaskId) {
    const tool = TASKS[task].tool;
    return isSingleTask(tool)
        ? { to: '/$tool' as const, params: { tool } }
        : { to: '/$tool/$task' as const, params: taskParams(task) };
}
