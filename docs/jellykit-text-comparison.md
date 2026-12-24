# Text tools: DevTools vs Jellykit (functionality only)

Compared on 2026-12-19. All 69 Jellykit text tools (https://jellykit.site/text/) and our 65 text tools, plus the 5 we file under PDF, AI and Images. For each tool I recorded every setting, and typed the same sample text into both apps to compare the results. Our options come from the tools' own definitions. Theme and layout are out of scope: we keep ours.

## 1. Tool coverage

Every Jellykit text tool has a counterpart here. Nothing is missing at tool level.

| Jellykit                                                                                                    | Ours                                                                   |
| ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Bold, Italic, Cursive, Strikethrough, Upside down, Small caps and Bubble text generators (7 separate pages) | Styles inside **Fancy text generator**: we have 90+ styles to their 28 |
| Markdown preview                                                                                            | **Markdown editor** (preview beside the source)                        |
| LaTeX editor, PDF to text, Text to PDF, Markdown to PDF, Image to ASCII                                     | Same tools, filed under PDF, AI and Images                             |

We have 9 they don't: Group lines by meaning, Find similar lines, Key phrase extractor, Translator, Leet text, Text art, Token counter, Markdown to Word, Emoji.

One thing to consider: people search for "bold text generator", "cursive text" or "upside down text" by name. We could make ⌘K and the catalogue find those names and open Fancy text generator on that style, without adding seven tools.

## 2. Features they have and we don't

Most useful first.

| #   | Tool                                                         | Missing here                                                                                                                                 | Ours before                                                       | Now                                                                                                                                                          |
| --- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Case converter (and the 13 single-case tools)                | Every case shown at once, each with its own Copy. Train-Case and aLtErNaTiNg cases.                                                          | One case at a time, from a menu                                   | Done: "All cases" (the default) shows every case as a card with Copy; Train-Case and aLtErNaTiNg added                                                       |
| 2   | Extract URLs, emails, hashtags, mentions, numbers and phones | **Unique only** switch                                                                                                                       | Repeats are listed (2× the same URL)                              | Done: Unique only switch on all 6 extractors                                                                                                                 |
| 3   | Remove duplicate lines                                       | **Ignore case** option                                                                                                                       | No options                                                        | Done: Ignore case                                                                                                                                            |
| 4   | Text cleaner                                                 | Steps: remove URLs, remove emails, reverse lines, shuffle, sort Z→A, natural or by length, remove duplicates ignoring case                   | Trim, spaces, empty, duplicates, line numbers, tags, quotes, sort | Done: remove links, remove emails, duplicates ignoring case, Z to A, by length, reverse. Not added: shuffle (Shuffle lines is its own tool) and natural sort |
| 5   | Slug generator                                               | Separator (- _ .), maximum length, keep case, drop stop words (a, the, of…)                                                                  | No options                                                        | Done: separator, max length, lower case, drop small words                                                                                                    |
| 6   | Line numbers                                                 | Add **or remove** numbers, start at, separator, align numbers, skip empty lines                                                              | Adds "1. " only                                                   | Done: add or remove, start at, separator, align, skip empty lines                                                                                            |
| 7   | Markdown TOC generator                                       | Heading depth (H1–H2, H1–H3, all), numbered list                                                                                             | No options                                                        | Done: deepest level 1 to 6, numbered                                                                                                                         |
| 8   | Duplicate word finder                                        | Ignore common words, minimum word length                                                                                                     | No options (counts the "b" of `<b>`)                              | Done: ignore common words, shortest word; tags no longer counted                                                                                             |
| 9   | Whitespace visualizer                                        | **Remove invisible characters** and copy the cleaned text                                                                                    | Shows them only                                                   | Done: Remove invisible characters                                                                                                                            |
| 10  | Text diff, Markdown diff                                     | Swap sides, export a .patch file, JSON-aware comparison                                                                                      | Ignore whitespace or case                                         | Done: Swap and Compare as JSON. The .diff download already existed                                                                                           |
| 11  | Text to PDF, Markdown to PDF                                 | Letter or A4, font (sans, serif, mono), font size, margins, page numbers, title; Text, Markdown or HTML source; direct PDF download          | A4 through the browser's print dialog, no settings                | Done: paper, font, size, margins, page numbers, title, for the PDF and the print. Not added: a source picker (Markdown to PDF is the Markdown one)           |
| 12  | Text redactor                                                | A switch per kind (emails, phones, card numbers, IBANs, IP addresses, URLs, US SSNs); a third style that keeps the last 4 digits (•••• 4242) | One "Personal data" switch; mask or placeholder                   | Done: a switch per kind plus dates and full names; Last 4 style                                                                                              |
| 13  | Find & replace                                               | **Whole words** and **Match case** switches                                                                                                  | Regex flags (i, g…), Literal, Delete matches                      | Done: Match case, Whole words                                                                                                                                |
| 14  | Line counter                                                 | Longest line                                                                                                                                 | Lines, not empty                                                  | Done: longest line                                                                                                                                           |
| 15  | Encrypt text                                                 | Confirm password field                                                                                                                       | One password field                                                | Done: Confirm password                                                                                                                                       |
| 16  | Markdown editor                                              | Editor / Split / Preview switch, "Load remote images" switch, Copy HTML                                                                      | Source and preview side by side                                   | Done: Panes (editor, split, preview), Load remote images, Copy HTML                                                                                          |

The counters work differently by design. On Jellykit every counter page shows the full stats panel. Ours are focused, and Text analyzer has the full set: readability, grade level, most used words. Only #14 is a real gap.

## 3. Problems in ours found while comparing

All four are fixed: one sentence rule for the status bar and the tools, a phone pattern that takes 7 to 15 digits, title case that keeps small words lower except first and last and leaves links alone, and tags removed before counting words.

| Problem                                   | Where                                            | What happens                                                                                              |
| ----------------------------------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| Sentence counts disagree on the same page | Status bar vs Text analyzer and Sentence counter | The same text shows "4 sentences" in the status bar and "5" in the result                                 |
| A phone number is missed                  | Extract phone numbers                            | "+1 555 0100" isn't found. The pattern needs more digits than a 7-digit local number with a country code. |
| Title case is inconsistent                | Title case, Case converter                       | "Second Line **With** … Quotes **and**": "with" is capitalised while "and" and "or" stay lower            |
| Tag letters are counted                   | Duplicate word finder                            | `<b>tags</b>` makes "b" a repeated word                                                                   |

Not a bug: word counts differ (ours 28, theirs 36 for the same text). We count a URL or email as one word; they split it into parts. Ours is closer to what people expect.

## 4. Where we're ahead (keep)

- **Lorem ipsum:** lists, Markdown output and a seed.
- **Fancy text:** 90+ styles, and a separate Fancy-to-plain tool that recognises styles.
- **Find & replace:** regex flags and delete matches.
- **Sort lines:** descending order.
- **Encrypt text:** GCM, CBC, CTR and OpenSSL ciphers.
- **Text analyzer:** readability and grade level.
- **AI tools and Token counter.**
- **Save, Share, My library, the REST API and Work with AI** on every tool.
