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
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

/** Every JSON task: what it's called, what it takes, and how it's grouped. Single source of truth. */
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
] as const;
export type TaskId = (typeof TASK_IDS)[number];
export type InputKind = 'json' | 'toon' | 'text';

export interface TaskDef {
    id: TaskId;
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
        label: 'Format',
        description: 'Make it readable with indentation',
        icon: TextIndentIcon,
        input: 'json',
    },
    minify: {
        id: 'minify',
        label: 'Minify',
        description: 'Remove spaces to make it smaller',
        icon: Minimize01Icon,
        input: 'json',
    },
    validate: {
        id: 'validate',
        label: 'Validate',
        description: 'Find and explain syntax errors',
        icon: CheckmarkCircle02Icon,
        input: 'json',
    },
    compare: {
        id: 'compare',
        label: 'Compare',
        description: 'See what changed between two versions',
        icon: GitCompareIcon,
        input: 'json',
        twoInputs: true,
    },
    schema: {
        id: 'schema',
        label: 'Schema',
        description: 'Create a schema or check against one',
        icon: Shield01Icon,
        input: 'json',
    },
    tree: {
        id: 'tree',
        label: 'Tree view',
        description: 'Browse nested data step by step',
        icon: HierarchySquare01Icon,
        input: 'json',
    },
    inspect: {
        id: 'inspect',
        label: 'Inspect',
        description: 'See types, paths, size and depth',
        icon: SearchList01Icon,
        input: 'json',
    },
    typescript: {
        id: 'typescript',
        label: 'TypeScript',
        description: 'Generate interfaces from the data',
        icon: Typescript01Icon,
        input: 'json',
    },
    yaml: {
        id: 'yaml',
        label: 'YAML',
        description: 'For config files',
        icon: FileScriptIcon,
        input: 'json',
    },
    csv: {
        id: 'csv',
        label: 'CSV',
        description: 'For spreadsheets (needs a list)',
        icon: Table02Icon,
        input: 'json',
    },
    xml: {
        id: 'xml',
        label: 'XML',
        description: 'For older systems and feeds',
        icon: CodeSquareIcon,
        input: 'json',
    },
    toon: {
        id: 'toon',
        label: 'TOON',
        description: 'Compact format for AI prompts',
        icon: Layers01Icon,
        input: 'json',
    },
    escape: {
        id: 'escape',
        label: 'Escaped string',
        description: 'Put text safely inside a JSON string',
        icon: QuotesIcon,
        input: 'text',
    },
    'from-toon': {
        id: 'from-toon',
        label: 'From TOON',
        description: 'Turn TOON back into JSON',
        icon: Exchange01Icon,
        input: 'toon',
    },
    unescape: {
        id: 'unescape',
        label: 'Unescape string',
        description: 'Turn \\n and \\" back into plain text',
        icon: LeftToRightBlockQuoteIcon,
        input: 'text',
    },
};

/** Grouped by intent for the "More" menu. Compare lives in the Workspace · Compare switch instead. */
export const TASK_GROUPS: { name: string; tasks: TaskId[] }[] = [
    { name: 'Clean up', tasks: ['format', 'minify'] },
    { name: 'Check', tasks: ['validate', 'schema'] },
    { name: 'Explore', tasks: ['tree', 'inspect'] },
    { name: 'Convert JSON to…', tasks: ['typescript', 'yaml', 'csv', 'xml', 'toon', 'escape'] },
    { name: 'Convert to JSON', tasks: ['from-toon', 'unescape'] },
];

/** The chips shown directly in the toolbar. */
export const QUICK_TASKS: TaskId[] = ['format', 'minify', 'validate', 'tree', 'typescript', 'yaml'];
export const DEFAULT_TASK: TaskId = 'format';
export const TASK_ORDER: TaskId[] = TASK_GROUPS.flatMap((g) => g.tasks);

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
};
