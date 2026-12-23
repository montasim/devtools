export type McpGroup = [string, [string, string, string, string][]];
export const MCP_GROUPS: McpGroup[] = [
    [
        'Design tools',
        [
            [
                'design_contrast',
                'Contrast checker',
                'Measure two colors against WCAG text and UI contrast thresholds.',
                '/api/v1/tools/design/contrast',
            ],
            [
                'design_type_scale',
                'Type scale',
                'Build a modular font-size scale and copy CSS variables.',
                '/api/v1/tools/design/type-scale',
            ],
            [
                'design_font_pairing',
                'Font pairing',
                'Preview heading and body font combinations and copy their CSS.',
                '/api/v1/tools/design/font-pairing',
            ],
            [
                'design_color_blindness',
                'Color blindness simulator',
                'Simulate color vision deficiencies on a palette or image.',
                '/api/v1/tools/design/color-blindness',
            ],
            [
                'design_gradient',
                'Gradient generator',
                'Make linear, radial and conic CSS gradients.',
                '/api/v1/tools/design/gradient',
            ],
            [
                'design_shadow',
                'Shadow generator',
                'Build layered box shadows with a live preview.',
                '/api/v1/tools/design/shadow',
            ],
            [
                'design_border_radius',
                'Border radius',
                'Set the radius of each corner independently.',
                '/api/v1/tools/design/border-radius',
            ],
            [
                'design_text_shadow',
                'Text shadow generator',
                'Build layered, 3D and hard text shadows.',
                '/api/v1/tools/design/text-shadow',
            ],
            [
                'design_glassmorphism',
                'Glassmorphism generator',
                'Build a frosted glass surface with opacity and backdrop blur.',
                '/api/v1/tools/design/glassmorphism',
            ],
            [
                'design_neumorphism',
                'Neumorphism generator',
                'Shape soft surfaces with flat, concave, convex and pressed styles.',
                '/api/v1/tools/design/neumorphism',
            ],
            [
                'design_neo_brutalism',
                'Neo-brutalism generator',
                'Build thick borders, hard shadows and a pressed state.',
                '/api/v1/tools/design/neo-brutalism',
            ],
            [
                'design_button',
                'CSS button generator',
                'Build solid, outline, soft and neo-brutal buttons with hover states.',
                '/api/v1/tools/design/button',
            ],
            [
                'design_blob',
                'CSS blob generator',
                'Create an organic CSS shape with eight radius controls.',
                '/api/v1/tools/design/blob',
            ],
            [
                'design_css_noise',
                'CSS noise generator',
                'Generate grain as a tiny SVG data URL in CSS.',
                '/api/v1/tools/design/css-noise',
            ],
            [
                'design_clamp',
                'CSS clamp() generator',
                'Generate fluid sizing between two viewport widths.',
                '/api/v1/tools/design/clamp',
            ],
            [
                'design_responsive_font',
                'Responsive font calculator',
                'Calculate a fluid font size and preview it at any viewport width.',
                '/api/v1/tools/design/responsive-font',
            ],
            [
                'design_background',
                'Background generator',
                'Create wallpapers with gradients, mesh, patterns and grain.',
                '/api/v1/tools/design/background',
            ],
            [
                'design_mesh_gradient',
                'Mesh gradient generator',
                'Blend four positioned color spots into a smooth background.',
                '/api/v1/tools/design/mesh-gradient',
            ],
            [
                'design_pattern',
                'Pattern generator',
                'Make repeatable geometric patterns and export them as images.',
                '/api/v1/tools/design/pattern',
            ],
            [
                'design_noise_texture',
                'Noise texture generator',
                'Create a seeded grain texture with PNG export.',
                '/api/v1/tools/design/noise-texture',
            ],
            [
                'design_css_pattern',
                'CSS pattern generator',
                'Make repeating backgrounds using CSS gradients.',
                '/api/v1/tools/design/css-pattern',
            ],
            [
                'design_spacing',
                'Spacing calculator',
                'Convert px to rem and generate a CSS spacing scale.',
                '/api/v1/tools/design/spacing',
            ],
            [
                'design_grid',
                '8px grid calculator',
                'Snap a size to the nearest grid increment and see adjacent values.',
                '/api/v1/tools/design/grid',
            ],
            [
                'design_golden_ratio',
                'Golden ratio calculator',
                'Divide a size by the golden ratio and show a matching scale.',
                '/api/v1/tools/design/golden-ratio',
            ],
            [
                'design_aspect_ratio',
                'Aspect ratio calculator',
                'Scale an image or video from a known ratio or size.',
                '/api/v1/tools/design/aspect-ratio',
            ],
            [
                'design_dpi',
                'DPI & print size',
                'Convert pixels, print dimensions and print resolution.',
                '/api/v1/tools/design/dpi',
            ],
            [
                'design_svg_inspector',
                'SVG inspector',
                'Read dimensions, viewBox, element counts and potentially unsafe markup.',
                '/api/v1/tools/design/svg-inspector',
            ],
            [
                'design_letter_favicon',
                'Letter or emoji favicon',
                'Make a complete favicon set from initials, a letter or an emoji.',
                '/api/v1/tools/design/letter-favicon',
            ],
            [
                'design_placeholder',
                'Placeholder image generator',
                'Generate custom-size placeholder images as PNG, JPEG, WebP or SVG.',
                '/api/v1/tools/design/placeholder',
            ],
            [
                'design_code_image',
                'Code to image',
                'Export highlighted code as a PNG or SVG screenshot.',
                '/api/v1/tools/design/code-image',
            ],
        ],
    ],
    [
        'Media tools',
        [
            [
                'media_tone',
                'Tone Generator',
                'Generate audio from the supplied settings. Use ?raw=1 for the WAV file.',
                '/api/v1/tools/media/tone',
            ],
            [
                'media_noise',
                'White / Pink / Brown Noise',
                'Generate audio from the supplied settings. Use ?raw=1 for the WAV file.',
                '/api/v1/tools/media/noise',
            ],
            [
                'media_sweep',
                'Frequency Sweep',
                'Generate audio from the supplied settings. Use ?raw=1 for the WAV file.',
                '/api/v1/tools/media/sweep',
            ],
            [
                'media_binaural',
                'Binaural Beats',
                'Generate audio from the supplied settings. Use ?raw=1 for the WAV file.',
                '/api/v1/tools/media/binaural',
            ],
            [
                'media_dtmf',
                'DTMF Tone Generator',
                'Generate audio from the supplied settings. Use ?raw=1 for the WAV file.',
                '/api/v1/tools/media/dtmf',
            ],
            [
                'media_metronome',
                'Metronome',
                'Generate audio from the supplied settings. Use ?raw=1 for the WAV file.',
                '/api/v1/tools/media/metronome',
            ],
        ],
    ],
    [
        'Text encodings',
        [
            [
                'text_bytes_hex_encode',
                'Hex Encoder',
                'Convert text to hexadecimal UTF-8 bytes.',
                '/api/v1/tools/text-bytes/hex-encode',
            ],
            [
                'text_bytes_hex_decode',
                'Hex Decoder',
                'Decode hexadecimal UTF-8 bytes into text.',
                '/api/v1/tools/text-bytes/hex-decode',
            ],
            [
                'text_bytes_binary',
                'Text ⇄ Binary',
                'Convert text and eight-bit binary UTF-8 bytes.',
                '/api/v1/tools/text-bytes/binary',
            ],
            [
                'text_bytes_ascii',
                'Text ⇄ ASCII Codes',
                'Convert text and decimal UTF-8 byte values.',
                '/api/v1/tools/text-bytes/ascii',
            ],
            [
                'text_bytes_octal',
                'Text ⇄ Octal',
                'Convert text and octal UTF-8 byte values.',
                '/api/v1/tools/text-bytes/octal',
            ],
            [
                'text_bytes_unicode_escape',
                'Unicode Escape Converter',
                'Convert between text and Unicode escape sequences.',
                '/api/v1/tools/text-bytes/unicode-escape',
            ],
            [
                'text_bytes_code_points',
                'Text ⇄ Unicode Code Points',
                'Convert between text and U+ code point notation.',
                '/api/v1/tools/text-bytes/code-points',
            ],
            [
                'text_bytes_base32',
                'Base32 Encode / Decode',
                'Encode and decode RFC 4648 Base32.',
                '/api/v1/tools/text-bytes/base32',
            ],
            [
                'text_bytes_rot13',
                'ROT13',
                'Rotate Latin letters by 13 positions.',
                '/api/v1/tools/text-bytes/rot13',
            ],
            [
                'text_bytes_morse',
                'Morse Code Translator',
                'Translate text and international Morse code.',
                '/api/v1/tools/text-bytes/morse',
            ],
        ],
    ],
    [
        'Social tools',
        [
            [
                'social_character_counter',
                'Social character counter',
                'Count text against limits for social posts, SEO and SMS.',
                '/api/v1/tools/social/character-counter',
            ],
            [
                'social_caption',
                'Caption formatter',
                'Preserve blank lines and tidy hashtags in a social caption.',
                '/api/v1/tools/social/caption',
            ],
            [
                'social_line_breaks',
                'Line break formatter',
                'Keep blank lines in Instagram and LinkedIn posts.',
                '/api/v1/tools/social/line-breaks',
            ],
            [
                'social_hashtags',
                'Hashtag formatter',
                'Turn words and phrases into unique hashtags.',
                '/api/v1/tools/social/hashtags',
            ],
            [
                'social_thread',
                'Thread splitter',
                'Split text into numbered posts for X, Threads, Bluesky and Mastodon.',
                '/api/v1/tools/social/thread',
            ],
            [
                'social_url_cleaner',
                'URL cleaner',
                'Remove common tracking parameters from links without visiting them.',
                '/api/v1/tools/social/url-cleaner',
            ],
            [
                'social_utm',
                'UTM link builder',
                'Build campaign links with UTM source, medium, campaign, term and content.',
                '/api/v1/tools/social/utm',
            ],
        ],
    ],
    [
        'Random values',
        [
            [
                'random_values_string',
                'Random string generator',
                'Generate random strings from a custom character set',
                '/api/v1/tools/random-values/string',
            ],
            [
                'random_values_hex',
                'Random hex generator',
                'Generate cryptographically random bytes as hexadecimal',
                '/api/v1/tools/random-values/hex',
            ],
            [
                'random_values_base64',
                'Random Base64 Generator',
                'Generate random bytes as Base64 or URL-safe Base64, with or without padding',
                '/api/v1/tools/random-values/base64',
            ],
            [
                'random_values_key',
                'Secret key generator',
                'Generate random keys as hex, Base64 or Base64URL',
                '/api/v1/tools/random-values/key',
            ],
            [
                'random_values_pin',
                'PIN generator',
                'Generate numeric PINs with leading zeroes preserved',
                '/api/v1/tools/random-values/pin',
            ],
        ],
    ],
    [
        'JSON',
        [
            [
                'json_format',
                'Format',
                'Pretty-print JSON with 2 or 4 spaces or tabs, and optionally sort keys.',
                '/api/v1/tools/json/format',
            ],
            [
                'json_minify',
                'Minify',
                'Remove all whitespace to make the JSON as small as possible.',
                '/api/v1/tools/json/minify',
            ],
            [
                'json_validate',
                'Validate',
                'Check that the text is valid JSON. Invalid JSON is still a 200: valid is false and error says where and how to fix it.',
                '/api/v1/tools/json/validate',
            ],
            [
                'json_compare',
                'Compare',
                'Every difference between two JSON documents (a and b): added, removed, changed and moved values, as a list, a JSON Patch (RFC 6902) and a unified diff.',
                '/api/v1/tools/json/compare',
            ],
            [
                'json_schema',
                'Schema',
                'mode "generate" creates a JSON Schema (draft-07) from the data; mode "check" checks the data against the schema you send.',
                '/api/v1/tools/json/schema',
            ],
            [
                'json_tree',
                'Tree view',
                'The parsed document, for walking it in your own code; the same data the page draws as a tree.',
                '/api/v1/tools/json/tree',
            ],
            [
                'json_inspect',
                'Inspect',
                'Types, size, depth and every path in the document (the first 400 paths) with a preview of each value.',
                '/api/v1/tools/json/inspect',
            ],
            [
                'json_query',
                'Query',
                "Every value a JSONPath query matches, with its path: $, .key, ['key'], [0], [-1], [*], .., [start:end:step], unions [a,b], and filters [?(@.price < 10 && @.tags)].",
                '/api/v1/tools/json/query',
            ],
            [
                'json_typescript',
                'TypeScript',
                'TypeScript interfaces that describe the data.',
                '/api/v1/tools/json/typescript',
            ],
            [
                'json_code',
                'Code types',
                'Generate types from JSON in TypeScript, Go, Python, Rust, Swift, Kotlin, JSON Schema, Zod or C#. Missing keys become optional and nulls nullable.',
                '/api/v1/tools/json/code',
            ],
            ['json_yaml', 'YAML', 'The same data as YAML.', '/api/v1/tools/json/yaml'],
            [
                'json_csv',
                'CSV',
                'A list of objects as CSV: each item is a row, nested fields become columns like customer.name.',
                '/api/v1/tools/json/csv',
            ],
            ['json_xml', 'XML', 'The same data as XML.', '/api/v1/tools/json/xml'],
            [
                'json_toon',
                'TOON',
                'TOON, a compact format for AI prompts, and how much shorter it is.',
                '/api/v1/tools/json/toon',
            ],
            [
                'json_escape',
                'Escaped string',
                'Any text as a JSON string literal, ready to paste inside JSON.',
                '/api/v1/tools/json/escape',
            ],
            ['json_from_toon', 'From TOON', 'TOON back into JSON.', '/api/v1/tools/json/from-toon'],
            [
                'json_unescape',
                'Unescape string',
                'A JSON string literal (with \\n, \\" …) back into plain text.',
                '/api/v1/tools/json/unescape',
            ],
            [
                'json_sort_keys',
                'Sort keys',
                'Alphabetize object keys at every level of a JSON document',
                '/api/v1/tools/json/sort-keys',
            ],
            [
                'json_flatten',
                'Flatten',
                'Turn nested JSON objects into dot-path keys',
                '/api/v1/tools/json/flatten',
            ],
            [
                'json_unflatten',
                'Unflatten',
                'Expand dot-path JSON keys into nested objects',
                '/api/v1/tools/json/unflatten',
            ],
            [
                'json_to_sql',
                'To SQL INSERT',
                'Generate SQL statements from a JSON array of objects',
                '/api/v1/tools/json/to-sql',
            ],
        ],
    ],
    [
        'Statistics',
        [
            [
                'statistics_summary',
                'Statistics Calculator',
                'Calculate mean, median, mode, spread, quartiles and outliers',
                '/api/v1/tools/statistics/summary',
            ],
            [
                'statistics_deviation',
                'Standard Deviation Calculator',
                'Calculate sample and population variance and standard deviation',
                '/api/v1/tools/statistics/deviation',
            ],
            [
                'statistics_percentile',
                'Percentile Calculator',
                'Calculate percentiles, quartiles and the interquartile range',
                '/api/v1/tools/statistics/percentile',
            ],
        ],
    ],
    [
        'Checksum',
        [
            [
                'checksum_crc',
                'CRC checksum',
                'Compute a CRC checksum over UTF-8 or hexadecimal bytes.',
                '/api/v1/tools/checksum/crc',
            ],
            [
                'checksum_luhn',
                'Luhn check digit',
                'Generate a Luhn check digit or validate a complete digit string.',
                '/api/v1/tools/checksum/luhn',
            ],
        ],
    ],
    [
        'SVG optimizer',
        [
            [
                'svg_optimizer_css',
                'SVG to CSS',
                'Clean an SVG and write both data URIs, CSS background and mask snippets, and an HTML image tag.',
                '/api/v1/tools/svg-optimizer/css',
            ],
        ],
    ],
    [
        'jq',
        [
            [
                'jq_run',
                'Run',
                'Run a jq filter over JSON (jq 1.8). A filter that runs longer than 2 s is stopped.',
                '/api/v1/tools/jq/run',
            ],
        ],
    ],
    [
        'XML',
        [
            [
                'xml_format',
                'Format',
                'Indent XML with 2 or 4 spaces or tabs, one element per line.',
                '/api/v1/tools/xml/format',
            ],
            [
                'xml_minify',
                'Minify',
                'Remove the spaces between tags; text and comments are kept.',
                '/api/v1/tools/xml/minify',
            ],
            [
                'xml_validate',
                'Validate',
                'Check that the XML is well-formed with one root element. Broken XML is still a 200: valid is false and error says where.',
                '/api/v1/tools/xml/validate',
            ],
            [
                'xml_tree',
                'Tree view',
                'The parsed document as JSON, for walking it in your own code: attributes under "@attributes", text under "#text".',
                '/api/v1/tools/xml/tree',
            ],
            [
                'xml_to_json',
                'To JSON',
                'The same data as JSON: attributes under "@attributes", text under "#text", repeated elements as a list.',
                '/api/v1/tools/xml/to-json',
            ],
            [
                'xml_compare',
                'Compare',
                'Every difference between two XML documents (a and b), as a list, a JSON Patch and a unified diff.',
                '/api/v1/tools/xml/compare',
            ],
            [
                'xml_inspect',
                'XPath inspection',
                'Query XML with XPath, with optional prefix=URI namespace mappings.',
                '/api/v1/tools/xml/inspect',
            ],
        ],
    ],
    [
        'ASN.1 inspector',
        [
            [
                'asn1_inspect',
                'Inspect ASN.1',
                'Inspect definite-length ASN.1 DER/BER structures as an offset and value tree.',
                '/api/v1/tools/asn1/inspect',
            ],
        ],
    ],
    [
        'YAML',
        [
            [
                'yaml_format',
                'Format',
                'Re-indent YAML with 2 or 4 spaces; comments are kept.',
                '/api/v1/tools/yaml/format',
            ],
            [
                'yaml_validate',
                'Validate',
                'Check that the text is valid YAML. Broken YAML is still a 200: valid is false and error says where.',
                '/api/v1/tools/yaml/validate',
            ],
            [
                'yaml_tree',
                'Tree view',
                'The parsed document as JSON, for walking it in your own code.',
                '/api/v1/tools/yaml/tree',
            ],
            ['yaml_to_json', 'To JSON', 'The same data as JSON.', '/api/v1/tools/yaml/to-json'],
            ['yaml_from_json', 'From JSON', 'JSON as YAML.', '/api/v1/tools/yaml/from-json'],
            [
                'yaml_compare',
                'Compare',
                'Every difference between two YAML documents (a and b), as a list, a JSON Patch and a unified diff.',
                '/api/v1/tools/yaml/compare',
            ],
        ],
    ],
    [
        'TOML',
        [
            [
                'toml_format',
                'Format',
                'Lay TOML out the standard way. Comments are not kept.',
                '/api/v1/tools/toml/format',
            ],
            [
                'toml_validate',
                'Validate',
                'Check that the text is valid TOML 1.0. Broken TOML is still a 200: valid is false and error says where.',
                '/api/v1/tools/toml/validate',
            ],
            [
                'toml_tree',
                'Tree view',
                'The parsed document as JSON (dates as ISO text), for walking it in your own code.',
                '/api/v1/tools/toml/tree',
            ],
            [
                'toml_to_json',
                'To JSON',
                'The same data as JSON. Dates become ISO text.',
                '/api/v1/tools/toml/to-json',
            ],
            [
                'toml_from_json',
                'From JSON',
                'A JSON object as TOML. The top level must be an object; null values are left out (TOML has no null).',
                '/api/v1/tools/toml/from-json',
            ],
            [
                'toml_compare',
                'Compare',
                'Every difference between two TOML documents (a and b), as a list, a JSON Patch and a unified diff.',
                '/api/v1/tools/toml/compare',
            ],
        ],
    ],
    [
        '.env',
        [
            [
                'env_check',
                'Check',
                'Read the file and list duplicate names (the last one wins), empty values and ${VAR}s the file does not set. A file that can’t be read is still a 200: valid is false and error says where.',
                '/api/v1/tools/env/check',
            ],
            [
                'env_format',
                'Format',
                'One NAME=value a line, no spaces around =, single blank lines. Values, quotes and comments stay as written.',
                '/api/v1/tools/env/format',
            ],
            [
                'env_to_json',
                'To JSON',
                'The names and values as a JSON object (values are text; the last of a duplicate wins).',
                '/api/v1/tools/env/to-json',
            ],
            [
                'env_from_json',
                'From JSON',
                'A flat JSON object as a .env file. Values are quoted when they need it (single quotes keep a $ as it is); nested objects and lists are an error.',
                '/api/v1/tools/env/from-json',
            ],
            [
                'env_compare',
                'Compare',
                'Which names were added or removed and which values changed between two .env files (a and b), as a list, a JSON Patch and a unified diff.',
                '/api/v1/tools/env/compare',
            ],
        ],
    ],
    [
        'CSV',
        [
            [
                'csv_table',
                'Table view',
                'The rows as objects keyed by column, with the column names and the delimiter found.',
                '/api/v1/tools/json-to-csv/table',
            ],
            [
                'csv_format',
                'Format',
                'Tidy CSV: quotes only where needed, the same delimiter on every row, or a different one.',
                '/api/v1/tools/json-to-csv/format',
            ],
            [
                'csv_validate',
                'Validate',
                'Check malformed quotes, duplicate headers, missing cells and uneven rows. Unreadable CSV is still a 200 with valid false and the error location.',
                '/api/v1/tools/json-to-csv/validate',
            ],
            [
                'csv_to_json',
                'To JSON',
                'The rows as a JSON list of objects keyed by column.',
                '/api/v1/tools/json-to-csv/to-json',
            ],
            [
                'csv_from_json',
                'From JSON',
                'A list of objects as CSV: each item is a row, nested fields become columns like customer.name.',
                '/api/v1/tools/json-to-csv/from-json',
            ],
            [
                'csv_compare',
                'Compare',
                'Every difference between two CSV files (a and b), row by row and cell by cell, as a list, a JSON Patch and a unified diff.',
                '/api/v1/tools/json-to-csv/compare',
            ],
            [
                'csv_from_excel',
                'Excel → CSV or JSON',
                'Every sheet of an .xlsx, .xls or .ods file (sent as base64, up to 3 MB) as CSV or JSON. The first row names the columns; dates come out as ISO 8601, formulas as their last value.',
                '/api/v1/tools/json-to-csv/from-excel',
            ],
            [
                'csv_to_excel',
                'CSV → Excel',
                'CSV as an .xlsx workbook with one sheet, returned as base64 (or the file itself with ?raw=1). Plain numbers become numbers.',
                '/api/v1/tools/json-to-csv/to-excel',
            ],
            [
                'csv_studio',
                'CSV Studio',
                'Explore, clean, sort, profile, chart and export tabular data',
                '/api/v1/tools/json-to-csv/studio',
            ],
            [
                'csv_analyze',
                'CSV Analyzer',
                'Profile column types, statistics, distributions and outliers',
                '/api/v1/tools/json-to-csv/analyze',
            ],
            [
                'csv_clean',
                'CSV Cleaner',
                'Trim, deduplicate, rename, split and normalize columns',
                '/api/v1/tools/json-to-csv/clean',
            ],
            [
                'csv_charts',
                'CSV Charts',
                'Build bar, line, histogram, scatter and pie charts',
                '/api/v1/tools/json-to-csv/charts',
            ],
            [
                'csv_duplicates',
                'Duplicate Row Finder',
                'Find and remove exact duplicate CSV rows',
                '/api/v1/tools/json-to-csv/duplicates',
            ],
            [
                'csv_missing_values',
                'Missing Value Analyzer',
                'Count missing values per column',
                '/api/v1/tools/json-to-csv/missing-values',
            ],
            [
                'csv_split_column',
                'Column Splitter',
                'Split a CSV column into several columns by a delimiter',
                '/api/v1/tools/json-to-csv/split-column',
            ],
            [
                'csv_merge_columns',
                'Column Merger',
                'Join CSV columns with a separator',
                '/api/v1/tools/json-to-csv/merge-columns',
            ],
            [
                'csv_sort_filter',
                'Sort & Filter Data',
                'Sort CSV by column and filter rows',
                '/api/v1/tools/json-to-csv/sort-filter',
            ],
            [
                'csv_from_tsv',
                'TSV to CSV',
                'Turn tab-separated (TSV) text into comma-separated CSV',
                '/api/v1/tools/json-to-csv/from-tsv',
            ],
            [
                'csv_to_tsv',
                'CSV to TSV',
                'Turn comma-separated CSV into tab-separated (TSV) text',
                '/api/v1/tools/json-to-csv/to-tsv',
            ],
            [
                'csv_to_sql',
                'CSV to SQL INSERT',
                'Generate SQL INSERT and CREATE TABLE from CSV rows',
                '/api/v1/tools/json-to-csv/to-sql',
            ],
        ],
    ],
    [
        'SQL',
        [
            [
                'sql_diagram',
                'ER diagram',
                'Turn CREATE TABLE statements into a Mermaid ER diagram. Use ?raw=svg for the rendered diagram.',
                '/api/v1/tools/sql/diagram',
            ],
            [
                'sql_format',
                'Format',
                'Lay SQL out one clause per line, with keywords in the case you pick.',
                '/api/v1/tools/sql/format',
            ],
            [
                'sql_minify',
                'Minify',
                'SQL on one line, without comments or extra spaces.',
                '/api/v1/tools/sql/minify',
            ],
            [
                'sql_escape',
                'Escape',
                "Any text made safe to paste between '…' in SQL (each ' doubled).",
                '/api/v1/tools/sql/escape',
            ],
            [
                'sql_unescape',
                'Unescape',
                "A SQL string literal back into plain text ('' becomes ').",
                '/api/v1/tools/sql/unescape',
            ],
            [
                'sql_compare',
                'Compare',
                'Every line that differs between two SQL texts (a and b), as a list and a unified diff.',
                '/api/v1/tools/sql/compare',
            ],
            [
                'sql_insert',
                'SQL INSERT Generator',
                'Build batched INSERT statements from CSV or JSON for four SQL dialects.',
                '/api/v1/tools/sql/insert',
            ],
            [
                'sql_in_clause',
                'SQL IN Clause Generator',
                'Build a quoted IN clause from lines, CSV, or a JSON array.',
                '/api/v1/tools/sql/in-clause',
            ],
        ],
    ],
    [
        'Mermaid renderer',
        [
            [
                'mermaid_flowchart',
                'Read Mermaid flowchart',
                'Read editable flowchart nodes, shapes, links and direction. Rendering and PNG export run in the browser.',
                '/api/v1/tools/mermaid/flowchart',
            ],
        ],
    ],
    [
        'DB diagram',
        [
            [
                'db_diagram_convert',
                'Convert a database diagram',
                'Import DBML, Mermaid ER or SQL DDL. Export DBML, SQL, Mermaid ER, SVG or the graph model.',
                '/api/v1/tools/db-diagram/convert',
            ],
        ],
    ],
    [
        'Secret & PII redactor',
        [
            [
                'redactor_redact',
                'Redact',
                'Mask common credentials, email addresses, optional phone and card numbers, and supplied names.',
                '/api/v1/tools/redactor/redact',
            ],
        ],
    ],
    [
        'Email header analyzer',
        [
            [
                'email_headers_analyze',
                'Analyze email headers',
                'Read delivery hops, timestamps and recorded SPF, DKIM, DMARC and ARC results from email headers.',
                '/api/v1/tools/email-headers/analyze',
            ],
        ],
    ],
    [
        'Token counter',
        [
            [
                'token_counter_count',
                'Count tokens',
                'Count raw text with o200k_base, calculate context use, and estimate counts for other model families.',
                '/api/v1/tools/token-counter/count',
            ],
        ],
    ],
    [
        'Markdown',
        [
            [
                'markdown_preview',
                'Preview',
                'The page as HTML, as the preview draws it, with words, characters, lines, headings and reading time.',
                '/api/v1/tools/markdown/preview',
            ],
            [
                'markdown_to_html',
                'To HTML',
                'The Markdown as HTML, ready to paste into a page.',
                '/api/v1/tools/markdown/to-html',
            ],
            [
                'markdown_from_html',
                'HTML to Markdown',
                'Convert sanitized HTML into Markdown.',
                '/api/v1/tools/markdown/from-html',
            ],
            [
                'markdown_format',
                'Formatter',
                'Normalize Markdown headings, bullet styles and spacing.',
                '/api/v1/tools/markdown/format',
            ],
            [
                'markdown_toc',
                'Table of contents',
                'Generate a Markdown table of contents with GitHub-style anchors.',
                '/api/v1/tools/markdown/toc',
            ],
            [
                'markdown_links',
                'Link extractor',
                'List links, images and references as tab-separated text.',
                '/api/v1/tools/markdown/links',
            ],
            [
                'markdown_compare',
                'Compare',
                'Every line that differs between two Markdown texts (a and b), as a list and a unified diff.',
                '/api/v1/tools/markdown/compare',
            ],
        ],
    ],
    [
        'Sample data',
        [
            [
                'sample_generate',
                'Generate',
                'Synthetic people, companies, orders or products as JSON, CSV, SQL or TypeScript. The same seed always gives the same records.',
                '/api/v1/tools/sample/generate',
            ],
            [
                'sample_library',
                'Library',
                'The ready-made samples (JSON, XML, CSV, SQL, YAML and more). Without id: the list, optionally of one category. With id: that sample, its content included.',
                '/api/v1/tools/sample/library',
            ],
            [
                'sample_mock_csv',
                'Mock CSV',
                'Generate repeatable CSV using name:type column definitions',
                '/api/v1/tools/sample/mock-csv',
            ],
            [
                'sample_mock_json',
                'Mock JSON Generator',
                'Generate repeatable JSON records from a schema.',
                '/api/v1/tools/sample/mock-json',
            ],
        ],
    ],
    [
        'Base64',
        [
            [
                'base64_encode',
                'Encode',
                'Text (as UTF-8) to Base64, optionally URL-safe.',
                '/api/v1/tools/base64/encode',
            ],
            [
                'base64_decode',
                'Decode',
                'Base64 (standard or URL-safe, with or without padding) back into text. Base64 of a file is a 422: use to-file.',
                '/api/v1/tools/base64/decode',
            ],
            [
                'base64_to_file',
                'To file',
                'What a Base64 string or data: URL holds: its type (declared or found from the first bytes), size and a data: URL. ?raw=1 sends the file itself.',
                '/api/v1/tools/base64/to-file',
            ],
        ],
    ],
    [
        'URL',
        [
            [
                'url_encode_encode',
                'Encode',
                'Percent-encode text: one query value (also encodes / ? & =) or a whole address (keeps them).',
                '/api/v1/tools/url-encoder/encode',
            ],
            [
                'url_encode_decode',
                'Decode',
                'Percent-encoded text back into plain text. A broken %-code is a 422.',
                '/api/v1/tools/url-encoder/decode',
            ],
            [
                'url_encode_parse',
                'URL Parser',
                'Inspect a URL and its protocol, host, path, query and fragment.',
                '/api/v1/tools/url-encoder/parse',
            ],
            [
                'url_encode_clean_utm',
                'UTM Cleaner',
                'Remove UTM campaign parameters while keeping other parameters.',
                '/api/v1/tools/url-encoder/clean-utm',
            ],
            [
                'url_encode_query_build',
                'Query String Builder',
                'Encode repeated or blank parameters using one key=value per line.',
                '/api/v1/tools/url-encoder/query-build',
            ],
            [
                'url_encode_query_parse',
                'Query String Parser',
                'Decode a query string or URL into ordered key-value pairs.',
                '/api/v1/tools/url-encoder/query-parse',
            ],
        ],
    ],
    [
        'HTML entities',
        [
            [
                'html_entity_encode',
                'Encode',
                'Escape text for HTML: named (&copy;), decimal (&#169;) or hex (&#xA9;) entities.',
                '/api/v1/tools/html-entity/encode',
            ],
            [
                'html_entity_decode',
                'Decode',
                'Named, decimal and hex entities back into the characters they stand for.',
                '/api/v1/tools/html-entity/decode',
            ],
        ],
    ],
    [
        'Unicode',
        [
            [
                'unicode_lookup',
                'Lookup',
                'Find characters by name ("arrow"), by the character itself, or by code (U+2192), with their HTML, CSS, JavaScript and UTF-8 codes. Leave input out for the common ones.',
                '/api/v1/tools/unicode/lookup',
            ],
            [
                'unicode_inspect',
                'Inspect text',
                'Every character of the text, one by one: its name, category, block and codes.',
                '/api/v1/tools/unicode/inspect',
            ],
        ],
    ],
    [
        'Emoji',
        [
            [
                'emoji_browse',
                'Browse',
                'Find emoji by name or keyword ("party", "red heart"), optionally in one category and with a skin tone. Leave input out for all of them.',
                '/api/v1/tools/emoji/browse',
            ],
        ],
    ],
    [
        'Fancy text',
        [
            [
                'fancy_text_generate',
                'Generate',
                'The text in every fancy Unicode style (bold, script, circled, small caps…), or one group of them.',
                '/api/v1/tools/fancy-text/generate',
            ],
            [
                'fancy_text_decode',
                'Decode',
                'Fancy Unicode text back into plain letters, with the style it found and how sure it is.',
                '/api/v1/tools/fancy-text/decode',
            ],
            [
                'fancy_text_characters',
                'Characters',
                'Every style with its whole alphabet and its character map (a → 𝐚). Leave input out for all of them.',
                '/api/v1/tools/fancy-text/characters',
            ],
            [
                'fancy_text_bold',
                'Bold text',
                'The text in bold Unicode letters: serif, sans, italic, script or gothic.',
                '/api/v1/tools/fancy-text/bold',
            ],
            [
                'fancy_text_italic',
                'Italic text',
                'The text in italic Unicode letters, serif or sans, plain or bold.',
                '/api/v1/tools/fancy-text/italic',
            ],
            [
                'fancy_text_cursive',
                'Cursive text',
                'The text in cursive script Unicode letters, plain or bold.',
                '/api/v1/tools/fancy-text/cursive',
            ],
            [
                'fancy_text_strikethrough',
                'Strikethrough',
                'The text struck through with combining marks: a line, a short line or a slash.',
                '/api/v1/tools/fancy-text/strikethrough',
            ],
            [
                'fancy_text_upside_down',
                'Upside down',
                'The text turned upside down; several lines come out in reverse order.',
                '/api/v1/tools/fancy-text/upside-down',
            ],
            [
                'fancy_text_small_caps',
                'Small caps',
                'Lower-case letters written as small capitals.',
                '/api/v1/tools/fancy-text/small-caps',
            ],
            [
                'fancy_text_bubble',
                'Bubble',
                'The text in circled or squared Unicode letters, outlined or filled.',
                '/api/v1/tools/fancy-text/bubble',
            ],
        ],
    ],
    [
        'Leet text',
        [
            [
                'leet_text_encode',
                'Encode',
                'The text at every leet level, from light (h3ll0) to heavy, and upside down, or one group of them.',
                '/api/v1/tools/leet-text/encode',
            ],
            [
                'leet_text_decode',
                'Decode',
                'Leet back into plain letters, with the level it found and how sure it is.',
                '/api/v1/tools/leet-text/decode',
            ],
            [
                'leet_text_characters',
                'Characters',
                'Every level with a preview and its character map (a → 4). Leave input out for all of them.',
                '/api/v1/tools/leet-text/characters',
            ],
        ],
    ],
    [
        'Text art',
        [
            [
                'text_art_generate',
                'Generate',
                'The text as big letters in every text-art style (banners, blocks, outlines…), or one group of them.',
                '/api/v1/tools/text-art/generate',
            ],
            [
                'text_art_decode',
                'Decode',
                'Text art back into plain letters, with the style it found and how sure it is.',
                '/api/v1/tools/text-art/decode',
            ],
            [
                'text_art_styles',
                'Styles',
                'Every style previewed on "Hello". Leave input out for all of them.',
                '/api/v1/tools/text-art/styles',
            ],
        ],
    ],
    [
        'Hash',
        [
            [
                'hash_generate',
                'Generate',
                'MD5, SHA-1, SHA-256, SHA-384 and SHA-512 of the text (as UTF-8), in hex.',
                '/api/v1/tools/hash/generate',
            ],
            [
                'hash_hmac',
                'HMAC',
                'HMAC-SHA1, HMAC-SHA256, HMAC-SHA384 and HMAC-SHA512 of the text with a secret key, in hex.',
                '/api/v1/tools/hash/hmac',
            ],
        ],
    ],
    [
        'Password',
        [
            [
                'password_generate',
                'Generate',
                'New random passwords (or memorable word passphrases), each with its strength and entropy. Made with a secure random source; nothing is kept.',
                '/api/v1/tools/password/generate',
            ],
            [
                'password_strength',
                'Strength',
                'How strong a password is: its rating (score 1–5), length, unique characters, estimated entropy and every check. The password is not kept.',
                '/api/v1/tools/password/strength',
            ],
            [
                'password_leaked',
                'Leaked',
                'Whether the password is one of the 100,000 most common leaked passwords. The password is checked on the server and not kept.',
                '/api/v1/tools/password/leaked',
            ],
            [
                'password_hash',
                'Hash',
                'Hash a password for storing with bcrypt or Argon2 (a new random salt each time), as the encoded string to save.',
                '/api/v1/tools/password/hash',
            ],
            [
                'password_verify',
                'Verify',
                'Whether a password matches an encoded bcrypt or Argon2 hash (the kind is read from the hash).',
                '/api/v1/tools/password/verify',
            ],
            [
                'password_common',
                'Common passwords',
                'The 100,000 most common passwords, most used first (rank), with a search and a length filter. Leave input out for all of them.',
                '/api/v1/tools/password/common',
            ],
        ],
    ],
    [
        'Passphrase',
        [
            [
                'passphrase_generate',
                'Generate',
                'New memorable passphrases of random words, each with its strength and entropy. Nothing is kept.',
                '/api/v1/tools/passphrase/generate',
            ],
            [
                'passphrase_words',
                'Word list',
                'The words passphrases are made from, with a search, a length filter and a first letter. Leave input out for all of them.',
                '/api/v1/tools/passphrase/words',
            ],
        ],
    ],
    [
        'SSH & RSA keys',
        [
            [
                'rsa_key_generate',
                'Generate',
                'A new RSA key pair (public SPKI, private PKCS#8) with the public key’s SHA-256 fingerprint. Made for this call and not kept: store the private key safely.',
                '/api/v1/tools/rsa-key/generate',
            ],
            [
                'rsa_key_ssh',
                'SSH',
                'A new SSH key pair: the OpenSSH public key line, the private key (OpenSSH, or PKCS#8 PEM) and the SHA256 fingerprint ssh-keygen -l shows. Made for this call and not kept; the private key has no passphrase (add one with ssh-keygen -p).',
                '/api/v1/tools/rsa-key/ssh',
            ],
            [
                'rsa_key_key_pair',
                'Key pair',
                'Generate Ed25519, RSA or ECDSA keys as PEM, JWK and OpenSSH',
                '/api/v1/tools/rsa-key/key-pair',
            ],
        ],
    ],
    [
        'Certificate decoder',
        [
            [
                'cert_decoder_decode',
                'Decode',
                'What a PEM certificate says: subject, issuer, validity (and whether it is valid now), serial, signature, public key, SHA-256 and SHA-1 fingerprints and every extension.',
                '/api/v1/tools/cert-decoder/decode',
            ],
            [
                'cert_decoder_inspect',
                'Inspect certificates and CSRs',
                'Decode certificates, bundles and CSRs. Verify the signatures of issuer links within a supplied bundle.',
                '/api/v1/tools/cert-decoder/inspect',
            ],
        ],
    ],
    [
        'JWT',
        [
            [
                'jwt_decode',
                'Decode',
                'A JSON Web Token’s header and payload, its time claims as dates, and what to watch out for. The signature isn’t checked: use verify.',
                '/api/v1/tools/jwt/decode',
            ],
            [
                'jwt_inspect',
                'Token Inspector',
                'Whether a token has expired, who issued it, who it is for, how long it lasts, and what makes it risky. The signature isn’t checked.',
                '/api/v1/tools/jwt/inspect',
            ],
            [
                'jwt_verify',
                'Verify',
                'Whether a token’s signature matches a key: the secret for HS256/384/512, or a PEM public key, JWK or JWKS (picked by kid) for RS, PS and ES. Expiry is reported too.',
                '/api/v1/tools/jwt/verify',
            ],
            [
                'jwt_sign',
                'Sign',
                'A signed token from a payload: HS* with a secret, RS*, PS* and ES* with a PEM private key (PKCS#8) or private JWK. ttl adds iat and exp.',
                '/api/v1/tools/jwt/sign',
            ],
        ],
    ],
    [
        'Encrypt / decrypt',
        [
            [
                'encrypt_encrypt',
                'Encrypt',
                'Text encrypted with a password (AES-256, key from PBKDF2-SHA256 at 600,000 iterations) or a raw key, as one base64 string. cipher "openssl" writes what openssl enc -aes-256-cbc -pbkdf2 -a reads. Each call gives different text: a new random salt and IV.',
                '/api/v1/tools/encrypt/encrypt',
            ],
            [
                'encrypt_decrypt',
                'Decrypt',
                'Text encrypted by encrypt (or by openssl enc -aes-256-cbc -pbkdf2 -a) read back. The text says itself which cipher was used and whether it takes a password or a key. A wrong password is an error, never garbage.',
                '/api/v1/tools/encrypt/decrypt',
            ],
        ],
    ],
    [
        'TOTP / 2FA',
        [
            [
                'totp_code',
                'Code',
                'The TOTP code (RFC 6238) for a base32 secret at a time, with the codes before and after and the seconds left.',
                '/api/v1/tools/totp/code',
            ],
            [
                'totp_setup',
                'Setup',
                'A new random base32 secret (160 bits) and its otpauth:// address, which a QR code carries to an authenticator app.',
                '/api/v1/tools/totp/setup',
            ],
        ],
    ],
    [
        'UUID & IDs',
        [
            [
                'ids_uuid',
                'UUID',
                'New UUIDs from versions 1 through 8, plus Nil and Max. Name-based v3 and v5 accept a namespace and name.',
                '/api/v1/tools/ids/uuid',
            ],
            [
                'ids_ulid',
                'ULID',
                'New ULIDs: 26 characters, sortable by when they were made, with the time each holds.',
                '/api/v1/tools/ids/ulid',
            ],
            [
                'ids_nanoid',
                'Nano ID',
                'New Nano IDs of the length and alphabet you choose.',
                '/api/v1/tools/ids/nanoid',
            ],
            [
                'ids_check',
                'Check',
                'Whether an ID is valid: a UUID (and its version), a ULID (and its time) or a Nano ID for the length and alphabet given.',
                '/api/v1/tools/ids/check',
            ],
        ],
    ],
    [
        'QR code',
        [
            [
                'qr_code_create',
                'Create',
                'A QR code for a link or any text, as SVG or PNG, with the error correction, margin and colors you choose. ?raw=1 sends the image itself.',
                '/api/v1/tools/qr-code/create',
            ],
        ],
    ],
    [
        'Git branch name',
        [
            [
                'git_branch_name',
                'Name',
                'A branch name from a ticket title (with an optional type and ticket ID), and the git commands that create and publish it.',
                '/api/v1/tools/git-branch/name',
            ],
        ],
    ],
    [
        'Lorem ipsum',
        [
            [
                'lorem_generate',
                'Generate',
                'Placeholder text: paragraphs, sentences, words or list items, as plain text, HTML or Markdown. The same seed gives the same text.',
                '/api/v1/tools/lorem/generate',
            ],
        ],
    ],
    [
        'HTML head generator',
        [
            [
                'html_head_generate',
                'Generate HTML head',
                'Build HTML metadata with optional canonical, favicon, robots and Open Graph tags.',
                '/api/v1/tools/html-head/generate',
            ],
        ],
    ],
    [
        'Cron builder',
        [
            [
                'cron_explain',
                'Explain',
                'What a 5-field cron expression means, its parts, and its next runs (UTC). An invalid expression is a 422 that says which field is wrong.',
                '/api/v1/tools/cron/explain',
            ],
            [
                'cron_build',
                'Build',
                'Build an expression field by field, as the page’s editors do: each field every, specific values, a range, a step or custom.',
                '/api/v1/tools/cron/build',
            ],
            [
                'cron_presets',
                'Presets',
                'The ready-made schedules the page offers, with their expressions.',
                '/api/v1/tools/cron/presets',
            ],
        ],
    ],
    [
        'URL shortener',
        [
            [
                'url_shortener_shorten',
                'Shorten',
                'A short link to a web address (http or https only), working for a day, a week, a month or always. Keep the ownerToken: it is the only way to revoke the link.',
                '/api/v1/tools/url-shortener/shorten',
            ],
            [
                'url_shortener_stats',
                'Stats',
                'How often short links were opened, and whether each is live, expired or revoked.',
                '/api/v1/tools/url-shortener/stats',
            ],
            [
                'url_shortener_revoke',
                'Revoke',
                'Stop a short link from opening. Only with the ownerToken from when it was made.',
                '/api/v1/tools/url-shortener/revoke',
            ],
        ],
    ],
    [
        'Share',
        [
            [
                'share_create',
                'Create',
                'Share text as a read-only link, shown in its format (JSON, Markdown, code…), with an expiry and an optional password. Keep the ownerToken: it is the only way to revoke the link.',
                '/api/v1/tools/share/create',
            ],
            [
                'share_stats',
                'Stats',
                'How often shared texts were opened, and whether each is live, expired or revoked.',
                '/api/v1/tools/share/stats',
            ],
            [
                'share_revoke',
                'Revoke',
                'Stop a shared text from opening. Only with the ownerToken from when it was made.',
                '/api/v1/tools/share/revoke',
            ],
        ],
    ],
    [
        'API builder',
        [
            [
                'api_builder_request',
                'Request',
                'Send an HTTP request from this server (no CORS in the way; public addresses only) and get the status, headers and body back. Bodies over 1 MB are cut.',
                '/api/v1/tools/api-builder/request',
            ],
        ],
    ],
    [
        'cURL converter',
        [
            [
                'curl_convert',
                'Convert',
                'Convert a POSIX or Windows CMD cURL command to fetch, axios, Node.js, Python, Go, PHP, Rust, HTTPie or PowerShell.',
                '/api/v1/tools/curl/convert',
            ],
            [
                'curl_run',
                'Run',
                'Run a cURL command from this server (public addresses only) and get the response. Form uploads (-F) can’t be sent; use -d.',
                '/api/v1/tools/curl/run',
            ],
            [
                'curl_generate',
                'cURL Generator',
                'Generate a command from a method, URL, headers and body.',
                '/api/v1/tools/curl/generate',
            ],
            [
                'curl_fetch',
                'fetch() Code Generator',
                'Turn a request into JavaScript fetch code.',
                '/api/v1/tools/curl/fetch',
            ],
            [
                'curl_axios',
                'Axios Code Generator',
                'Turn a request into Axios code.',
                '/api/v1/tools/curl/axios',
            ],
            [
                'curl_httpie',
                'HTTPie Command Generator',
                'Turn a request into an HTTPie command.',
                '/api/v1/tools/curl/httpie',
            ],
        ],
    ],
    [
        'Webhook inbox',
        [
            [
                'webhook_new',
                'New inbox',
                'A new inbox: an address that records every request sent to it (any method). Requests are kept 24 hours, the last 100 per inbox. Anyone with the address can read them: keep it to yourself.',
                '/api/v1/tools/webhook/new',
            ],
            [
                'webhook_requests',
                'Requests',
                'The requests an inbox has caught, newest first: method, path, query, headers, body (first 64 KB), sender and time.',
                '/api/v1/tools/webhook/requests',
            ],
            [
                'webhook_clear',
                'Clear',
                'Empty an inbox. The address keeps working for new requests.',
                '/api/v1/tools/webhook/clear',
            ],
        ],
    ],
    [
        'CORS checker',
        [
            [
                'cors_check',
                'Check',
                'Ask an address the way a browser would (the preflight when one is needed, then the request) and say whether a page on your origin could read the answer, header by header.',
                '/api/v1/tools/cors/check',
            ],
        ],
    ],
    [
        'DNS lookup',
        [
            [
                'dns_lookup',
                'Lookup',
                'A domain’s records from public resolvers (Cloudflare, then Google), and what they say: addresses, mail and DNS hosts, SPF, verified services, who may issue certificates.',
                '/api/v1/tools/dns/lookup',
            ],
        ],
    ],
    [
        'SSL/TLS checker',
        [
            [
                'ssl_check',
                'Check',
                'Connect to a host as a browser would (with SNI) and report its certificate chain, days to expiry, trust, hostname match, protocol and cipher, and which TLS versions (1.0 to 1.3) it accepts.',
                '/api/v1/tools/ssl/check',
            ],
        ],
    ],
    [
        'WHOIS lookup',
        [
            [
                'whois_lookup',
                'Lookup',
                'A domain’s registration from its registry over RDAP: registrar, created, updated and expiry dates, status codes in words, name servers and DNSSEC. status is found, not-found (not registered) or no-rdap (the registry has no RDAP).',
                '/api/v1/tools/whois/lookup',
            ],
        ],
    ],
    [
        'Link preview',
        [
            [
                'og_preview',
                'Preview',
                'Read a page’s link-preview tags (og:*, twitter:*, title, description, canonical, icons), check that its preview image is there, and list what’s missing or too long.',
                '/api/v1/tools/og/preview',
            ],
        ],
    ],
    [
        'robots.txt & sitemap',
        [
            [
                'robots_check',
                'Test robots.txt',
                'May this crawler fetch this URL? Google’s rules (RFC 9309): the groups for the most specific user agent apply (else *), * and $ in paths, the longest matching rule wins and Allow wins a tie. Also lists the groups, Sitemap lines and lines crawlers skip.',
                '/api/v1/tools/robots/check',
            ],
            [
                'robots_fetch',
                'Fetch and test',
                'Fetch a site’s /robots.txt and test a URL against it, as Test robots.txt does. A 4xx answer means “no rules” to crawlers; a 5xx answer means “crawl nothing”: statusMeaning says so.',
                '/api/v1/tools/robots/fetch',
            ],
            [
                'robots_sitemap',
                'Check a sitemap',
                'Fetch a sitemap and, for a sitemap index, the sitemaps it lists (one level down, up to 25 files). Lists every URL with lastmod, and flags duplicates, URLs that aren’t absolute or are on another host, bad dates, and files over 50,000 URLs.',
                '/api/v1/tools/robots/sitemap',
            ],
        ],
    ],
    [
        'GraphQL',
        [
            [
                'graphql_format',
                'Format',
                'Lay out a GraphQL query or schema the standard way (graphql-js’s printer). Comments are not kept.',
                '/api/v1/tools/graphql/format',
            ],
            [
                'graphql_minify',
                'Minify',
                'A query on as few characters as it can take: whitespace, commas and comments dropped.',
                '/api/v1/tools/graphql/minify',
            ],
            [
                'graphql_validate',
                'Validate',
                'Is the query right? Without a schema only its syntax is checked; with one (SDL in `schema`), every field, argument, variable and fragment is checked against it. A query with problems is an answer (valid: false), not a failed call; a schema that can’t be read is.',
                '/api/v1/tools/graphql/validate',
            ],
            [
                'graphql_request',
                'Request',
                'Send the query to a GraphQL endpoint (POST, JSON) from this server and return its answer. Only public addresses are reached; headers can’t be set here (use the page, or call the endpoint yourself).',
                '/api/v1/tools/graphql/request',
            ],
            [
                'graphql_introspect',
                'Introspect',
                'Ask an endpoint for its schema (the standard introspection query) and return it as SDL, with each type and its fields.',
                '/api/v1/tools/graphql/introspect',
            ],
        ],
    ],
    [
        'IP tools',
        [
            [
                'ip_analyze',
                'Analyze',
                'What kind of address it is (public, private, carrier-grade NAT, loopback…) and every way to write it, IPv4 or IPv6.',
                '/api/v1/tools/ip/analyze',
            ],
            [
                'ip_cidr',
                'CIDR',
                'A subnet’s range: network, last address, usable hosts, size, mask and wildcard. Write it with a prefix (10.0.0.0/16) or a mask (10.0.0.0 255.255.0.0), IPv4 or IPv6.',
                '/api/v1/tools/ip/cidr',
            ],
            [
                'ip_split_subnet',
                'Subnet Splitter',
                'Split an IPv4 or IPv6 network into equal smaller subnets.',
                '/api/v1/tools/ip/split-subnet',
            ],
            [
                'ip_range_to_cidr',
                'IP Range to CIDR',
                'Cover an inclusive IPv4 or IPv6 range with the fewest CIDR blocks.',
                '/api/v1/tools/ip/range-to-cidr',
            ],
            [
                'ip_convert',
                'IP Address Converter',
                'Convert IPv4 addresses between dotted decimal, integer, hex, binary and mapped IPv6.',
                '/api/v1/tools/ip/convert',
            ],
        ],
    ],
    [
        'HTTP headers',
        [
            [
                'http_headers_parse',
                'Parse',
                'Raw headers (a request or a response, as DevTools, curl -i or a log shows them), each explained and grouped. A response also gets its security checks, with the header to add for each problem.',
                '/api/v1/tools/http-headers/parse',
            ],
            [
                'http_headers_security',
                'Security check',
                'Fetch a page (public addresses only) and grade its security headers: HSTS, CSP, X-Content-Type-Options, framing, Referrer-Policy, Permissions-Policy, COOP and CORP (COEP when set), with the header line to add for each problem. Only the headers are read.',
                '/api/v1/tools/http-headers/security',
            ],
            [
                'http_headers_csp_check',
                'Check a CSP',
                "A Content-Security-Policy read into directives and checked: unquoted keywords, 'unsafe-inline' or 'unsafe-eval' scripts, scripts from *, https: or data:, no object-src 'none', no base-uri, no frame-ancestors, unknown directives. Each problem comes with the line that fixes it.",
                '/api/v1/tools/http-headers/csp-check',
            ],
            [
                'http_headers_csp_build',
                'Build a CSP',
                'A Content-Security-Policy from directives, with the header line, a <meta> tag, nginx and Apache config, and its checks.',
                '/api/v1/tools/http-headers/csp-build',
            ],
            [
                'http_headers_reference',
                'HTTP Headers Reference',
                'Find common request and response headers and their purpose.',
                '/api/v1/tools/http-headers/reference',
            ],
        ],
    ],
    [
        'User agent',
        [
            [
                'user_agent_analyze',
                'Analyze',
                'The browser, engine, system and device a user agent names, with what can’t be trusted in it (frozen macOS and Windows versions), and each part of the string explained.',
                '/api/v1/tools/user-agent/analyze',
            ],
            [
                'user_agent_samples',
                'Samples',
                'Real user agents of browsers, phones and crawlers, read and grouped; or those containing what you send. Leave input out for all of them.',
                '/api/v1/tools/user-agent/samples',
            ],
        ],
    ],
    [
        'RSS',
        [
            [
                'rss_analyze',
                'Analyze',
                'Read an RSS 2.0, RSS 1.0 or Atom feed: the channel, its items newest first, how often it posts, and what feed readers trip over (missing dates, links, ids).',
                '/api/v1/tools/rss/analyze',
            ],
            [
                'rss_url',
                'From URL',
                'Fetch a feed from its address (from this server; public addresses only) and read it like Analyze.',
                '/api/v1/tools/rss/url',
            ],
        ],
    ],
    [
        'Regex tester',
        [
            [
                'regex_test',
                'Test',
                'Every match of a JavaScript pattern in your text, with where it is and its groups, and the text with a replacement when you send one. Up to 10,000 matches.',
                '/api/v1/tools/regex/test',
            ],
            [
                'regex_escape',
                'Escape',
                'Text to a pattern that matches it exactly (every . * + ? $ ( ) [ ] { } | \\ ^ gets a backslash), as a pattern, a JavaScript literal and a string; or a pattern back to its text.',
                '/api/v1/tools/regex/escape',
            ],
            [
                'regex_patterns',
                'Regex Patterns',
                'Search ready-to-use patterns and copy their source.',
                '/api/v1/tools/regex/patterns',
            ],
            [
                'regex_split',
                'Regex Splitter',
                'Split text at the regular expression, preserving JavaScript capture semantics.',
                '/api/v1/tools/regex/split',
            ],
            [
                'regex_extract',
                'Regex Match Extractor',
                'Extract matches or capture groups in order.',
                '/api/v1/tools/regex/extract',
            ],
        ],
    ],
    [
        'CSS',
        [
            [
                'css_format',
                'Format',
                'Indent CSS with 2 or 4 spaces or tabs, one declaration per line.',
                '/api/v1/tools/css/format',
            ],
            [
                'css_minify',
                'Minify',
                'Remove comments, spaces and the last semicolon of each rule.',
                '/api/v1/tools/css/minify',
            ],
            [
                'css_compare',
                'Compare',
                'Every line that differs between two stylesheets (a and b), as a list and a unified diff.',
                '/api/v1/tools/css/compare',
            ],
        ],
    ],
    [
        'JavaScript',
        [
            [
                'javascript_format',
                'Format',
                'Indent JavaScript with 2 or 4 spaces or tabs, one statement per line.',
                '/api/v1/tools/javascript/format',
            ],
            [
                'javascript_minify',
                'Minify',
                'Shorten local names and remove comments and spaces (terser). Plain JavaScript only.',
                '/api/v1/tools/javascript/minify',
            ],
            [
                'javascript_validate',
                'Validate',
                'Check that the code parses as JavaScript. Invalid code is still a 200: valid is false and error says where and how to fix it.',
                '/api/v1/tools/javascript/validate',
            ],
            [
                'javascript_compare',
                'Compare',
                'Every line that differs between two scripts (a and b), as a list and a unified diff.',
                '/api/v1/tools/javascript/compare',
            ],
        ],
    ],
    [
        'HTML',
        [
            [
                'html_format',
                'Format',
                'Indent HTML with 2 or 4 spaces or tabs, one element per line.',
                '/api/v1/tools/html/format',
            ],
            [
                'html_minify',
                'Minify',
                'Remove comments and the spaces between tags; <pre> and text are kept.',
                '/api/v1/tools/html/minify',
            ],
            [
                'html_validate',
                'Validate',
                'Tags that never close or close nothing, and common page problems (missing alt, lang, title, duplicate ids). valid is false when there are errors; warnings don’t count.',
                '/api/v1/tools/html/validate',
            ],
            [
                'html_compare',
                'Compare',
                'Every line that differs between two HTML documents (a and b), as a list and a unified diff.',
                '/api/v1/tools/html/compare',
            ],
            [
                'html_jsx',
                'HTML to JSX',
                'Convert HTML attributes and inline styles to JSX and optionally wrap the output in a named component.',
                '/api/v1/tools/html/jsx',
            ],
        ],
    ],
    [
        'Text tools',
        [
            [
                'text_ai_clean',
                'AI text cleaner',
                'Normalize invisible characters, typography and citations in copied text.',
                '/api/v1/tools/text/ai-clean',
            ],
            [
                'text_case',
                'Change case',
                'Each line in another case: words are found across spaces, punctuation and camelCase humps, so a list stays a list.',
                '/api/v1/tools/text/case',
            ],
            [
                'text_clean',
                'Clean up',
                'Tidy text with the steps you list, always run in this order: trim-lines, spaces, empty, duplicates, numbers, tags, quotes, sort.',
                '/api/v1/tools/text/clean',
            ],
            [
                'text_diff',
                'Compare',
                'Every line that differs between two texts (a and b), as a list and a unified diff.',
                '/api/v1/tools/text/diff',
            ],
            [
                'text_analyze',
                'Text analyzer',
                'Count words, characters, sentences and paragraphs, and detect the language',
                '/api/v1/tools/text/analyze',
            ],
            [
                'text_word_count',
                'Word counter',
                'Count total and unique words',
                '/api/v1/tools/text/word-count',
            ],
            [
                'text_character_count',
                'Character counter',
                'Count characters with and without spaces, and UTF-8 bytes',
                '/api/v1/tools/text/character-count',
            ],
            [
                'text_reading_time',
                'Reading time',
                'Estimate reading and speaking time',
                '/api/v1/tools/text/reading-time',
            ],
            [
                'text_sentence_count',
                'Sentence counter',
                'Count sentences and estimate readability',
                '/api/v1/tools/text/sentence-count',
            ],
            [
                'text_paragraph_count',
                'Paragraph counter',
                'Count paragraphs and words per paragraph',
                '/api/v1/tools/text/paragraph-count',
            ],
            [
                'text_line_count',
                'Line counter',
                'Count lines, blank lines and the longest line',
                '/api/v1/tools/text/line-count',
            ],
            [
                'text_duplicate_lines',
                'Remove duplicate lines',
                'Keep the first copy of every repeated line',
                '/api/v1/tools/text/duplicate-lines',
            ],
            [
                'text_sort_lines',
                'Sort lines',
                'Sort alphabetically, naturally or by length',
                '/api/v1/tools/text/sort-lines',
            ],
            [
                'text_reverse_lines',
                'Reverse lines',
                'Flip the order of lines',
                '/api/v1/tools/text/reverse-lines',
            ],
            [
                'text_empty_lines',
                'Remove empty lines',
                'Delete empty and whitespace-only lines',
                '/api/v1/tools/text/empty-lines',
            ],
            [
                'text_shuffle_lines',
                'Shuffle lines',
                'Randomize the order of lines',
                '/api/v1/tools/text/shuffle-lines',
            ],
            [
                'text_trim_whitespace',
                'Trim whitespace',
                'Remove spaces at the start and end of each line',
                '/api/v1/tools/text/trim-whitespace',
            ],
            [
                'text_extra_spaces',
                'Remove extra spaces',
                'Collapse runs of spaces or tabs into one space',
                '/api/v1/tools/text/extra-spaces',
            ],
            [
                'text_strip_tags',
                'Strip HTML tags',
                'Keep the text inside HTML markup',
                '/api/v1/tools/text/strip-tags',
            ],
            [
                'text_straight_quotes',
                'Smart quotes to straight',
                'Replace typographic quotes and apostrophes',
                '/api/v1/tools/text/straight-quotes',
            ],
            [
                'text_extract_urls',
                'Extract URLs',
                'Find web URLs in text',
                '/api/v1/tools/text/extract-urls',
            ],
            [
                'text_extract_emails',
                'Extract emails',
                'Find email addresses in text',
                '/api/v1/tools/text/extract-emails',
            ],
            [
                'text_extract_hashtags',
                'Extract hashtags',
                'Find hashtag tokens in text',
                '/api/v1/tools/text/extract-hashtags',
            ],
            [
                'text_extract_mentions',
                'Extract mentions',
                'Find mentions in text',
                '/api/v1/tools/text/extract-mentions',
            ],
            [
                'text_extract_numbers',
                'Extract numbers',
                'Find integers, decimals and signed numbers',
                '/api/v1/tools/text/extract-numbers',
            ],
            [
                'text_extract_phones',
                'Extract phone numbers',
                'Find phone numbers with optional country codes',
                '/api/v1/tools/text/extract-phones',
            ],
            [
                'text_add_line_numbers',
                'Add line numbers',
                'Prefix every line with its number',
                '/api/v1/tools/text/add-line-numbers',
            ],
            [
                'text_remove_line_numbers',
                'Remove line numbers',
                'Remove a numeric prefix from each line',
                '/api/v1/tools/text/remove-line-numbers',
            ],
            [
                'text_whitespace',
                'Whitespace visualizer',
                'Reveal tabs, spaces, line breaks and invisible characters',
                '/api/v1/tools/text/whitespace',
            ],
            [
                'text_duplicate_words',
                'Duplicate word finder',
                'Find repeated words and consecutive duplicates',
                '/api/v1/tools/text/duplicate-words',
            ],
            [
                'text_repeated_phrases',
                'Repeated phrase finder',
                'Find phrases used more than once',
                '/api/v1/tools/text/repeated-phrases',
            ],
            [
                'text_camel_case',
                'camelCase',
                'Convert each line to camelCase',
                '/api/v1/tools/text/camel-case',
            ],
            [
                'text_pascal_case',
                'PascalCase',
                'Convert each line to PascalCase',
                '/api/v1/tools/text/pascal-case',
            ],
            [
                'text_snake_case',
                'snake_case',
                'Convert each line to snake_case',
                '/api/v1/tools/text/snake-case',
            ],
            [
                'text_kebab_case',
                'kebab-case',
                'Convert each line to kebab-case',
                '/api/v1/tools/text/kebab-case',
            ],
            [
                'text_slug',
                'Slug generator',
                'Turn text into URL-safe slugs',
                '/api/v1/tools/text/slug',
            ],
            [
                'text_constant_case',
                'CONSTANT_CASE',
                'Convert each line to CONSTANT_CASE',
                '/api/v1/tools/text/constant-case',
            ],
            [
                'text_dot_case',
                'dot.case',
                'Convert each line to dot.case',
                '/api/v1/tools/text/dot-case',
            ],
            [
                'text_path_case',
                'path/case',
                'Convert each line to path/case',
                '/api/v1/tools/text/path-case',
            ],
            [
                'text_lowercase',
                'lowercase',
                'Convert each line to lowercase',
                '/api/v1/tools/text/lowercase',
            ],
            [
                'text_uppercase',
                'UPPERCASE',
                'Convert each line to UPPERCASE',
                '/api/v1/tools/text/uppercase',
            ],
            [
                'text_title_case',
                'Title Case',
                'Convert each line to Title Case',
                '/api/v1/tools/text/title-case',
            ],
            [
                'text_sentence_case',
                'Sentence case',
                'Convert each line to Sentence case',
                '/api/v1/tools/text/sentence-case',
            ],
        ],
    ],
    [
        'chmod calculator',
        [
            [
                'chmod_convert',
                'Convert',
                'A file mode as digits (755, 4755) or letters (rwxr-xr-x, or as ls -l shows it), written both ways, as chmod commands, and in words.',
                '/api/v1/tools/chmod/convert',
            ],
        ],
    ],
    [
        'Semver',
        [
            [
                'semver_check',
                'Check a version',
                'A version taken apart (major, minor, patch, pre-release, build), its next versions, and, with a range, whether npm would accept it and what the range means.',
                '/api/v1/tools/semver/check',
            ],
            [
                'semver_sort',
                'Sort versions',
                'Versions in semver order (1.10.0 after 1.9.0, pre-releases before their release). With a range: the versions in it, and the highest one, which is what npm would install.',
                '/api/v1/tools/semver/sort',
            ],
            [
                'semver_bump',
                'Bump a version',
                'The next version: major, minor, patch, or a pre-release of one of them (premajor, preminor, prepatch, prerelease), with an optional pre-release name.',
                '/api/v1/tools/semver/bump',
            ],
        ],
    ],
    [
        '.gitignore & license',
        [
            [
                'project_files_gitignore',
                'Make a .gitignore',
                'The templates merged into one .gitignore, each under a heading, with rules another template already added left out.',
                '/api/v1/tools/project-files/gitignore',
            ],
            [
                'project_files_templates',
                'List the .gitignore templates',
                'Every template the gitignore call takes: its id, name and group.',
                '/api/v1/tools/project-files/templates',
            ],
            [
                'project_files_license',
                'Make a LICENSE',
                'The full license text, with the year and the copyright holder filled in where the license names them.',
                '/api/v1/tools/project-files/license',
            ],
            [
                'project_files_git_reference',
                'Git Command Reference',
                'Find everyday commands and ways to undo changes.',
                '/api/v1/tools/project-files/git-reference',
            ],
            [
                'project_files_conventional_commit',
                'Conventional Commit Builder',
                'Build a commit message with a type, scope and breaking-change notes.',
                '/api/v1/tools/project-files/conventional-commit',
            ],
            [
                'project_files_github_url',
                'GitHub URL Parser',
                'Read GitHub repository and file URLs and build related links.',
                '/api/v1/tools/project-files/github-url',
            ],
        ],
    ],
    [
        'Docker run ↔ Compose',
        [
            [
                'docker_to_compose',
                'docker run → Compose',
                'One or more docker run commands as a compose.yaml, a service each. Flags Compose has no key for are listed in notes, never dropped.',
                '/api/v1/tools/docker/to-compose',
            ],
            [
                'docker_to_run',
                'Compose → docker run',
                'A compose file as one docker run per service. Keys docker run has no flag for (depends_on, build, deploy…) are listed in notes.',
                '/api/v1/tools/docker/to-run',
            ],
        ],
    ],
    [
        'MessagePack, CBOR & Protobuf',
        [
            [
                'binary_msgpack_decode',
                'MessagePack → JSON',
                'MessagePack bytes as JSON. Binary values come out as {"$bytes": "hex"}, extensions as {"$ext": n, "$bytes": "hex"}, integers past 2^53 as strings; notes say what JSON couldn’t hold as is.',
                '/api/v1/tools/binary/msgpack-decode',
            ],
            [
                'binary_msgpack_encode',
                'JSON → MessagePack',
                'JSON as MessagePack bytes, in hex and base64 (or the file itself with ?raw=1). {"$bytes": "hex"} writes binary, {"$ext": n, "$bytes": "hex"} an extension, {"$int": "digits"} an integer past 2^53.',
                '/api/v1/tools/binary/msgpack-encode',
            ],
            [
                'binary_cbor_decode',
                'CBOR → JSON',
                'CBOR bytes as JSON. Binary values come out as {"$bytes": "hex"}, tags as {"$tag": n, "value": …}, integers past 2^53 as strings; notes say what JSON couldn’t hold as is.',
                '/api/v1/tools/binary/cbor-decode',
            ],
            [
                'binary_cbor_encode',
                'JSON → CBOR',
                'JSON as CBOR bytes, in hex and base64 (or the file itself with ?raw=1). {"$bytes": "hex"} writes binary, {"$tag": n, "value": …} a tag, {"$simple": …} a simple value, {"$int": "digits"} an integer past 2^53.',
                '/api/v1/tools/binary/cbor-encode',
            ],
            [
                'binary_protobuf_decode',
                'Protobuf → JSON',
                'Protobuf bytes without a .proto: fields by number, with strings and nested messages guessed and fixed-width numbers given both ways. Notes say what was guessed.',
                '/api/v1/tools/binary/protobuf-decode',
            ],
        ],
    ],
    [
        'Timestamp',
        [
            [
                'timestamp_convert',
                'Convert',
                'A Unix time (seconds or milliseconds) or a date, in every way of writing it: Unix, ISO 8601, RFC 2822, the date and time in UTC, the weekday, how long ago, and in a zone you pick.',
                '/api/v1/tools/timestamp/convert',
            ],
            [
                'timestamp_now',
                'Now',
                'The time now, in every way the Convert endpoint writes a moment.',
                '/api/v1/tools/timestamp/now',
            ],
            [
                'timestamp_iso',
                'ISO 8601 Formatter',
                'A date and time in a zone, written in every ISO 8601 form, and as RFC 2822, HTTP and Unix time.',
                '/api/v1/tools/timestamp/iso',
            ],
            [
                'timestamp_unix',
                'Unix Timestamp',
                'The Unix time now, or a timestamp or date you send, in seconds to nanoseconds, with its week, day of the year and the time in several cities.',
                '/api/v1/tools/timestamp/unix',
            ],
            [
                'timestamp_diff',
                'Date difference',
                'The time between two dates: years, months and days, total days, weeks, and business days (Monday to Friday, minus the holidays you send).',
                '/api/v1/tools/timestamp/diff',
            ],
            [
                'timestamp_add',
                'Add to a date',
                'A date plus or minus days, weeks, months, years or business days. Months keep the day or fall back to the month’s last day (January 31 + 1 month is February 28); business days skip weekends and the holidays you send.',
                '/api/v1/tools/timestamp/add',
            ],
        ],
    ],
    [
        'Timezones',
        [
            [
                'timezones_clock',
                'World clock',
                'The time in each place you list: time, date, UTC offset and part of the day. Leave zones out for the world clock’s own places.',
                '/api/v1/tools/timezones/clock',
            ],
            [
                'timezones_countries',
                'By country',
                'Countries and their time zones, with the time and UTC offset of each. Search a name, a country code, a zone or an offset (+5:30, utc-3); leave input out for every country.',
                '/api/v1/tools/timezones/countries',
            ],
        ],
    ],
    [
        'Units',
        [
            [
                'units_data',
                'Data size',
                'A data size in every unit, decimal (1 KB = 1,000 bytes) or binary (1 KiB = 1,024 bytes).',
                '/api/v1/tools/units/data',
            ],
            [
                'units_time',
                'Time unit',
                'A duration in every unit from nanoseconds to years (months count as 30 days, years as 365), and readable (“1 d, 2 h”).',
                '/api/v1/tools/units/time',
            ],
            [
                'units_timezone',
                'Timezone',
                'A date and time in one zone, in another (and in the popular zones), with the day it is there.',
                '/api/v1/tools/units/timezone',
            ],
            [
                'units_measure',
                'Unit Converter',
                'Convert between units of length, mass, temperature, area, volume, and speed.',
                '/api/v1/tools/units/measure',
            ],
            [
                'units_length',
                'Length Converter',
                'Convert between metric and imperial lengths.',
                '/api/v1/tools/units/length',
            ],
            [
                'units_weight',
                'Weight Converter',
                'Convert mass between common metric and customary units.',
                '/api/v1/tools/units/weight',
            ],
            [
                'units_temperature',
                'Temperature Converter',
                'Convert Celsius, Fahrenheit and Kelvin.',
                '/api/v1/tools/units/temperature',
            ],
            [
                'units_speed',
                'Speed Converter',
                'Convert speed between kilometres per hour, miles per hour, metres per second and knots.',
                '/api/v1/tools/units/speed',
            ],
            [
                'units_area',
                'Area Converter',
                'Convert square units, acres, and hectares.',
                '/api/v1/tools/units/area',
            ],
            [
                'units_volume',
                'Volume Converter',
                'Convert volume between metric, US, and imperial measures.',
                '/api/v1/tools/units/volume',
            ],
        ],
    ],
    [
        'Math calculators',
        [
            [
                'math_tools_scientific',
                'Scientific Calculator',
                'Evaluate scientific expressions with reusable answers, memory, and history.',
                '/api/v1/tools/math-tools/scientific',
            ],
            [
                'math_tools_scientific_pro',
                'Scientific Calculator Pro',
                'Evaluate expressions with hyperbolic, reciprocal and number functions, in degrees, radians or gradians, as fixed, scientific or engineering notation.',
                '/api/v1/tools/math-tools/scientific-pro',
            ],
            [
                'math_tools_percentage',
                'Percentage Calculator',
                'Find a share, a percent, a change, or a percentage difference.',
                '/api/v1/tools/math-tools/percentage',
            ],
            [
                'math_tools_percent_change',
                'Percentage Change',
                'Measure the percentage increase or decrease between two values.',
                '/api/v1/tools/math-tools/percent-change',
            ],
            [
                'math_tools_ratio',
                'Ratio Calculator',
                'Simplify a ratio and solve a proportion.',
                '/api/v1/tools/math-tools/ratio',
            ],
            [
                'math_tools_proportion',
                'Proportion Calculator',
                'Solve a : b = c : x.',
                '/api/v1/tools/math-tools/proportion',
            ],
            [
                'math_tools_average',
                'Average Calculator',
                'Find the mean, sum and count of numbers.',
                '/api/v1/tools/math-tools/average',
            ],
            [
                'math_tools_weighted_average',
                'Weighted Average',
                'Calculate a mean with a weight for each number.',
                '/api/v1/tools/math-tools/weighted-average',
            ],
            [
                'math_tools_prime',
                'Prime Number Checker',
                'Test primality, factor an integer, and find the next prime.',
                '/api/v1/tools/math-tools/prime',
            ],
            [
                'math_tools_gcd_lcm',
                'GCD & LCM Calculator',
                'Find greatest common divisor and least common multiple.',
                '/api/v1/tools/math-tools/gcd-lcm',
            ],
            [
                'math_tools_factorial',
                'Factorial Calculator',
                'Calculate exact factorials of large integers.',
                '/api/v1/tools/math-tools/factorial',
            ],
            [
                'math_tools_power_root',
                'Exponent & Root Calculator',
                'Find powers and nth roots.',
                '/api/v1/tools/math-tools/power-root',
            ],
            [
                'math_tools_logarithm',
                'Logarithm Calculator',
                'Calculate a logarithm in any positive base other than one.',
                '/api/v1/tools/math-tools/logarithm',
            ],
            [
                'math_tools_modulo',
                'Modulo Calculator',
                'Find truncated quotient, remainder, and mathematical modulo.',
                '/api/v1/tools/math-tools/modulo',
            ],
            [
                'math_tools_quadratic',
                'Quadratic Equation Solver',
                'Solve quadratic equations with real or complex roots.',
                '/api/v1/tools/math-tools/quadratic',
            ],
            [
                'math_tools_fraction',
                'Fraction Calculator',
                'Add, subtract, multiply, and divide fractions exactly.',
                '/api/v1/tools/math-tools/fraction',
            ],
        ],
    ],
    [
        'Finance calculators',
        [
            [
                'money_tools_compound',
                'Compound Interest',
                'Project growth with regular contributions and a year-by-year breakdown.',
                '/api/v1/tools/money-tools/compound',
            ],
            [
                'money_tools_cagr',
                'CAGR Calculator',
                'Calculate compound annual growth between two values.',
                '/api/v1/tools/money-tools/cagr',
            ],
            [
                'money_tools_loan',
                'Loan Calculator',
                'Calculate monthly payments and export an amortization schedule.',
                '/api/v1/tools/money-tools/loan',
            ],
            [
                'money_tools_emi',
                'EMI Calculator',
                'Calculate equated monthly installments and total interest.',
                '/api/v1/tools/money-tools/emi',
            ],
            [
                'money_tools_mortgage',
                'Mortgage Calculator',
                'Estimate payments, taxes, insurance, and principal and interest over time.',
                '/api/v1/tools/money-tools/mortgage',
            ],
            [
                'money_tools_discount',
                'Discount Calculator',
                'Calculate sale prices and stacked discounts.',
                '/api/v1/tools/money-tools/discount',
            ],
            [
                'money_tools_tip',
                'Tip Calculator',
                'Calculate tips and per-person amounts.',
                '/api/v1/tools/money-tools/tip',
            ],
            [
                'money_tools_split_bill',
                'Split Bill Calculator',
                'Split a bill and tip evenly between people.',
                '/api/v1/tools/money-tools/split-bill',
            ],
            [
                'money_tools_simple_interest',
                'Simple Interest',
                'Calculate interest without compounding.',
                '/api/v1/tools/money-tools/simple-interest',
            ],
            [
                'money_tools_sip',
                'SIP Calculator',
                'Project the value of monthly investments.',
                '/api/v1/tools/money-tools/sip',
            ],
            [
                'money_tools_inflation',
                'Inflation Calculator',
                'Calculate a future cost and purchasing power at a constant inflation rate.',
                '/api/v1/tools/money-tools/inflation',
            ],
            [
                'money_tools_savings_goal',
                'Savings Goal Calculator',
                'Estimate the time and deposits needed to reach a savings target.',
                '/api/v1/tools/money-tools/savings-goal',
            ],
            [
                'money_tools_rule_of_72',
                'Rule of 72',
                'Approximate investment doubling time and compare with exact compounding.',
                '/api/v1/tools/money-tools/rule-of-72',
            ],
            [
                'money_tools_unit_price',
                'Unit Price Comparison',
                'Compare products by mass, volume or count.',
                '/api/v1/tools/money-tools/unit-price',
            ],
            [
                'money_tools_sales_tax',
                'VAT / GST / Sales Tax',
                'Add tax or extract it from a tax-inclusive price.',
                '/api/v1/tools/money-tools/sales-tax',
            ],
            [
                'money_tools_salary',
                'Hourly ↔ Annual Salary',
                'Convert hourly, weekly, monthly, and annual pay.',
                '/api/v1/tools/money-tools/salary',
            ],
            [
                'money_tools_roi',
                'ROI Calculator',
                'Calculate total and annualized return.',
                '/api/v1/tools/money-tools/roi',
            ],
            [
                'money_tools_freelance',
                'Freelance Rate Calculator',
                'Estimate hourly and daily rates from an income goal and expenses.',
                '/api/v1/tools/money-tools/freelance',
            ],
        ],
    ],
    [
        'Everyday utilities',
        [
            [
                'daily_tools_time_calculator',
                'Time Calculator',
                'Add or subtract hours, minutes, and seconds.',
                '/api/v1/tools/daily-tools/time-calculator',
            ],
            [
                'daily_tools_resolution',
                'Resolution Calculator',
                'Calculate megapixels, aspect ratio and pixel density.',
                '/api/v1/tools/daily-tools/resolution',
            ],
            [
                'daily_tools_week_number',
                'Week Number',
                'Find ISO week, week-year, ordinal day and the week’s dates.',
                '/api/v1/tools/daily-tools/week-number',
            ],
            [
                'daily_tools_relative_time',
                'Relative Time',
                'Describe a date relative to another moment.',
                '/api/v1/tools/daily-tools/relative-time',
            ],
            [
                'daily_tools_duration',
                'Duration Calculator',
                'Add or subtract durations and convert to ISO 8601.',
                '/api/v1/tools/daily-tools/duration',
            ],
            [
                'daily_tools_working_days',
                'Working Days Calculator',
                'Count weekdays while excluding selected holidays.',
                '/api/v1/tools/daily-tools/working-days',
            ],
            [
                'daily_tools_random_number',
                'Random Number Generator',
                'Generate secure random integers with unique and sorted options.',
                '/api/v1/tools/daily-tools/random-number',
            ],
            [
                'daily_tools_random_color',
                'Random Color Generator',
                'Generate colors in HEX, RGB and HSL.',
                '/api/v1/tools/daily-tools/random-color',
            ],
            [
                'daily_tools_random_name',
                'Random Name Generator',
                'Generate synthetic names and usernames.',
                '/api/v1/tools/daily-tools/random-name',
            ],
            [
                'daily_tools_random_picker',
                'Random Picker',
                'Pick or shuffle entries using secure randomness.',
                '/api/v1/tools/daily-tools/random-picker',
            ],
            [
                'daily_tools_dice',
                'Dice Roller & Coin Flip',
                'Roll dice or flip coins.',
                '/api/v1/tools/daily-tools/dice',
            ],
            [
                'daily_tools_roman',
                'Roman Numeral Converter',
                'Convert canonical Roman numerals and whole numbers from 1 to 3999.',
                '/api/v1/tools/daily-tools/roman',
            ],
            [
                'daily_tools_number_words',
                'Number to Words',
                'Write numbers in English words.',
                '/api/v1/tools/daily-tools/number-words',
            ],
            [
                'daily_tools_amount_words',
                'Amount in Words (Cheque Writer)',
                'Write amounts in English with currency units.',
                '/api/v1/tools/daily-tools/amount-words',
            ],
            [
                'daily_tools_bmi',
                'BMI Calculator',
                'Calculate adult BMI and the weight interval for the healthy screening category.',
                '/api/v1/tools/daily-tools/bmi',
            ],
            [
                'daily_tools_tdee',
                'Calorie Calculator (TDEE)',
                'Estimate adult resting energy and daily energy expenditure.',
                '/api/v1/tools/daily-tools/tdee',
            ],
            [
                'daily_tools_age',
                'Age Calculator',
                'Calculate age in calendar years, months and days and the next birthday.',
                '/api/v1/tools/daily-tools/age',
            ],
            [
                'daily_tools_fuel',
                'Fuel Cost Calculator',
                'Estimate fuel and total trip cost.',
                '/api/v1/tools/daily-tools/fuel',
            ],
            [
                'daily_tools_electricity',
                'Electricity Cost Calculator',
                'Estimate daily, monthly, and yearly energy use and cost.',
                '/api/v1/tools/daily-tools/electricity',
            ],
            [
                'daily_tools_running_pace',
                'Running Pace Calculator',
                'Convert race distance, pace, speed, and elapsed time.',
                '/api/v1/tools/daily-tools/running-pace',
            ],
        ],
    ],
    [
        'Barcodes',
        [
            [
                'barcode_barcode',
                'Barcode Generator',
                'Create Code 128, EAN-13, EAN-8, UPC-A or Code 39 barcodes.',
                '/api/v1/tools/barcode/barcode',
            ],
            [
                'barcode_ean_13',
                'EAN-13 Barcode',
                'Create an EAN-13 barcode with a validated check digit.',
                '/api/v1/tools/barcode/ean-13',
            ],
            [
                'barcode_upc_a',
                'UPC-A Barcode',
                'Create a UPC-A barcode with a validated check digit.',
                '/api/v1/tools/barcode/upc-a',
            ],
        ],
    ],
    [
        'Business calculators',
        [
            [
                'business_calculators_margin',
                'Profit Margin Calculator',
                'Calculate profit, margin and markup from cost and selling price.',
                '/api/v1/tools/business-calculators/margin',
            ],
            [
                'business_calculators_markup',
                'Markup Calculator',
                'Calculate a selling price from a cost and a markup percentage.',
                '/api/v1/tools/business-calculators/markup',
            ],
            [
                'business_calculators_break_even',
                'Break-even Calculator',
                'Calculate the units and revenue needed to cover fixed and variable costs.',
                '/api/v1/tools/business-calculators/break-even',
            ],
            [
                'business_calculators_revenue',
                'Revenue Calculator',
                'Calculate monthly revenue and project it at a fixed monthly growth rate.',
                '/api/v1/tools/business-calculators/revenue',
            ],
            [
                'business_calculators_commission',
                'Commission Calculator',
                'Calculate sales commission and total earnings including base pay.',
                '/api/v1/tools/business-calculators/commission',
            ],
            [
                'business_calculators_roas',
                'ROAS Calculator',
                'Calculate return on ad spend as a ratio and percentage.',
                '/api/v1/tools/business-calculators/roas',
            ],
            [
                'business_calculators_conversion_rate',
                'Conversion Rate Calculator',
                'Measure conversions as a percentage of visitors.',
                '/api/v1/tools/business-calculators/conversion-rate',
            ],
            [
                'business_calculators_ctr',
                'CTR Calculator',
                'Calculate click-through rate using clicks and impressions.',
                '/api/v1/tools/business-calculators/ctr',
            ],
            [
                'business_calculators_cpm',
                'CPM Calculator',
                'Calculate the cost per thousand impressions.',
                '/api/v1/tools/business-calculators/cpm',
            ],
            [
                'business_calculators_cpc',
                'CPC Calculator',
                'Calculate the average cost per click.',
                '/api/v1/tools/business-calculators/cpc',
            ],
        ],
    ],
    [
        'Business documents',
        [
            [
                'business_documents_invoice',
                'Invoice Generator',
                'Create an invoice with line items, taxes and discounts. The raw response is a PDF for supported text or printable HTML for other scripts.',
                '/api/v1/tools/business-documents/invoice',
            ],
            [
                'business_documents_receipt',
                'Receipt Generator',
                'Create a printable receipt for a payment. The raw response is a PDF for supported text or printable HTML for other scripts.',
                '/api/v1/tools/business-documents/receipt',
            ],
            [
                'business_documents_quote',
                'Quote / Estimate Generator',
                'Create a price quote with a validity date. The raw response is a PDF for supported text or printable HTML for other scripts.',
                '/api/v1/tools/business-documents/quote',
            ],
            [
                'business_documents_bill',
                'Simple Bill Generator',
                'Prepare an itemized bill for a customer. The raw response is a PDF for supported text or printable HTML for other scripts.',
                '/api/v1/tools/business-documents/bill',
            ],
            [
                'business_documents_expense',
                'Expense Report',
                'Itemize expenses for reimbursement. The raw response is a PDF for supported text or printable HTML for other scripts.',
                '/api/v1/tools/business-documents/expense',
            ],
            [
                'business_documents_packing',
                'Packing Slip',
                'List shipment contents and quantities. The raw response is a PDF for supported text or printable HTML for other scripts.',
                '/api/v1/tools/business-documents/packing',
            ],
            [
                'business_documents_timesheet',
                'Timesheet to Invoice',
                'Turn hours and rates into a client invoice. The raw response is a PDF for supported text or printable HTML for other scripts.',
                '/api/v1/tools/business-documents/timesheet',
            ],
            [
                'business_documents_purchase',
                'Purchase Order Generator',
                'Prepare an itemized order to send to a supplier. The raw response is a PDF for supported text or printable HTML for other scripts.',
                '/api/v1/tools/business-documents/purchase',
            ],
            [
                'business_documents_proforma',
                'Proforma Invoice',
                'Prepare a preliminary invoice for quoting and customs. The raw response is a PDF for supported text or printable HTML for other scripts.',
                '/api/v1/tools/business-documents/proforma',
            ],
            [
                'business_documents_credit',
                'Credit Note',
                'Document a refund or credit against an earlier invoice. The raw response is a PDF for supported text or printable HTML for other scripts.',
                '/api/v1/tools/business-documents/credit',
            ],
        ],
    ],
    [
        'CSS units',
        [
            [
                'css_units_convert',
                'Convert',
                'A CSS length in every unit: px, pt, cm, mm, in, rem, em, %, vw, vh, vmin and vmax, for a root font size and a viewport you set.',
                '/api/v1/tools/css-units/convert',
            ],
            [
                'css_units_viewport',
                'Viewport Unit Calculator',
                'Convert between vw, vh, vmin, vmax, px and rem for a viewport you set.',
                '/api/v1/tools/css-units/viewport',
            ],
        ],
    ],
    [
        'Number base',
        [
            [
                'number_base_convert',
                'Convert',
                'A whole number in binary, octal, decimal and hex, plus another base (2–36), its bits at a width, and its ASCII character. A 0x, 0b or 0o prefix picks the base; underscores are ignored.',
                '/api/v1/tools/number-base/convert',
            ],
        ],
    ],
    [
        'Color',
        [
            [
                'color_convert',
                'Convert',
                'A color in HEX, RGB, HSL, HSV and OKLCH, as a CSS variable, and its contrast on white and on black.',
                '/api/v1/tools/color/convert',
            ],
            [
                'color_palette',
                'Palette',
                'A palette from a base color: full lightness scale, tints, darker shades or a color harmony.',
                '/api/v1/tools/color/palette',
            ],
        ],
    ],
    [
        'HTTP status codes',
        [
            [
                'http_status_search',
                'Search',
                'HTTP status codes with their phrase, meaning and spec. Digits find codes starting so (4, 40, 404); words search phrases and meanings. Leave input out for every code.',
                '/api/v1/tools/http-status/search',
            ],
        ],
    ],
    [
        'MIME types',
        [
            [
                'mime_types_search',
                'Search',
                'MIME types and their file extensions. An extension (.webp or webp) finds its types; anything else searches the type names. Leave input out for every type.',
                '/api/v1/tools/mime-types/search',
            ],
        ],
    ],
    [
        'Content types',
        [
            [
                'content_types_search',
                'Search',
                'Content types with what each is for, their extensions and the header line, common ones first. Searches types, uses and extensions; leave input out for every type.',
                '/api/v1/tools/content-types/search',
            ],
        ],
    ],
    [
        'ASCII table',
        [
            [
                'ascii_table_search',
                'Search',
                'The 256 characters of ASCII and Latin-1 with every way to write each: decimal, hex, octal, binary, Unicode, HTML, URL and escape. A number (65), hex (0x41) or the character itself finds that one; words search names. Leave input out for all 256.',
                '/api/v1/tools/ascii-table/search',
            ],
        ],
    ],
    [
        'Temp email checker',
        [
            [
                'temp_email_check',
                'Check',
                'Whether addresses or domains are disposable (temporary inboxes), against 53,369 known domains; a subdomain counts as its parent. Up to 1000 at a time.',
                '/api/v1/tools/temp-email/check',
            ],
        ],
    ],
    [
        'Free email checker',
        [
            [
                'free_email_check',
                'Check',
                'Whether addresses or domains are free providers (Gmail, Outlook, Yahoo…) rather than a company’s own, against 4,730 known domains. Up to 1000 at a time.',
                '/api/v1/tools/free-email/check',
            ],
        ],
    ],
    [
        'Spam words',
        [
            [
                'spam_words_check',
                'Check',
                'The words and phrases in your copy that spam filters watch for: each with its category and how often, where it is, and the risk (none, low, medium or high).',
                '/api/v1/tools/spam-words/check',
            ],
            [
                'spam_words_words',
                'Words',
                'Every trigger phrase on the list with its category, or those containing what you send. Leave input out for all of them.',
                '/api/v1/tools/spam-words/words',
            ],
        ],
    ],
];
export const MCP_TOTAL = MCP_GROUPS.reduce((total, [, tools]) => total + tools.length, 0);
export const MCP_GROUP_COUNT = MCP_GROUPS.length;
