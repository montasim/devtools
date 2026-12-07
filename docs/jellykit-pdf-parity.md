# JellyKit PDF coverage

The [JellyKit PDF catalogue](https://jellykit.site/pdf/) has 62 entries. DevTools maps 15 to existing workflows and adds 47 dedicated tasks.

| JellyKit entry              | DevTools route                 | Coverage                |
| --------------------------- | ------------------------------ | ----------------------- |
| Images to PDF               | `/tools/pdf/images-to-pdf`     | Added                   |
| PDF Editor                  | `/tools/pdf/editor`            | Added                   |
| PDF Studio                  | `/tools/pdf/studio`            | Added                   |
| PDF Viewer                  | `/tools/pdf/viewer`            | Added                   |
| Compress PDF                | `/tools/pdf/compress`          | Added                   |
| Merge PDF                   | `/tools/pdf/merge`             | Added                   |
| Split PDF                   | `/tools/pdf/split`             | Added                   |
| Extract Pages               | `/tools/pdf/extract-pages`     | Added                   |
| Delete Pages                | `/tools/pdf/delete-pages`      | Added                   |
| Reorder Pages               | `/tools/pdf/pages`             | Existing page organizer |
| Rotate Pages                | `/tools/pdf/pages`             | Existing page organizer |
| Duplicate Pages             | `/tools/pdf/duplicate-pages`   | Added                   |
| Reverse Pages               | `/tools/pdf/reverse-pages`     | Added                   |
| Page Organizer              | `/tools/pdf/pages`             | Existing page organizer |
| PDF Annotator               | `/tools/pdf/annotator`         | Added                   |
| Sign PDF                    | `/tools/pdf/sign`              | Added                   |
| PDF to Images               | `/tools/pdf/pages`             | Existing page organizer |
| PDF to Text                 | `/tools/pdf/to-text`           | Existing                |
| PDF Metadata                | `/tools/pdf/metadata-info`     | Added                   |
| Remove PDF Metadata         | `/tools/pdf/remove-metadata`   | Existing                |
| PDF Size Analyzer           | `/tools/pdf/size-analyzer`     | Added                   |
| Add Watermark               | `/tools/pdf/watermark`         | Added                   |
| Add Page Numbers            | `/tools/pdf/page-numbers`      | Added                   |
| Extract PDF Images          | `/tools/pdf/extract-images`    | Existing                |
| PDF Screenshot              | `/tools/pdf/screenshot`        | Added                   |
| Remove Pages by Range       | `/tools/pdf/remove-range`      | Added                   |
| Compare PDFs                | `/tools/pdf/compare`           | Added                   |
| Redact PDF (secure)         | `/tools/pdf/redact`            | Existing                |
| PDF Header & Footer         | `/tools/pdf/header-footer`     | Added                   |
| Add Date to PDF             | `/tools/pdf/add-date`          | Added                   |
| Bates Numbering             | `/tools/pdf/bates`             | Added                   |
| Flatten PDF Form            | `/tools/pdf/flatten-form`      | Added                   |
| PDF Structure Inspector     | `/tools/pdf/structure`         | Added                   |
| PDF Page Counter            | `/tools/pdf/page-count`        | Added                   |
| PDF Page Size & Orientation | `/tools/pdf/page-size`         | Added                   |
| PDF Version Checker         | `/tools/pdf/version`           | Added                   |
| PDF Font Inspector          | `/tools/pdf/fonts`             | Added                   |
| PDF Attachment Extractor    | `/tools/pdf/attachments`       | Added                   |
| PDF Color Space Inspector   | `/tools/pdf/color-spaces`      | Added                   |
| Text to PDF                 | `/tools/text/to-pdf`           | Existing                |
| Markdown to PDF             | `/tools/markdown/to-pdf`       | Existing                |
| Word to PDF                 | `/tools/pdf/word-to-pdf`       | Added                   |
| PowerPoint to PDF           | `/tools/pdf/powerpoint-to-pdf` | Added                   |
| HTML to PDF                 | `/tools/pdf/html-to-pdf`       | Added                   |
| PDF Word Counter            | `/tools/pdf/word-count`        | Added                   |
| PDF to HTML                 | `/tools/pdf/to-html`           | Added                   |
| PDF Presentation Mode       | `/tools/pdf/presentation`      | Added                   |
| PDF to WebP                 | `/tools/pdf/to-webp`           | Added                   |
| PDF to JPG                  | `/tools/pdf/to-jpg`            | Added                   |
| PDF to PNG                  | `/tools/pdf/to-png`            | Added                   |
| Extract Odd or Even Pages   | `/tools/pdf/odd-even`          | Added                   |
| Unlock PDF                  | `/tools/pdf/unlock`            | Existing                |
| Protect PDF                 | `/tools/pdf/protect`           | Existing                |
| Change PDF Password         | `/tools/pdf/change-password`   | Existing                |
| Restrict PDF Permissions    | `/tools/pdf/restrict`          | Existing                |
| N-up PDF (Pages per Sheet)  | `/tools/pdf/n-up`              | Added                   |
| PDF Booklet Maker           | `/tools/pdf/booklet`           | Added                   |
| Crop PDF                    | `/tools/pdf/crop`              | Added                   |
| Resize PDF Pages            | `/tools/pdf/resize`            | Added                   |
| Add Margins to PDF          | `/tools/pdf/margins`           | Added                   |
| Merge Front & Back Scans    | `/tools/pdf/interleave`        | Added                   |
| LaTeX Editor                | `/tools/latex`                 | Existing                |

All PDF sources, passwords, and results stay in the browser. The editor supports visual signatures and local form filling. Secure redaction creates a fresh raster PDF so covered content is absent from the text layer. Lossless compression keeps document content as PDF objects. Smaller images compression rasterizes pages.

HTML, Word and PowerPoint conversion use the browser print dialog to save the prepared document as PDF with selectable text. Word conversion supports basic text styling, tables and embedded images. PowerPoint conversion lays out text boxes and embedded images on one page per slide. Native Office rendering features such as SmartArt, charts, animations, master-slide styling and embedded objects are outside the converter's supported content.
