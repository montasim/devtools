export type McpGroup = [string, [string, string, string, string][]];
export const MCP_GROUPS: McpGroup[] = [
    [
        'Design tools',
        [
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
                'design_css_pattern',
                'CSS pattern generator',
                'Make repeating backgrounds using CSS gradients.',
                '/api/v1/tools/design/css-pattern',
            ],
            [
                'design_noise_texture',
                'Noise texture generator',
                'Create a seeded grain texture with PNG export.',
                '/api/v1/tools/design/noise-texture',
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
                'design_spacing',
                'Spacing calculator',
                'Convert px to rem and generate a CSS spacing scale.',
                '/api/v1/tools/design/spacing',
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
                'social_thread',
                'Thread splitter',
                'Split text into numbered posts for X, Threads, Bluesky and Mastodon.',
                '/api/v1/tools/social/thread',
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
                'random_values_key',
                'Secret key generator',
                'Generate random keys as hex, Base64 or Base64URL',
                '/api/v1/tools/random-values/key',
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
                'json_compare',
                'Compare',
                'Every difference between two JSON documents (a and b): added, removed, changed and moved values, as a list, a JSON Patch (RFC 6902) and a unified diff.',
                '/api/v1/tools/json/compare',
            ],
            [
                'json_to_csv',
                'JSON to CSV',
                'Turn a JSON list of objects into CSV; nested objects become columns such as address.city.',
                '/api/v1/tools/json/to-csv',
            ],
            [
                'json_to_sql',
                'To SQL INSERT',
                'Generate SQL statements from a JSON array of objects',
                '/api/v1/tools/json/to-sql',
            ],
            [
                'json_format',
                'Format',
                'Pretty-print JSON with 0 to 8 spaces, optionally sort keys, and repair comments, trailing commas and quotes.',
                '/api/v1/tools/json/format',
            ],
            [
                'json_validate',
                'Validate',
                'Check that the text is valid JSON. Invalid JSON is still a 200: valid is false and error says where and how to fix it.',
                '/api/v1/tools/json/validate',
            ],
            [
                'json_view',
                'JSON viewer',
                'Open JSON as a tree you can fold, search and query with JSONPath.',
                '/api/v1/tools/json/view',
            ],
            [
                'json_minify',
                'Minify',
                'Remove all whitespace to make the JSON as small as possible.',
                '/api/v1/tools/json/minify',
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
                'json_escape',
                'Escaped string',
                'Any text as a JSON string literal, ready to paste inside JSON.',
                '/api/v1/tools/json/escape',
            ],
            [
                'json_unescape',
                'Unescape string',
                'A JSON string literal (with \\n, \\" …) back into plain text.',
                '/api/v1/tools/json/unescape',
            ],
            [
                'json_typescript',
                'TypeScript',
                'TypeScript interfaces that describe the data.',
                '/api/v1/tools/json/typescript',
            ],
            [
                'json_schema',
                'Schema',
                'mode "generate" creates a JSON Schema (draft-07) from the data; mode "check" checks the data against the schema you send.',
                '/api/v1/tools/json/schema',
            ],
            [
                'json_path',
                'JSONPath tester',
                'Run a JSONPath query on JSON and get the values or the paths it matches.',
                '/api/v1/tools/json/path',
            ],
        ],
    ],
    [
        'Statistics',
        [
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
            [
                'statistics_summary',
                'Statistics Calculator',
                'Calculate mean, median, mode, spread, quartiles and outliers',
                '/api/v1/tools/statistics/summary',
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
        ],
    ],
    [
        'SVG optimizer',
        [
            [
                'svg_optimizer_optimize',
                'SVG optimizer',
                'Make an SVG smaller: round its numbers and take out what editors leave behind.',
                '/api/v1/tools/svg-optimizer/optimize',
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
                'xml_validate',
                'Validate',
                'Check that the XML is well-formed with one root element. Broken XML is still a 200: valid is false and error says where.',
                '/api/v1/tools/xml/validate',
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
            ['yaml_to_json', 'To JSON', 'The same data as JSON.', '/api/v1/tools/yaml/to-json'],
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
        ],
    ],
    [
        'SQL',
        [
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
                'sql_test_data',
                'Linked test data',
                'Fill the tables of a database with believable test rows that fit together: references point at rows that exist, keys and rules are kept, dates follow each other and totals add up. Reads CREATE TABLE statements, DBML and Mermaid ER diagrams, and writes SQL, CSV or JSON.',
                '/api/v1/tools/sql/test-data',
            ],
            [
                'sql_plan',
                'Query plan viewer',
                'Read the output of EXPLAIN from PostgreSQL, MySQL, MariaDB or SQLite as a tree of steps: the time or cost each step adds, the heaviest one, and what to try to make the query faster. The query isn’t run.',
                '/api/v1/tools/sql/plan',
            ],
            [
                'sql_compare',
                'Schema compare',
                'Compare two database schemas written as CREATE TABLE scripts (a is the schema you have, b the one you want): every added, removed and changed table, column, key, check, index, enum and view, how risky each change is, and the SQL that turns a into b and back.',
                '/api/v1/tools/sql/compare',
            ],
            [
                'sql_check',
                'SQL checker',
                'Find mistakes in SQL without running it: unclosed quotes and brackets, misspelled keywords, clauses in the wrong order, UPDATE or DELETE without WHERE, = NULL and more, each with its line and column. Table and column names aren’t checked.',
                '/api/v1/tools/sql/check',
            ],
            [
                'sql_in_clause',
                'SQL IN Clause Generator',
                'Build a quoted IN clause from lines, CSV, or a JSON array.',
                '/api/v1/tools/sql/in-clause',
            ],
            [
                'sql_insert',
                'SQL INSERT Generator',
                'Build batched INSERT statements from CSV or JSON for four SQL dialects.',
                '/api/v1/tools/sql/insert',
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
                'markdown_links',
                'Link extractor',
                'List links, images and references as tab-separated text.',
                '/api/v1/tools/markdown/links',
            ],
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
                'markdown_compare',
                'Compare',
                'Every line that differs between two Markdown texts (a and b), as a list and a unified diff.',
                '/api/v1/tools/markdown/compare',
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
        ],
    ],
    [
        'URL',
        [
            [
                'url_encoder_encode',
                'Encode',
                'Percent-encode text: one query value (also encodes / ? & =) or a whole address (keeps them).',
                '/api/v1/tools/url-encoder/encode',
            ],
            [
                'url_encoder_decode',
                'Decode',
                'Percent-encoded text back into plain text. A broken %-code is a 422.',
                '/api/v1/tools/url-encoder/decode',
            ],
            [
                'url_encoder_parse',
                'URL Parser',
                'Inspect a URL and its protocol, host, path, query and fragment.',
                '/api/v1/tools/url-encoder/parse',
            ],
            [
                'url_encoder_clean',
                'URL cleaner',
                'Strip tracking parameters (utm_, fbclid, gclid and others) from links, one link per line.',
                '/api/v1/tools/url-encoder/clean',
            ],
            [
                'url_encoder_clean_utm',
                'UTM Cleaner',
                'Remove UTM campaign parameters while keeping other parameters.',
                '/api/v1/tools/url-encoder/clean-utm',
            ],
            [
                'url_encoder_query_parse',
                'Query String Parser',
                'Decode a query string or URL into ordered key-value pairs.',
                '/api/v1/tools/url-encoder/query-parse',
            ],
            [
                'url_encoder_github',
                'GitHub URL parser',
                'Read a GitHub link into owner, repository, branch, path and lines, and give its raw, clone and ZIP links.',
                '/api/v1/tools/url-encoder/github',
            ],
            [
                'url_encoder_query_build',
                'Query String Builder',
                'Encode repeated or blank parameters using one key=value per line.',
                '/api/v1/tools/url-encoder/query-build',
            ],
            [
                'url_encoder_utm_build',
                'UTM link builder',
                'Add UTM campaign parameters to a link, replacing any it already has.',
                '/api/v1/tools/url-encoder/utm-build',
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
                'unicode_inspect',
                'Inspect text',
                'Every character of the text, one by one: its name, category, block and codes.',
                '/api/v1/tools/unicode/inspect',
            ],
            [
                'unicode_lookup',
                'Lookup',
                'Find characters by name ("arrow"), by the character itself, or by code (U+2192), with their HTML, CSS, JavaScript and UTF-8 codes. Leave input out for the common ones.',
                '/api/v1/tools/unicode/lookup',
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
                'password_hash',
                'Password hash generator',
                'Hash a password with bcrypt, Argon2id or scrypt and a fresh random salt, write an htpasswd line, or check a password against a stored hash.',
                '/api/v1/tools/password/hash',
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
        ],
    ],
    [
        'SSH & RSA keys',
        [
            [
                'rsa_key_key_pair',
                'Key pair',
                'Generate Ed25519, RSA or ECDSA keys as PEM, JWK and OpenSSH',
                '/api/v1/tools/rsa-key/key-pair',
            ],
            [
                'rsa_key_ssh',
                'SSH',
                'A new SSH key pair: the OpenSSH public key line, the private key (OpenSSH, or PKCS#8 PEM) and the SHA256 fingerprint ssh-keygen -l shows. Made for this call and not kept; the private key has no passphrase (add one with ssh-keygen -p).',
                '/api/v1/tools/rsa-key/ssh',
            ],
            [
                'rsa_key_generate',
                'Generate',
                'A new RSA key pair (public SPKI, private PKCS#8) with the public key’s SHA-256 fingerprint. Made for this call and not kept: store the private key safely.',
                '/api/v1/tools/rsa-key/generate',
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
                'ids_mock',
                'Mock JSON generator',
                'Made-up records with the fields you name, as JSON, CSV or SQL. Field types: id, uuid, city, country, createdAt, active, firstName, lastName, fullName, username, email, phone, birthDate, age, jobTitle, company, website, street, postcode, ip, product, price, stock, sku, status, total.',
                '/api/v1/tools/ids/mock',
            ],
            [
                'ids_nanoid',
                'Nano ID',
                'New Nano IDs of the length and alphabet you choose.',
                '/api/v1/tools/ids/nanoid',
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
            [
                'curl_convert',
                'Convert',
                'Convert a POSIX or Windows CMD cURL command to fetch, axios, Node.js, Python, Go, PHP, Rust, HTTPie or PowerShell.',
                '/api/v1/tools/curl/convert',
            ],
        ],
    ],
    [
        'Webhook inbox',
        [
            [
                'webhook_requests',
                'Requests',
                'The requests an inbox has caught, newest first: method, path, query, headers, body (first 64 KB), sender and time.',
                '/api/v1/tools/webhook/requests',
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
                'robots_fetch',
                'Fetch and test',
                'Fetch a site’s /robots.txt and test a URL against it, as Test robots.txt does. A 4xx answer means “no rules” to crawlers; a 5xx answer means “crawl nothing”: statusMeaning says so.',
                '/api/v1/tools/robots/fetch',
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
        ],
    ],
    [
        'IP tools',
        [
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
            [
                'ip_ipv6',
                'IPv6 calculator',
                'Compress, expand and analyze an IPv6 address, with its network, range, type and reverse DNS name.',
                '/api/v1/tools/ip/ipv6',
            ],
            [
                'ip_analyze',
                'Analyze',
                'What kind of address it is (public, private, carrier-grade NAT, loopback…) and every way to write it, IPv4 or IPv6.',
                '/api/v1/tools/ip/analyze',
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
        ],
    ],
    [
        'RSS',
        [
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
                'regex_replace',
                'Find & replace',
                'Find a pattern in the text (a regular expression, or plain text with literal) and replace every match, or delete them. Match case and Whole words narrow what counts as a match.',
                '/api/v1/tools/regex/replace',
            ],
            [
                'regex_escape',
                'Escape',
                'Text to a pattern that matches it exactly (every . * + ? $ ( ) [ ] { } | \\ ^ gets a backslash), as a pattern, a JavaScript literal and a string; or a pattern back to its text.',
                '/api/v1/tools/regex/escape',
            ],
            [
                'regex_test',
                'Test',
                'Every match of a JavaScript pattern in your text, with where it is and its groups, and the text with a replacement when you send one. Up to 10,000 matches.',
                '/api/v1/tools/regex/test',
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
            [
                'regex_patterns',
                'Regex Patterns',
                'Search ready-to-use patterns and copy their source.',
                '/api/v1/tools/regex/patterns',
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
        ],
    ],
    [
        'Text tools',
        [
            [
                'text_case',
                'Change case',
                'Each line in another case: words are found across spaces, punctuation and camelCase humps, so a list stays a list.',
                '/api/v1/tools/text/case',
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
                'text_slug',
                'Slug generator',
                'Turn text into URL-safe slugs',
                '/api/v1/tools/text/slug',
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
            [
                'text_clean',
                'Clean up',
                'Tidy text with the steps you list, always run in this order: trim-lines, spaces, empty, duplicates, numbers, tags, quotes, sort.',
                '/api/v1/tools/text/clean',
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
                'Sort alphabetically, naturally, by number or by length',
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
                'text_add_line_numbers',
                'Add line numbers',
                'Prefix every line with its number',
                '/api/v1/tools/text/add-line-numbers',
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
                'text_whitespace',
                'Whitespace visualizer',
                'Reveal tabs, spaces, line breaks and invisible characters',
                '/api/v1/tools/text/whitespace',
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
                'text_diff',
                'Compare',
                'Every line that differs between two texts (a and b), as a list and a unified diff.',
                '/api/v1/tools/text/diff',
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
                'project_files_conventional_commit',
                'Conventional Commit Builder',
                'Build a commit message with a type, scope and breaking-change notes.',
                '/api/v1/tools/project-files/conventional-commit',
            ],
            [
                'project_files_git_commands',
                'Git command reference',
                'Look up git commands by what you want to do, such as undoing the last commit, renaming a branch or finding a lost commit, with how to undo each one.',
                '/api/v1/tools/project-files/git-commands',
            ],
        ],
    ],
    [
        'Docker run → compose',
        [
            [
                'docker_run_to_compose',
                'Docker run → compose',
                'Turn a docker run command into a Compose file service; options with no equivalent are named.',
                '/api/v1/tools/docker/run-to-compose',
            ],
            [
                'docker_check',
                'Docker checker',
                'Find mistakes in a Compose file, a Dockerfile and a .env file without running them: services that wait for each other, ports used twice, missing names, passwords in plain sight, containers running as root and more, each with its line.',
                '/api/v1/tools/docker/check',
            ],
        ],
    ],
    [
        'MessagePack, CBOR & Protobuf',
        [
            [
                'binary_decode',
                'MessagePack, CBOR & Protobuf',
                'Decode MessagePack, CBOR or Protobuf bytes, given as hex or Base64, into readable JSON.',
                '/api/v1/tools/binary/decode',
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
                'timestamp_difference',
                'Date difference',
                'Count the days, weeks, months and business days between two dates.',
                '/api/v1/tools/timestamp/difference',
            ],
            [
                'timestamp_add',
                'Add to a date',
                'A date plus or minus days, weeks, months, years or business days. Months keep the day or fall back to the month’s last day (January 31 + 1 month is February 28); business days skip weekends and the holidays you send.',
                '/api/v1/tools/timestamp/add',
            ],
            [
                'timestamp_unix',
                'Unix Timestamp',
                'The Unix time now, or a timestamp or date you send, in seconds to nanoseconds, with its week, day of the year and the time in several cities.',
                '/api/v1/tools/timestamp/unix',
            ],
            [
                'timestamp_iso',
                'ISO 8601 Formatter',
                'A date and time in a zone, written in every ISO 8601 form, and as RFC 2822, HTTP and Unix time.',
                '/api/v1/tools/timestamp/iso',
            ],
        ],
    ],
    [
        'Units',
        [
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
                'Convert speed between kilometers per hour, miles per hour, meters per second and knots.',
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
            [
                'units_data',
                'Data size',
                'A data size in every unit, decimal (1 KB = 1,000 bytes) or binary (1 KiB = 1,024 bytes).',
                '/api/v1/tools/units/data',
            ],
            [
                'units_timezone',
                'Timezone',
                'A date and time in one zone, in another (and in the popular zones), with the day it is there.',
                '/api/v1/tools/units/timezone',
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
            [
                'math_tools_proportion',
                'Proportion Calculator',
                'Solve a : b = c : x.',
                '/api/v1/tools/math-tools/proportion',
            ],
            [
                'math_tools_scientific_pro',
                'Scientific Calculator Pro',
                'Evaluate expressions with hyperbolic, reciprocal and number functions, in degrees, radians or gradians, as fixed, scientific or engineering notation.',
                '/api/v1/tools/math-tools/scientific-pro',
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
                'money_tools_split_bill',
                'Split Bill Calculator',
                'Split a bill and tip evenly between people.',
                '/api/v1/tools/money-tools/split-bill',
            ],
            [
                'money_tools_salary',
                'Hourly ↔ Annual Salary',
                'Convert hourly, daily, weekly, two-weekly, monthly and annual pay.',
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
            [
                'money_tools_simple_interest',
                'Simple Interest',
                'Calculate interest without compounding.',
                '/api/v1/tools/money-tools/simple-interest',
            ],
            [
                'money_tools_sales_tax',
                'VAT / GST / Sales Tax',
                'Add tax or extract it from a tax-inclusive price.',
                '/api/v1/tools/money-tools/sales-tax',
            ],
            [
                'money_tools_mortgage',
                'Mortgage Calculator',
                'Estimate payments, taxes, insurance, and principal and interest over time.',
                '/api/v1/tools/money-tools/mortgage',
            ],
        ],
    ],
    [
        'Everyday utilities',
        [
            [
                'daily_tools_time',
                'Time calculator',
                'Add or subtract two durations in hours, minutes and seconds.',
                '/api/v1/tools/daily-tools/time',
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
            [
                'daily_tools_amount_words',
                'Amount in Words (check writer)',
                'Write amounts in English with currency units.',
                '/api/v1/tools/daily-tools/amount-words',
            ],
            [
                'daily_tools_life_countdown',
                'Life countdown',
                'Count down the days you may have left, from UN life expectancy or your own estimate.',
                '/api/v1/tools/daily-tools/life-countdown',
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
                'Project monthly revenue from sales, or recurring revenue from subscriptions with churn.',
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
                'Calculate return on ad spend as a ratio and percentage, with the break-even point for your margin.',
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
            [
                'business_calculators_vesting',
                'Vesting schedule',
                'See how many shares have vested, what vests next and every date until the end.',
                '/api/v1/tools/business-calculators/vesting',
            ],
            [
                'business_calculators_funding_round',
                'Funding round calculator',
                'See what is left of your stake after each funding round, and what it is worth.',
                '/api/v1/tools/business-calculators/funding-round',
            ],
            [
                'business_calculators_runway',
                'Runway calculator',
                'See when the cash runs out, whether growth gets you to profit first, and how much to raise.',
                '/api/v1/tools/business-calculators/runway',
            ],
            [
                'business_calculators_unit_economics',
                'Unit economics calculator',
                'See whether a customer earns back what it cost to win them, and how fast.',
                '/api/v1/tools/business-calculators/unit-economics',
            ],
            [
                'business_calculators_cap_table',
                'Cap table calculator',
                'See who owns what after SAFEs, notes and a funding round, and what each owner gets in a sale.',
                '/api/v1/tools/business-calculators/cap-table',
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
        ],
    ],
    [
        'Developer',
        [
            [
                'kubernetes_check',
                'Kubernetes checker',
                'Find mistakes in Kubernetes YAML without a cluster: wrong settings, removed API versions, labels and ports that don’t match, unsafe containers and more, each with its line. Also lists CPU and memory, what belongs to what, and what changed since an earlier version.',
                '/api/v1/tools/kubernetes/check',
            ],
            [
                'form_builder_build',
                'Form builder',
                'Build a web form from a list of fields, as an HTML page, a React component checked with Zod, or a JSON Schema.',
                '/api/v1/tools/form-builder/build',
            ],
            [
                'webhook_signature_check',
                'Webhook signature checker',
                'Check the signature of a webhook from Stripe, GitHub, Slack, Shopify or a Standard Webhooks (Svix) sender, with the likely cause when it doesn’t match, or sign a test request and get its headers and a cURL command.',
                '/api/v1/tools/webhook-signature/check',
            ],
        ],
    ],
    [
        'Data',
        [
            [
                'csv_to_json',
                'CSV to JSON',
                'Turn CSV into a JSON list of objects; columns that hold only numbers or true/false keep that type.',
                '/api/v1/tools/csv/to-json',
            ],
            [
                'csv_from_tsv',
                'TSV to CSV',
                'Turn tab-separated rows, such as cells copied from a spreadsheet, into CSV.',
                '/api/v1/tools/csv/from-tsv',
            ],
            [
                'csv_to_tsv',
                'CSV to TSV',
                'Turn CSV into tab-separated rows you can paste into a spreadsheet.',
                '/api/v1/tools/csv/to-tsv',
            ],
            [
                'csv_delimiter',
                'CSV delimiter converter',
                'Change what separates the values in a CSV, and quote only where it is needed.',
                '/api/v1/tools/csv/delimiter',
            ],
            [
                'csv_to_sql',
                'CSV to SQL INSERT',
                'Turn CSV rows into SQL INSERT statements, quoted for your database.',
                '/api/v1/tools/csv/to-sql',
            ],
            [
                'csv_to_parquet',
                'CSV to Parquet',
                'Turn CSV or a JSON list of objects into a Parquet file with typed columns: whole numbers, decimals, true/false, dates, times and text.',
                '/api/v1/tools/csv/to-parquet',
            ],
            [
                'csv_studio',
                'CSV studio',
                'Clean, sort, filter, profile and chart a CSV in one place.',
                '/api/v1/tools/csv/studio',
            ],
            [
                'csv_view',
                'CSV viewer',
                'Open a CSV or TSV as a table you can search.',
                '/api/v1/tools/csv/view',
            ],
            [
                'csv_analyze',
                'CSV analyzer',
                'Profile each column of a CSV: its type, how much is filled, unique values, lowest and highest, and for numbers the mean, standard deviation and outliers.',
                '/api/v1/tools/csv/analyze',
            ],
            [
                'csv_clean',
                'CSV cleaner',
                'Tidy a CSV: trim spaces, drop empty and repeated rows, rename, normalize and split.',
                '/api/v1/tools/csv/clean',
            ],
            [
                'csv_chart',
                'CSV charts',
                'Draw a bar, line, histogram, scatter or pie chart from CSV columns, as SVG.',
                '/api/v1/tools/csv/chart',
            ],
            [
                'csv_duplicates',
                'Duplicate row finder',
                'Find rows of a CSV that repeat an earlier row, or get the CSV without them.',
                '/api/v1/tools/csv/duplicates',
            ],
            [
                'csv_missing',
                'Missing value analyzer',
                'Count the missing values in each column of a CSV and name their lines.',
                '/api/v1/tools/csv/missing',
            ],
            [
                'csv_split_column',
                'CSV column splitter',
                'Split one column of a CSV into several, at a space, a comma or any text.',
                '/api/v1/tools/csv/split-column',
            ],
            [
                'csv_merge_columns',
                'CSV column merger',
                'Join two or more columns of a CSV into one.',
                '/api/v1/tools/csv/merge-columns',
            ],
            [
                'csv_sort_filter',
                'Sort & filter data',
                'Sort a CSV by a column and keep only the rows that match.',
                '/api/v1/tools/csv/sort-filter',
            ],
            [
                'csv_validate',
                'CSV validator',
                'Check a CSV: rows of the wrong length, open quotes, repeated or empty column names, and values of the wrong type.',
                '/api/v1/tools/csv/validate',
            ],
            [
                'csv_chart_config',
                'Chart generator',
                'Turn a table into a chart as a Chart.js config: bar, line, area, pie, doughnut, radar, polar area, scatter or bubble.',
                '/api/v1/tools/csv/chart-config',
            ],
            [
                'csv_combine',
                'Combine tables',
                'Bring two to twelve CSV tables together: stack their rows, join columns by a key like VLOOKUP, fill empty cells, update values, match names spelled differently, or find rows in all of them.',
                '/api/v1/tools/csv/combine',
            ],
            [
                'csv_compare',
                'Compare tables',
                'Compare two CSV tables row by row by a key column, whatever their order: changed cells with the old and new value, and added and removed rows. Numbers can differ by a tolerance.',
                '/api/v1/tools/csv/compare',
            ],
            [
                'csv_pivot',
                'Pivot table',
                'Summarize a CSV: sum, count, average, median, lowest or highest by one or more columns, spread a column across the top like a pivot table, count values, or turn columns back into rows.',
                '/api/v1/tools/csv/pivot',
            ],
        ],
    ],
    [
        'Business',
        [
            [
                'resume_build',
                'Resume builder',
                'Write a resume or CV in one of 26 templates and get it as a PDF, a Word file or plain text.',
                '/api/v1/tools/resume/build',
            ],
        ],
    ],
];
export const MCP_TOTAL = MCP_GROUPS.reduce((total, [, tools]) => total + tools.length, 0);
export const MCP_GROUP_COUNT = MCP_GROUPS.length;
