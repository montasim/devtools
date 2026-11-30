import {
    CheckmarkCircle02Icon,
    CodeSquareIcon,
    Exchange01Icon,
    FileScriptIcon,
    GitCompareIcon,
    HierarchySquare01Icon,
    Layers01Icon,
    LeftToRightBlockQuoteIcon,
    Minimize01Icon,
    QuotesIcon,
    SearchList01Icon,
    Shield01Icon,
    SourceCodeIcon,
    Table02Icon,
    TextIcon,
    TextIndentIcon,
    Typescript01Icon,
    Xml01Icon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

/** The tools that share the workspace UI (same components; their own tasks, samples and saved text). */
export const TOOL_IDS = ['json', 'xml'] as const;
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
] as const;
export type TaskId = (typeof TASK_IDS)[number];
export type InputKind = 'json' | 'toon' | 'text' | 'xml';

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
    xml: {
        title: 'Your XML',
        icon: Xml01Icon,
        placeholder: '<note>paste your XML here</note>',
        noun: 'XML',
    },
};
