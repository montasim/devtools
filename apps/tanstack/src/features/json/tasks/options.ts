import type { CsvDelimiter, CsvDelimiterOption, Indent } from '../engine';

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
}

export interface CompareOptions {
    view: 'list' | 'side';
    ignoreOrder: boolean;
    ignoreCase: boolean;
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
};
