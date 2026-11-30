import type { CsvDelimiter, CsvDelimiterOption, Indent, KeywordCase, SqlDialect } from '../engine';

/** Per-task settings shown in the result header. Persisted so the workspace reopens as you left it. */
export interface TaskOptions {
    indent: Indent;
    sortKeys: boolean;
    /** TypeScript: name of the top-level type. */
    rootName: string;
    schemaMode: 'generate' | 'check';
    schemaText: string;
    compare: CompareOptions;
    /** CSV: the delimiter to read with (auto-detected by default). */
    csvDelimiter: CsvDelimiterOption;
    /** CSV: the delimiter to write with (Format, From JSON). */
    csvOutput: CsvDelimiter;
    /** SQL: the dialect to read and format. */
    sqlDialect: SqlDialect;
    /** SQL Format: SELECT, select, or as written. */
    keywordCase: KeywordCase;
}

export interface CompareOptions {
    view: 'list' | 'side';
    ignoreOrder: boolean;
    ignoreCase: boolean;
    /** Line compares (SQL, Markdown): spacing and blank lines don't count. */
    ignoreSpace?: boolean;
}

export const DEFAULT_OPTIONS: TaskOptions = {
    indent: 2,
    sortKeys: false,
    rootName: 'Root',
    schemaMode: 'generate',
    schemaText: '',
    compare: { view: 'list', ignoreOrder: true, ignoreCase: false },
    csvDelimiter: 'auto',
    csvOutput: ',',
    sqlDialect: 'sql',
    keywordCase: 'upper',
};
