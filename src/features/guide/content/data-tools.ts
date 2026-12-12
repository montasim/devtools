import {
    CSV_TASK_IDS,
    CSV_TASKS,
    STATS_TASK_IDS,
    STATS_TASKS,
    type CsvDataTask,
} from '@/features/data-tools/specs';
import type { TaskId, ToolId } from '@/features/json/tasks/registry';
import type { Guide } from '../guides';

const setting = (name: string, about: string) => ({ name, about });
const split = [
    setting('Column', 'Select the source column.'),
    setting('Split on', 'Set the literal separator to split on.'),
    setting('Column prefix', 'Name the new columns. The source name is used when this is blank.'),
    setting('Keep source column', 'Retain the original column alongside the split values.'),
];
const clean = [
    setting('Trim cells', 'Remove leading and trailing whitespace.'),
    setting('Drop empty rows', 'Remove rows with no nonempty cells.'),
    setting('Column', 'Choose the column to rename or normalize.'),
    setting('Rename to', 'Give the selected column a new name.'),
    setting(
        'Normalize',
        'Change case, or standardize recognized numbers, booleans and ISO dates. Unrecognized cells are kept.',
    ),
    setting('Remove duplicates', 'Keep the first occurrence of each row.'),
    setting('Split column', 'Show the split settings for the chosen column.'),
    ...split.slice(1),
];
const sort = [
    setting('Sort by', 'Choose a column or retain the original order. Empty values sort last.'),
    setting('Descending', 'Reverse the order for nonempty values.'),
    setting('Filter column', 'Choose a column to search, or search all columns.'),
    setting('Filter', 'Choose a text condition, numeric comparison, or empty-cell check.'),
    setting('Find', 'Enter the text or number to match.'),
    setting('Match case', 'Keep upper- and lowercase distinct when filtering text.'),
];
const chart = [
    setting('Chart type', 'Choose bar, line, histogram, scatter or pie.'),
    setting(
        'X / category',
        'Choose category labels or the numeric scatter X value. Histogram uses Column instead.',
    ),
    setting(
        'Y / value',
        'Choose a numeric series or count rows by group. Bar and pie combine values with the same category.',
    ),
    setting('Bins', 'Set the number of intervals in a histogram.'),
];
const missing = setting(
    'Missing markers',
    'Enter comma-separated values such as N/A or null to count as empty.',
);
const insert = [
    setting('Table name', 'Sets the name used in CREATE TABLE and INSERT.'),
    setting('Dialect', 'Quote names and values for PostgreSQL, SQLite, MySQL or SQL Server.'),
    setting('Create table', 'Include the column definitions before the INSERT statements.'),
    setting('Rows per statement', 'Control how many records go in each INSERT.'),
];

function csvGuide(task: CsvDataTask): Guide {
    const custom: Partial<Record<CsvDataTask, Guide['settings']>> = {
        'csv-studio': [
            setting('Search rows', 'Show only the rows with this text in any column.'),
            setting('View', 'Switch between the working table, a column profile or a chart.'),
            setting(
                'Column',
                'Select a column header in the table to see its type, mean, range, missing values and spread.',
            ),
            setting(
                'Cleaning steps',
                'Lists what is applied to the table. Remove a step with ×, or use Undo to take back the last change.',
            ),
            ...clean,
            ...sort,
            missing,
            ...chart,
        ],
        'csv-analyze': [missing],
        'csv-missing': [missing],
        'csv-clean': clean,
        'csv-charts': chart,
        'csv-duplicates': [
            setting(
                'Remove duplicates',
                'Keep only the first copy. The duplicate report gives row numbers and their first occurrence.',
            ),
        ],
        'csv-split': split,
        'csv-merge': [
            setting(
                'Add column',
                'Add columns in the order their values should be joined. Click a selected column to remove it.',
            ),
            setting('Column name', 'Name the new column.'),
            setting('Separator', 'Set the text between values.'),
            setting('Keep source columns', 'Keep the original columns alongside the new one.'),
        ],
        'csv-sort-filter': sort,
        'csv-to-sql': [
            ...insert,
            setting(
                'Infer numbers and booleans',
                'Turn recognized values into SQL numbers and booleans.',
            ),
            setting('Empty cells as NULL', 'Write NULL for empty cells.'),
        ],
    };
    const options =
        task !== 'csv-from-tsv'
            ? [setting('Read delimiter', 'Detect the separator or choose one explicitly.')]
            : [];
    if (
        ![
            'csv-from-tsv',
            'csv-to-tsv',
            'csv-to-sql',
            'csv-analyze',
            'csv-charts',
            'csv-missing',
        ].includes(task)
    )
        options.push(setting('Export delimiter', 'Choose the separator to use in the result.'));
    return {
        intro: CSV_TASKS[task].description + '.',
        steps: [
            {
                title: 'Open your table',
                body:
                    task === 'csv-studio'
                        ? 'Drop a CSV or TSV, choose a file, or paste with Ctrl+V. Put the column names on the first row. Clear starts again.'
                        : 'Paste a table or use the import button. Put the column names on the first row.',
            },
            {
                ...(custom[task]?.length ? { target: 'data-csv-controls' } : {}),
                title: 'Set the options',
                body:
                    task === 'csv-studio'
                        ? 'Select a column header to inspect it. Add a step or open Sort and filter in the panel on the right; each change appears in Cleaning steps, where Undo takes it back.'
                        : 'Set Read delimiter in the input header if detection needs help. Once you enter a table, use the controls in Result to adjust the output.',
            },
            {
                ...(custom[task]?.length ? { target: 'data-csv-result' } : {}),
                title: 'Export the result',
                body: 'Copy the result or use Download. Charts also offer SVG and PNG.',
            },
        ],
        settings: [...options, ...(custom[task] ?? [])],
        tips:
            task === 'csv-analyze'
                ? ['Outliers fall beyond 1.5 times the interquartile range.']
                : task === 'csv-duplicates'
                  ? [
                        'The header is excluded from the comparison. Row numbers start at one below the header.',
                    ]
                  : [],
    };
}

