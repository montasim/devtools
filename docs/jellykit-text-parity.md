# JellyKit text tools in DevTools

This maps all 69 entries in the [JellyKit Text catalog](https://jellykit.site/text/) to their DevTools routes. Individual case conversions and line actions open as tasks in Text tools. Styled Unicode text generators share Fancy text.

| JellyKit entry              | DevTools route                 | Coverage                                                              |
| --------------------------- | ------------------------------ | --------------------------------------------------------------------- |
| Markdown Editor             | `/tools/markdown/preview`      | Existing                                                              |
| Markdown Preview            | `/tools/markdown/preview`      | Existing, with full-screen preview                                    |
| LaTeX Editor                | `/tools/latex`                 | Added                                                                 |
| Text Cleaner                | `/tools/text/clean`            | Existing                                                              |
| Text Analyzer               | `/tools/text/analyze`          | Added                                                                 |
| Word Counter                | `/tools/text/word-count`       | Added                                                                 |
| Character Counter           | `/tools/text/character-count`  | Added                                                                 |
| Reading Time                | `/tools/text/reading-time`     | Added                                                                 |
| Remove Duplicate Lines      | `/tools/text/duplicate-lines`  | Exposed existing cleanup as a task                                    |
| Sort Lines                  | `/tools/text/sort-lines`       | Expanded natural sort with alphabetical, length, and descending order |
| Reverse Lines               | `/tools/text/reverse-lines`    | Added                                                                 |
| Remove Empty Lines          | `/tools/text/empty-lines`      | Exposed existing cleanup as a task                                    |
| Extract URLs                | `/tools/text/extract-urls`     | Added                                                                 |
| Extract Emails              | `/tools/text/extract-emails`   | Added                                                                 |
| Extract Hashtags            | `/tools/text/extract-hashtags` | Added                                                                 |
| Extract Mentions            | `/tools/text/extract-mentions` | Added                                                                 |
| Case Converter              | `/tools/text/case`             | Existing                                                              |
| camelCase                   | `/tools/text/camel-case`       | Exposed existing case conversion as a task                            |
| PascalCase                  | `/tools/text/pascal-case`      | Exposed existing case conversion as a task                            |
| snake_case                  | `/tools/text/snake-case`       | Exposed existing case conversion as a task                            |
| kebab-case                  | `/tools/text/kebab-case`       | Exposed existing case conversion as a task                            |
| Slug Generator              | `/tools/text/slug`             | Exposed existing URL slug conversion as a task                        |
| Lorem Ipsum                 | `/tools/lorem/generate`        | Existing                                                              |
| Text Diff                   | `/tools/text/diff`             | Existing                                                              |
| Find & Replace              | `/tools/regex/test`            | Expanded to support literal search and deleting matches               |
| Line Numbers                | `/tools/text/add-line-numbers` | Added numbering; removal at `/tools/text/remove-line-numbers`         |
| Whitespace Visualizer       | `/tools/text/whitespace`       | Added                                                                 |
| Markdown to HTML            | `/tools/markdown/to-html`      | Expanded existing conversion to sanitize HTML                         |
| HTML to Markdown            | `/tools/markdown/from-html`    | Added                                                                 |
| Markdown TOC Generator      | `/tools/markdown/toc`          | Added                                                                 |
| Markdown Link Extractor     | `/tools/markdown/links`        | Added                                                                 |
| Markdown Formatter          | `/tools/markdown/format`       | Added                                                                 |
| Duplicate Word Finder       | `/tools/text/duplicate-words`  | Added                                                                 |
| Repeated Phrase Finder      | `/tools/text/repeated-phrases` | Added                                                                 |
| Shuffle Lines               | `/tools/text/shuffle-lines`    | Added                                                                 |
| Trim Whitespace             | `/tools/text/trim-whitespace`  | Exposed existing cleanup as a task                                    |
| Remove Extra Spaces         | `/tools/text/extra-spaces`     | Exposed existing cleanup as a task                                    |
| Strip HTML Tags             | `/tools/text/strip-tags`       | Exposed existing cleanup as a task                                    |
| Smart Quotes to Straight    | `/tools/text/straight-quotes`  | Exposed existing cleanup as a task                                    |
| Extract Numbers             | `/tools/text/extract-numbers`  | Added                                                                 |
| Extract Phone Numbers       | `/tools/text/extract-phones`   | Added                                                                 |
| CONSTANT_CASE               | `/tools/text/constant-case`    | Exposed existing case conversion as a task                            |
| dot.case                    | `/tools/text/dot-case`         | Exposed existing case conversion as a task                            |
| path/case                   | `/tools/text/path-case`        | Added                                                                 |
| lowercase                   | `/tools/text/lowercase`        | Exposed existing case conversion as a task                            |
| UPPERCASE                   | `/tools/text/uppercase`        | Exposed existing case conversion as a task                            |
| Title Case                  | `/tools/text/title-case`       | Exposed existing case conversion as a task                            |
| Sentence case               | `/tools/text/sentence-case`    | Exposed existing case conversion as a task                            |
| Sentence Counter            | `/tools/text/sentence-count`   | Added                                                                 |
| Paragraph Counter           | `/tools/text/paragraph-count`  | Added                                                                 |
| Line Counter                | `/tools/text/line-count`       | Added                                                                 |
| Markdown Diff               | `/tools/markdown/compare`      | Existing                                                              |
| Fancy Text Generator        | `/tools/fancy-text/generate`   | Existing                                                              |
| Bold Text Generator         | `/tools/fancy-text/generate`   | Existing Bold style                                                   |
| Italic Text Generator       | `/tools/fancy-text/generate`   | Existing Italic style                                                 |
| Cursive Text Generator      | `/tools/fancy-text/generate`   | Existing Script and Bold Script styles                                |
| Strikethrough Text          | `/tools/fancy-text/generate`   | Existing Strikethrough style                                          |
| Upside Down Text            | `/tools/fancy-text/generate`   | Existing Upside Down style                                            |
| Small Caps Text             | `/tools/fancy-text/generate`   | Existing Small Caps style                                             |
| Bubble Text                 | `/tools/fancy-text/generate`   | Existing Circled and Squared styles                                   |
| Fancy Text to Plain Text    | `/tools/fancy-text/decode`     | Existing                                                              |
| Image to ASCII Art          | `/tools/image/to-ascii`        | Added                                                                 |
| PDF to Text                 | `/tools/pdf/to-text`           | Added                                                                 |
| Text to PDF                 | `/tools/text/to-pdf`           | Added with direct PDF download and browser print                      |
| Markdown to PDF             | `/tools/markdown/to-pdf`       | Added with browser print                                              |
| Unicode Character Inspector | `/tools/unicode/inspect`       | Existing                                                              |
| Text Redactor               | `/tools/redactor/redact`       | Expanded existing redaction to match supplied names                   |
| Encrypt Text                | `/tools/encrypt/encrypt`       | Existing AES encryption                                               |
| Decrypt Text                | `/tools/encrypt/decrypt`       | Existing AES decryption                                               |

Text to PDF downloads a paginated PDF for characters supported by the bundled standard PDF font. For other scripts and for styled Markdown, use the browser’s print dialog. PDF to Text extracts a PDF’s existing text layer. LaTeX uses pdfLaTeX and XeLaTeX in a browser worker. Its runtime and packages download on demand. The editor supports command completion, supporting files, local projects and ZIP import and export. Encryption uses DevTools’ existing AES formats.
