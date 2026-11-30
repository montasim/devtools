// Library data shared by the Library page and global search.
// Real saves/shares from the JSON workspace live in localStorage; demo items keep the page from looking empty.
(function () {
    'use strict';
    const H = 3600e3,
        D = 24 * H;

    const TASK = {
        format: ['Format', 'hgi-text-indent'],
        minify: ['Minify', 'hgi-minimize-01'],
        validate: ['Validate', 'hgi-checkmark-circle-02'],
        compare: ['Compare', 'hgi-git-compare'],
        schema: ['Schema', 'hgi-shield-01'],
        tree: ['Tree view', 'hgi-hierarchy-square-01'],
        inspect: ['Inspect', 'hgi-search-list-01'],
        typescript: ['TypeScript', 'hgi-typescript-01'],
        yaml: ['YAML', 'hgi-file-script'],
        csv: ['CSV', 'hgi-table-02'],
        xml: ['XML', 'hgi-code-square'],
        toon: ['TOON', 'hgi-layers-01'],
        escape: ['Escaped string', 'hgi-quotes'],
        'from-toon': ['From TOON', 'hgi-exchange-01'],
        unescape: ['Unescape string', 'hgi-left-to-right-block-quote'],
    };
    const TOOL_ICON = {
        JSON: 'hgi-source-code',
        YAML: 'hgi-file-script',
        Hash: 'hgi-fingerprint-scan',
        Base64: 'hgi-exchange-01',
        'Regex tester': 'hgi-search-replace',
    };

    function demo(now) {
        return {
            saved: [
                {
                    id: 1,
                    tool: 'JSON',
                    title: 'Checkout API response',
                    task: 'format',
                    created: now - 2 * H,
                    content: '{"orderId":"ORD-10482","total":129.5,"items":3}',
                },
                {
                    id: 4,
                    tool: 'YAML',
                    title: 'docker-compose (staging)',
                    created: now - 1 * D,
                    content:
                        'services:\n  web:\n    image: devtools:latest\n    ports: ["3000:3000"]',
                },
                {
                    id: 2,
                    tool: 'JSON',
                    title: 'User profile schema',
                    task: 'schema',
                    created: now - 3 * D,
                    content: '{"name":"Ada","email":"ada@example.com","age":36}',
                },
                {
                    id: 5,
                    tool: 'Hash',
                    title: 'SHA-256 of release-2.4.zip',
                    created: now - 6 * D,
                    content: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
                },
                {
                    id: 3,
                    tool: 'JSON',
                    title: 'Feature flags (prod)',
                    task: 'yaml',
                    created: now - 9 * D,
                    content: '{"darkMode":true,"beta":false,"limits":{"users":100}}',
                },
            ],
            shared: [
                // Demo links open at /<code>. k3x9qa's demo password is "demo" (only its SHA-256 is stored).
                {
                    code: 'k3x9qa',
                    tool: 'JSON',
                    task: 'format',
                    title: 'Order payload for QA',
                    created: now - 5 * H,
                    expires: now + 19 * H,
                    views: 4,
                    protected: true,
                    pwHash: '2a97516c354b68848cdbd8f54a226a0a55b21ed138e207ad6c5cbb9c00aa5aea',
                    content:
                        '{"orderId":"ORD-10482","status":"shipped","total":129.5,"items":[{"sku":"KB-01","qty":1},{"sku":"MS-07","qty":2}]}',
                    opts: { indent: 2 },
                },
                {
                    code: 'r2v8wd',
                    tool: 'Regex tester',
                    title: 'Email validation pattern',
                    created: now - 1 * D,
                    expires: now + 6 * D,
                    views: 2,
                    protected: false,
                },
                {
                    code: 'p81mzt',
                    tool: 'JSON',
                    task: 'typescript',
                    created: now - 2 * D,
                    expires: now + 5 * D,
                    views: 12,
                    protected: false,
                    content:
                        '{"id":7,"name":"Ada","email":"ada@example.com","roles":["admin","editor"],"profile":{"city":"London","verified":true}}',
                    opts: { root: 'User' },
                },
                {
                    code: 'a0c7re',
                    tool: 'JSON',
                    task: 'minify',
                    created: now - 10 * D,
                    expires: now - 3 * D,
                    views: 31,
                    protected: false,
                    content: '{"a":1}',
                },
            ],
            recent: [
                {
                    id: 11,
                    tool: 'JSON',
                    task: 'validate',
                    created: now - 12 * 60e3,
                    content: '{"status":"ok","count":42}',
                },
                {
                    id: 14,
                    tool: 'Base64',
                    created: now - 35 * 60e3,
                    content: 'aGVsbG8gZnJvbSBEZXZUb29scw==',
                },
                {
                    id: 12,
                    tool: 'JSON',
                    task: 'csv',
                    created: now - 50 * 60e3,
                    content: '[{"sku":"KB-01","qty":1},{"sku":"MS-07","qty":2}]',
                },
                {
                    id: 13,
                    tool: 'JSON',
                    task: 'toon',
                    created: now - 26 * H,
                    content: '{"users":[{"id":1,"name":"Ada"},{"id":2,"name":"Alan"}]}',
                },
            ],
        };
    }

    // Returns { data, DEMO } — data merges the user's real items (first) with the demo items.
    function load(store, now = Date.now()) {
        const DEMO = demo(now);
        const asJson = (x) => ({ tool: 'JSON', ...x });
        return {
            DEMO,
            data: {
                saved: [...store.get('proto-library', []).map(asJson), ...DEMO.saved],
                // expires: a timestamp, null for "never", or missing on older saves (treated as 1 day)
                shared: [
                    ...store
                        .get('proto-shared', [])
                        .map((s) =>
                            asJson({
                                views: 0,
                                protected: false,
                                ...s,
                                expires:
                                    s.expires === null ? Infinity : (s.expires ?? s.created + D),
                            }),
                        ),
                    ...DEMO.shared,
                ],
                recent: DEMO.recent,
            },
        };
    }

    // "JSON · Format" for JSON items, the tool name for everything else
    const label = (x) => (x.tool === 'JSON' && TASK[x.task] ? `JSON · ${TASK[x.task][0]}` : x.tool);
    const icon = (x) =>
        x.tool === 'JSON' && TASK[x.task]
            ? TASK[x.task][1]
            : TOOL_ICON[x.tool] || 'hgi-source-code';

    window.LibraryData = { TASK, TOOL_ICON, load, label, icon, H, D };
})();