export const tasks: Partial<Record<TaskId, Guide>> = Object.fromEntries([
    ...CSV_TASK_IDS.map((task) => [task, csvGuide(task)]),
    ...STATS_TASK_IDS.map((task) => [
        task,
        {
            intro: STATS_TASKS[task].description + '.',
            steps: [
                {
                    title: 'Enter numbers',
                    body: 'Separate values with spaces, commas, semicolons, or line breaks.',
                },
                {
                    title: 'Read the result',
                    body: 'The measures update as you type. Copy or download the statistics as JSON.',
                },
            ],
            settings:
                task === 'stats-percentile'
                    ? [
                          setting(
                              'Percentile',
                              'Enter a value from 0 to 100. The tool linearly interpolates between neighboring sorted values.',
                          ),
                      ]
                    : [],
            tips:
                task === 'stats-deviation'
                    ? [
                          'Population variance divides by n. Sample variance divides by n − 1 and requires at least two values.',
                      ]
                    : ['Quartiles use linear interpolation.'],
        } satisfies Guide,
    ]),
    [
        'json-sort-keys',
        {
            intro: 'Alphabetize keys recursively inside JSON objects.',
            steps: [
                {
                    title: 'Enter JSON',
                    body: 'Paste or import a document. The result uses the same array order and values.',
                },
            ],
            settings: [setting('Indent', 'Choose the spacing in the result.')],
            tips: [],
        } satisfies Guide,
    ],
    [
        'json-flatten',
        {
            intro: 'Flatten nested JSON objects into dot-path keys.',
            steps: [
                {
                    title: 'Enter an object',
                    body: 'Paste a JSON object. Copy or download its flattened keys.',
                },
            ],
            settings: [setting('Indent', 'Choose the spacing in the result.')],
            tips: [
                'Arrays and empty objects are kept as values. Literal dots and backslashes in key names are escaped.',
            ],
        } satisfies Guide,
    ],
    [
        'json-unflatten',
        {
            intro: 'Expand dot-path keys into nested JSON objects.',
            steps: [
                {
                    title: 'Enter an object',
                    body: 'Paste a JSON object whose keys contain paths. A backslash escapes a literal dot or backslash.',
                },
            ],
            settings: [setting('Indent', 'Choose the spacing in the result.')],
            tips: ['Conflicting paths such as name and name.first produce an error.'],
        } satisfies Guide,
    ],
    [
        'json-to-sql',
        {
            intro: 'Create SQL INSERT statements from a JSON array of objects.',
            steps: [
                {
                    title: 'Enter JSON',
                    body: 'Paste or import an array of records. An absent field becomes NULL.',
                },
                {
                    title: 'Choose the SQL settings',
                    body: 'Set the table name and target dialect. Download the resulting SQL.',
                },
            ],
            settings: insert,
            tips: ['Nested objects and arrays become JSON text values.'],
        } satisfies Guide,
    ],
    [
        'csv-format',
        {
            intro: 'Normalize CSV quoting and convert its delimiter.',
            steps: [
                { title: 'Open CSV', body: 'Paste or import a file with a header row.' },
                {
                    title: 'Format it',
                    body: 'Choose how to read and write the delimiter, whether to trim cells, and the output line endings.',
                },
            ],
            settings: [
                setting('Delimiter', 'Set the input separator or let the tool detect it.'),
                setting('Separate with', 'Choose the output delimiter.'),
                setting('Trim cells', 'Remove surrounding whitespace from values.'),
                setting('Line endings', 'Use LF or CRLF between rows.'),
            ],
            tips: [],
        } satisfies Guide,
    ],
    [
        'sample-mock-csv',
        {
            intro: 'Generate mock CSV using a custom column schema.',
            steps: [
                {
                    title: 'Describe your columns',
                    body: 'Enter one name:type definition per line. Open Supported column types for the available types.',
                },
                {
                    target: 'data-simple-controls',
                    title: 'Set generation options',
                    body: 'Choose a row count, seed and delimiter.',
                },
                {
                    target: 'data-simple-result',
                    title: 'Download your dataset',
                    body: 'Review the rows, then copy or download the full result.',
                },
            ],
            settings: [
                setting('Rows', 'Generate 1 to 1,000 rows.'),
                setting('Seed', 'Repeat the same dataset by using the same seed.'),
                setting('Delimiter', 'Choose the output separator.'),
            ],
            tips: [
                'Use score:integer:1:100 for a numeric range, tier:choice:basic|pro for choices, or currency:constant:USD for a fixed value.',
            ],
        } satisfies Guide,
    ],
]);
export const tools: Partial<Record<ToolId, Guide>> = { statistics: tasks['stats-summary'] };
