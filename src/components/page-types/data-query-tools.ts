export type DataQueryTool = {
    downloads: string[];
    error: { title: string; detail: string };
};

export const QUERY_INPUT = [
    '{',
    '  "store": "north",',
    '  "orders": [',
    '    { "id": "A1", "customer": "Rahim", "total": 120 },',
    '    { "id": "A2", "customer": "Lena", "total": 85.5 },',
    '    { "id": "A3", "customer": "Kofi", "total": 240 }',
    '  ]',
    '}',
];

export const DATA_QUERY_TOOLS: Record<string, DataQueryTool> = {
    'jsonpath-tester': {
        downloads: ['Result as JSON', 'Paths as text'],
        error: {
            title: 'Path can’t run',
            detail: 'Position 9: “[” has no closing “]”. Paths look like $.orders[0].total.',
        },
    },
    'jq-playground': {
        downloads: ['Output as JSON', 'Output as text'],
        error: {
            title: 'Filter can’t compile',
            detail: 'syntax error, unexpected “|” at the end. A filter can’t end with a pipe.',
        },
    },
};
