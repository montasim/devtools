import type {
    CodeLanguage,
    CsvDelimiter,
    CsvDelimiterOption,
    Indent,
    KeywordCase,
    SqlDialect,
} from '../engine';
import type { EntityMode, UrlMode } from '../engine/encode';
import { type AiCleanStep, DEFAULT_AI_STEPS } from '../engine/ai-text';
import type { CleanStep, TextCase } from '../engine/text';
import { TEXT_SETTINGS, type TextSettings } from '../engine/text-operations';
import { INSERT_DEFAULTS, type InsertOptions } from '@/features/data-tools/sql-insert';

/** Per-task settings shown in the result header. Persisted so the workspace reopens as you left it. */
export interface TaskOptions {
    insert: InsertOptions;
    indent: Indent;
    sortKeys: boolean;
    /** TypeScript: name of the top-level type. */
    rootName: string;
    /** Code types: the language to write them in. */
    codeLanguage: CodeLanguage;
    tsStyle?: 'interface' | 'type';
    tsReadonly?: boolean;
    pythonStyle?: 'dataclass' | 'pydantic';
    schemaMode: 'generate' | 'check';
    schemaText: string;
    compare: CompareOptions;
    /** CSV: the delimiter to read with (auto-detected by default). */
    csvDelimiter: CsvDelimiterOption;
    /** CSV: the delimiter to write with (Format, From JSON). */
    csvOutput: CsvDelimiter;
    csvTrim: boolean;
    csvLineEndings: 'lf' | 'crlf';
    /** SQL: the dialect to read and format. */
    sqlDialect: SqlDialect;
    /** SQL Format: SELECT, select, or as written. */
    keywordCase: KeywordCase;
    /** Base64 Encode: - and _ instead of + and /, no = padding. */
    b64UrlSafe: boolean;
    /** Base64 From file: the Base64 alone, or a data: URL ready for HTML and CSS. */
    b64Output: 'base64' | 'dataurl';
    /** URL Encode: a value (encodeURIComponent) or a whole address (encodeURI). */
    urlMode: UrlMode;
    /** HTML entities Encode: &copy; / &#169; / &#xA9;. */
    entityMode: EntityMode;
    /** Style groups, Unicode and emoji categories: which one to show ('all'). */
    group: string;
    /** Emoji: skin tone for the emoji that support one. */
    skinTone: string;
    /** Text tools Change case: the case to convert to. */
    textCase: TextCase;
    /** Text tools Clean up: the steps to apply (always run in their listed order). */
    textClean: CleanStep[];
    textSettings: TextSettings;
    aiClean: AiCleanStep[];
    /** JSON Query: the JSONPath query. */
    jsonPath: string;
}

export interface CompareOptions {
    view: 'list' | 'side';
    ignoreOrder: boolean;
    ignoreCase: boolean;
    /** Line compares (SQL, Markdown): spacing and blank lines don't count. */
    ignoreSpace?: boolean;
}

export const DEFAULT_OPTIONS: TaskOptions = {
    insert: INSERT_DEFAULTS,
    indent: 2,
    sortKeys: false,
    rootName: 'Root',
    codeLanguage: 'go',
    schemaMode: 'generate',
    schemaText: '',
    compare: { view: 'list', ignoreOrder: true, ignoreCase: false },
    csvDelimiter: 'auto',
    csvOutput: ',',
    csvTrim: true,
    csvLineEndings: 'lf',
    sqlDialect: 'sql',
    keywordCase: 'upper',
    b64UrlSafe: false,
    b64Output: 'base64',
    urlMode: 'component',
    entityMode: 'named',
    group: 'all',
    skinTone: 'default',
    textCase: 'title',
    textClean: ['trim-lines', 'spaces', 'empty'],
    textSettings: TEXT_SETTINGS,
    aiClean: DEFAULT_AI_STEPS,
    jsonPath: '$.*',
};
