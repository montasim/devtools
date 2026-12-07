# JellyKit Developer coverage

This audit maps the 134 entries in the [JellyKit Developer catalog](https://jellykit.site/developer/). DevTools already covered 101 entries. This change adds 33 dedicated tasks to the related workspaces.

| JellyKit entry              | DevTools route                             | Coverage                                                                       |
| --------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------ |
| Regex Tester                | `/tools/regex/test`                        | Existing                                                                       |
| Regex Patterns              | `/tools/regex/patterns`                    | Added                                                                          |
| Diff Checker                | `/tools/text/diff`                         | Existing · Text and code compare here. JSON Compare provides structured diffs. |
| JWT Decoder                 | `/tools/jwt/decode`                        | Existing                                                                       |
| Base64 Encoder              | `/tools/base64/encode`                     | Existing · From file is available in the Base64 workspace.                     |
| Base64 Decoder              | `/tools/base64/decode`                     | Existing · To file is available in the Base64 workspace.                       |
| URL Encoder                 | `/tools/url-encode/encode`                 | Existing                                                                       |
| URL Decoder                 | `/tools/url-encode/decode`                 | Existing                                                                       |
| HTML Encoder                | `/tools/html-entity/encode`                | Existing                                                                       |
| HTML Decoder                | `/tools/html-entity/decode`                | Existing                                                                       |
| Hash Generator              | `/tools/hash/generate`                     | Existing · The HMAC task is in the same workspace.                             |
| UUID Generator              | `/tools/ids/uuid`                          | Existing                                                                       |
| Nano ID Generator           | `/tools/ids/nanoid`                        | Existing                                                                       |
| Timestamp Converter         | `/tools/timestamp/convert`                 | Existing                                                                       |
| SQL Formatter               | `/tools/sql/format`                        | Existing                                                                       |
| SQL Minifier                | `/tools/sql/minify`                        | Existing                                                                       |
| YAML Formatter              | `/tools/yaml/format`                       | Existing                                                                       |
| YAML ⇄ JSON                 | `/tools/yaml/to-json`                      | Existing · From JSON is available in the YAML workspace.                       |
| XML Formatter               | `/tools/xml/format`                        | Existing                                                                       |
| XML Validator               | `/tools/xml/validate`                      | Existing                                                                       |
| Cron Expression Helper      | `/tools/cron/build`                        | Existing                                                                       |
| HTTP Status Codes           | `/tools/http-status`                       | Existing                                                                       |
| MIME Type Lookup            | `/tools/mime-types`                        | Existing                                                                       |
| User-Agent Inspector        | `/tools/user-agent/analyze`                | Existing                                                                       |
| Browser Info                | `/tools/developer-reference/browser`       | Added                                                                          |
| Keyboard Inspector          | `/tools/developer-reference/keyboard`      | Added                                                                          |
| Hex Encoder                 | `/tools/text-bytes/hex-encode`             | Added                                                                          |
| Hex Decoder                 | `/tools/text-bytes/hex-decode`             | Added                                                                          |
| Text ⇄ Binary               | `/tools/text-bytes/binary`                 | Added                                                                          |
| Text ⇄ ASCII Codes          | `/tools/text-bytes/ascii`                  | Added                                                                          |
| Text ⇄ Octal                | `/tools/text-bytes/octal`                  | Added                                                                          |
| Unicode Escape Converter    | `/tools/text-bytes/unicode-escape`         | Added                                                                          |
| Text ⇄ Unicode Code Points  | `/tools/text-bytes/code-points`            | Added                                                                          |
| Base32 Encode / Decode      | `/tools/text-bytes/base32`                 | Added                                                                          |
| ROT13                       | `/tools/text-bytes/rot13`                  | Added                                                                          |
| Morse Code Translator       | `/tools/text-bytes/morse`                  | Added                                                                          |
| Unicode Character Inspector | `/tools/unicode/inspect`                   | Existing                                                                       |
| JSON Minifier               | `/tools/json/minify`                       | Existing                                                                       |
| JSON Sort Keys              | `/tools/json/sort-keys`                    | Existing                                                                       |
| JSON Flatten                | `/tools/json/flatten`                      | Existing                                                                       |
| JSON Unflatten              | `/tools/json/unflatten`                    | Existing                                                                       |
| JSON Escape                 | `/tools/json/escape`                       | Existing                                                                       |
| JSON Unescape               | `/tools/json/unescape`                     | Existing                                                                       |
| JSONPath Tester             | `/tools/json/query`                        | Existing                                                                       |
| JSON to TypeScript          | `/tools/json/typescript`                   | Existing                                                                       |
| URL Parser                  | `/tools/url-encode/parse`                  | Added                                                                          |
| URL Cleaner                 | `/tools/social/url-cleaner`                | Existing                                                                       |
| UTM Cleaner                 | `/tools/url-encode/clean-utm`              | Added                                                                          |
| Query String Builder        | `/tools/url-encode/query-build`            | Added                                                                          |
| Query String Parser         | `/tools/url-encode/query-parse`            | Added                                                                          |
| UTM Link Builder            | `/tools/social/utm`                        | Existing                                                                       |
| HTTP Client                 | `/tools/api-builder/request`               | Existing                                                                       |
| cURL Converter              | `/tools/curl/convert`                      | Existing                                                                       |
| cURL Generator              | `/tools/curl/generate`                     | Added                                                                          |
| fetch() Code Generator      | `/tools/curl/fetch`                        | Added                                                                          |
| Axios Code Generator        | `/tools/curl/axios`                        | Added                                                                          |
| HTTPie Command Generator    | `/tools/curl/httpie`                       | Added                                                                          |
| HTTP Headers Reference      | `/tools/http-headers/reference`            | Added                                                                          |
| Git Command Reference       | `/tools/project-files/git-reference`       | Added                                                                          |
| ASCII Table                 | `/tools/ascii-table`                       | Existing                                                                       |
| Gitignore Generator         | `/tools/project-files/gitignore`           | Existing                                                                       |
| Conventional Commit Builder | `/tools/project-files/conventional-commit` | Added                                                                          |
| Git Branch Name Generator   | `/tools/git-branch/generate`               | Existing                                                                       |
| SemVer Calculator           | `/tools/semver/check`                      | Existing                                                                       |
| SemVer Parser               | `/tools/semver/check`                      | Existing · The same task shows the version components.                         |
| GitHub URL Parser           | `/tools/project-files/github-url`          | Added                                                                          |
| CSV to SQL INSERT           | `/tools/csv/to-sql`                        | Existing                                                                       |
| JSON to SQL INSERT          | `/tools/json/to-sql`                       | Existing                                                                       |
| SQL INSERT Generator        | `/tools/sql/insert`                        | Added                                                                          |
| SQL IN Clause Generator     | `/tools/sql/in-clause`                     | Added                                                                          |
| Mock Data Generator         | `/tools/sample/generate`                   | Existing                                                                       |
| Mock JSON Generator         | `/tools/sample/mock-json`                  | Added                                                                          |
| Mock CSV Generator          | `/tools/sample/mock-csv`                   | Existing                                                                       |
| HTML Formatter              | `/tools/html/format`                       | Existing                                                                       |
| HTML Minifier               | `/tools/html/minify`                       | Existing                                                                       |
| CSS Formatter               | `/tools/css/format`                        | Existing                                                                       |
| CSS Minifier                | `/tools/css/minify`                        | Existing                                                                       |
| HTML / CSS / JS Playground  | `/tools/web-playground/live-editor`        | Existing                                                                       |
| CSS Playground              | `/tools/web-playground/live-editor`        | Existing                                                                       |
| JavaScript Playground       | `/tools/web-playground/run`                | Existing                                                                       |
| Regex Escape                | `/tools/regex/escape`                      | Existing                                                                       |
| Regex Splitter              | `/tools/regex/split`                       | Added                                                                          |
| Regex Match Extractor       | `/tools/regex/extract`                     | Added                                                                          |
| JWT Generator / Signer      | `/tools/jwt/sign`                          | Existing                                                                       |
| Subnet / CIDR Calculator    | `/tools/ip/cidr`                           | Existing                                                                       |
| Subnet Splitter             | `/tools/ip/split-subnet`                   | Added                                                                          |
| IP Range to CIDR            | `/tools/ip/range-to-cidr`                  | Added                                                                          |
| IPv6 Calculator             | `/tools/ip/cidr`                           | Existing · The calculator accepts both IPv4 and IPv6.                          |
| IP Address Converter        | `/tools/ip/convert`                        | Added                                                                          |
| chmod Calculator            | `/tools/chmod`                             | Existing                                                                       |
| Code to Image               | `/tools/design/code-image`                 | Existing                                                                       |
| Favicon Generator           | `/tools/image/favicon`                     | Existing · Letter and emoji favicon output is available in Design.             |
| App Icon Generator          | `/tools/image/app-icons`                   | Existing                                                                       |
| Sprite Sheet Generator      | `/tools/design/sprite-sheet`               | Existing                                                                       |
| Placeholder Image Generator | `/tools/design/placeholder`                | Existing                                                                       |
| Image to Base64             | `/tools/base64/from-file`                  | Existing                                                                       |
| HTML to PDF                 | `/tools/pdf/html-to-pdf`                   | Existing                                                                       |
| JSON Studio                 | `/tools/json/format`                       | Existing                                                                       |
| JSON Formatter              | `/tools/json/format`                       | Existing                                                                       |
| JSON Validator              | `/tools/json/validate`                     | Existing                                                                       |
| JSON Viewer                 | `/tools/json/tree`                         | Existing                                                                       |
| JSON Schema Generator       | `/tools/json/schema`                       | Existing                                                                       |
| JSON Diff                   | `/tools/json/compare`                      | Existing                                                                       |
| Unix Timestamp              | `/tools/timestamp/convert`                 | Existing                                                                       |
| camelCase                   | `/tools/text/camel-case`                   | Existing                                                                       |
| PascalCase                  | `/tools/text/pascal-case`                  | Existing                                                                       |
| snake_case                  | `/tools/text/snake-case`                   | Existing                                                                       |
| kebab-case                  | `/tools/text/kebab-case`                   | Existing                                                                       |
| Slug Generator              | `/tools/text/slug`                         | Existing                                                                       |
| Whitespace Visualizer       | `/tools/text/whitespace`                   | Existing                                                                       |
| CONSTANT_CASE               | `/tools/text/constant-case`                | Existing                                                                       |
| dot.case                    | `/tools/text/dot-case`                     | Existing                                                                       |
| path/case                   | `/tools/text/path-case`                    | Existing                                                                       |
| lowercase                   | `/tools/text/lowercase`                    | Existing                                                                       |
| UPPERCASE                   | `/tools/text/uppercase`                    | Existing                                                                       |
| Title Case                  | `/tools/text/title-case`                   | Existing                                                                       |
| Sentence case               | `/tools/text/sentence-case`                | Existing                                                                       |
| Color Picker                | `/tools/color/picker`                      | Existing                                                                       |
| Contrast Checker            | `/tools/design/contrast`                   | Existing                                                                       |
| CSS clamp() Generator       | `/tools/design/clamp`                      | Existing                                                                       |
| Hex Viewer                  | `/tools/file-inspector/hex`                | Existing                                                                       |
| px ⇄ rem / em Converter     | `/tools/css-units/convert`                 | Existing                                                                       |
| Viewport Unit Calculator    | `/tools/css-units/convert`                 | Existing                                                                       |
| 8px Grid Calculator         | `/tools/design/grid`                       | Existing                                                                       |
| Golden Ratio Calculator     | `/tools/design/golden-ratio`               | Existing                                                                       |
| Number Base Converter       | `/tools/number-base/convert`               | Existing                                                                       |
| Random String Generator     | `/tools/random-values/string`              | Existing                                                                       |
| Secret Key Generator        | `/tools/random-values/key`                 | Existing                                                                       |
| File Hash / Checksum        | `/tools/hash/file`                         | Existing                                                                       |
| 2FA Code Generator (TOTP)   | `/tools/totp/code`                         | Existing                                                                       |
| Key Pair Generator          | `/tools/rsa-key/key-pair`                  | Existing                                                                       |
| SSH Key Generator           | `/tools/rsa-key/ssh`                       | Existing                                                                       |
| RSA Key Generator           | `/tools/rsa-key/generate`                  | Existing                                                                       |
| Open Graph Image (1200×630) | `/tools/social/open-graph`                 | Existing                                                                       |

Text codecs convert UTF-8 bytes and preserve ordered or repeated query parameters. Browser and key inspection read local capabilities and focused key events. HTTP snippets generate text without sending requests, and credential-bearing snippets are excluded from Library and Share. The 31 deterministic tasks have REST endpoints. Regex Splitter and Match Extractor use a browser worker and time-limited server execution. Mock JSON supports common JSON Schema types, local references, enum, examples, and basic bounds. Regex-constrained fields can supply examples.

Reference data is based on [MDN’s HTTP headers reference](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers), the [Git reference](https://git-scm.com/docs), and [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/).
