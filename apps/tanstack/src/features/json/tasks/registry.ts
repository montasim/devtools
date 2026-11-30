import {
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
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

/** The tools that share the workspace UI (same components; their own tasks, samples and saved text). */
export const TOOL_IDS = ['json', 'xml', 'yaml', 'csv', 'sql', 'markdown'] as const;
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
] as const;
export type TaskId = (typeof TASK_IDS)[number];
export type InputKind = 'json' | 'toon' | 'text' | 'xml' | 'yaml' | 'csv' | 'sql' | 'markdown';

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
    compareTask: TaskId;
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
};

/** A tool's tasks in menu order (Compare excluded — it has its own switch). */
export const toolOrder = (tool: ToolId): TaskId[] => TOOLS[tool].groups.flatMap((g) => g.tasks);
/** The tool a task belongs to. */
export const toolOf = (task: TaskId): ToolDef => TOOLS[TASKS[task].tool];
/** /xml/format → 'xml-format'; null when the tool has no such task. */
export const taskBySlug = (tool: ToolId, slug: string): TaskId | null =>
    TASK_IDS.find((t) => TASKS[t].tool === tool && TASKS[t].slug === slug) ?? null;
/** Typed route params for a task's page: { tool: 'xml', task: 'format' }. */
export const taskParams = (task: TaskId) => ({ tool: TASKS[task].tool, task: TASKS[task].slug });

export const isTaskId = (v: unknown): v is TaskId =>
    typeof v === 'string' && (TASK_IDS as readonly string[]).includes(v);

export const INPUT_COPY: Record<
    InputKind,
    { title: string; icon: IconSvgElement; placeholder: string; noun: string }
> = {
    json: {
        title: 'Your JSON',
        icon: SourceCodeIcon,
        placeholder: '{ "paste": "your JSON here" }',
        noun: 'JSON',
    },
    toon: {
        title: 'Your TOON',
        icon: Layers01Icon,
        placeholder: 'name: Ada\ntags[2]: admin,editor',
        noun: 'TOON',
    },
    text: { title: 'Your text', icon: TextIcon, placeholder: 'Paste any text here', noun: 'text' },
    sql: {
        title: 'Your SQL',
        icon: DatabaseIcon,
        placeholder: 'SELECT * FROM your_table;',
        noun: 'SQL',
    },
    markdown: {
        title: 'Your Markdown',
        icon: Note01Icon,
        placeholder: '# Write your Markdown here',
        noun: 'Markdown',
    },
    csv: {
        title: 'Your CSV',
        icon: Table02Icon,
        placeholder: 'paste,your,CSV\nfirst row,names,the columns',
        noun: 'CSV',
    },
    yaml: {
        title: 'Your YAML',
        icon: FileScriptIcon,
        placeholder: 'paste: your YAML here',
        noun: 'YAML',
    },
    xml: {
        title: 'Your XML',
        icon: Xml01Icon,
        placeholder: '<note>paste your XML here</note>',
        noun: 'XML',
    },
};
