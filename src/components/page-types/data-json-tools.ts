export type DataJsonTool = {
    lines: string[];
    folded: string[];
    valid: string;
    detail: string;
    size: string;
    tone: 'success' | 'danger';
    section: string;
    facts: [string, string][];
    downloads: string[];
    file: string;
};

const FORMATTED = [
    '{',
    '  "status": "ok",',
    '  "data": {',
    '    "count": 3,',
    '    "orders": [',
    '      { "id": "A1", "customer": "Rahim", "total": 120 },',
    '      { "id": "A2", "customer": "Lena", "total": 85.5 },',
    '      { "id": "A3", "customer": "Kofi", "total": 240 }',
    '    ]',
    '  }',
    '}',
];

export const DATA_JSON_TOOLS: Record<string, DataJsonTool> = {
    'json-studio': {
        lines: FORMATTED,
        folded: ['{', '  "status": "ok",', '  "data": { … }', '}'],
        valid: 'Valid JSON',
        detail: 'Formatted with 2 spaces',
        size: '48 KB → 61 KB',
        tone: 'success',
        section: 'Document',
        facts: [
            ['Keys', '9'],
            ['Depth', '4 levels'],
            ['Lines', '11'],
        ],
        downloads: ['JSON, formatted', 'JSON, minified'],
        file: 'response.json',
    },
    'json-validator': {
        lines: [
            '{',
            '  "status": "ok",',
            '  "data": {',
            '    "count": 3,',
            '    "orders": [],',
            '  }',
            '}',
        ],
        folded: ['{', '  "status": "ok",', '  "data": { … }', '}'],
        valid: '1 problem',
        detail: 'Line 5, column 17: trailing comma before “}”',
        size: '48 KB',
        tone: 'danger',
        section: 'Problems · 1',
        facts: [
            ['Where', 'Line 5, col 17'],
            ['Problem', 'Trailing comma'],
        ],
        downloads: ['Report as text', 'JSON, fixed'],
        file: 'response.json',
    },
    'toml-formatter': {
        lines: [
            '[package]',
            'name = "devtools"',
            'version = "1.4.0"',
            '',
            '[dependencies]',
            'serde = { version = "1.0", features = ["derive"] }',
            'tokio = "1.38"',
            '',
            '[[bin]]',
            'name = "cli"',
            'path = "src/main.rs"',
        ],
        folded: ['[package] …', '[dependencies] …', '[[bin]] …'],
        valid: 'Valid TOML',
        detail: '3 tables · 6 keys',
        size: '214 B',
        tone: 'success',
        section: 'Selected: dependencies.serde',
        facts: [
            ['Type', 'Inline table'],
            ['Keys', 'version, features'],
        ],
        downloads: ['TOML', 'JSON'],
        file: 'Cargo.toml',
    },
};
