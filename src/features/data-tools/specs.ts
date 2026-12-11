export const CSV_TASKS = {
    'csv-studio': {
        slug: 'studio',
        label: 'CSV Studio',
        description: 'Explore, clean, sort, profile, chart and export tabular data',
    },
    'csv-analyze': {
        slug: 'analyze',
        label: 'CSV Analyzer',
        description: 'Profile column types, statistics, distributions and outliers',
    },
    'csv-clean': {
        slug: 'clean',
        label: 'CSV Cleaner',
        description: 'Trim, deduplicate, rename, split and normalize columns',
    },
    'csv-charts': {
        slug: 'charts',
        label: 'CSV Charts',
        description: 'Build bar, line, histogram, scatter and pie charts',
    },
    'csv-duplicates': {
        slug: 'duplicates',
        label: 'Duplicate Row Finder',
        description: 'Find and remove exact duplicate CSV rows',
    },
    'csv-missing': {
        slug: 'missing-values',
        label: 'Missing Value Analyzer',
        description: 'Count missing values per column',
    },
    'csv-split': {
        slug: 'split-column',
        label: 'Column Splitter',
        description: 'Split a CSV column into several columns by a delimiter',
    },
    'csv-merge': {
        slug: 'merge-columns',
        label: 'Column Merger',
        description: 'Join CSV columns with a separator',
    },
    'csv-sort-filter': {
        slug: 'sort-filter',
        label: 'Sort & Filter Data',
        description: 'Sort CSV by column and filter rows',
    },
    'csv-from-tsv': {
        slug: 'from-tsv',
        label: 'TSV to CSV',
        description: 'Turn tab-separated (TSV) text into comma-separated CSV',
    },
    'csv-to-tsv': {
        slug: 'to-tsv',
        label: 'CSV to TSV',
        description: 'Turn comma-separated CSV into tab-separated (TSV) text',
    },
    'csv-to-sql': {
        slug: 'to-sql',
        label: 'CSV to SQL INSERT',
        description: 'Generate SQL INSERT and CREATE TABLE from CSV rows',
    },
} as const;
export type CsvDataTask = keyof typeof CSV_TASKS;
export const CSV_TASK_IDS = Object.keys(CSV_TASKS) as CsvDataTask[];
export const isCsvDataTask = (task: string): task is CsvDataTask => Object.hasOwn(CSV_TASKS, task);

export const STATS_TASKS = {
    'stats-summary': {
        slug: 'summary',
        label: 'Statistics Calculator',
        description: 'Calculate mean, median, mode, spread, quartiles and outliers',
    },
    'stats-deviation': {
        slug: 'deviation',
        label: 'Standard Deviation Calculator',
        description: 'Calculate sample and population variance and standard deviation',
    },
    'stats-percentile': {
        slug: 'percentile',
        label: 'Percentile Calculator',
        description: 'Calculate percentiles, quartiles and the interquartile range',
    },
} as const;
export type StatsTask = keyof typeof STATS_TASKS;
export const STATS_TASK_IDS = Object.keys(STATS_TASKS) as StatsTask[];
export const isStatsTask = (task: string): task is StatsTask => Object.hasOwn(STATS_TASKS, task);

export const DATA_INPUT_LIMIT = 5_000_000;
