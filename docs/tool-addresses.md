# Tool addresses

Every tool gets one name that is its ID, its address and the key for its saved items and share links: `/tools/<name>`.

## How the names were chosen

1. The address is the tool’s on-screen name in lowercase with hyphens: "Case converter" → `case-converter`.
2. Words people search for are kept: calculator, converter, generator, checker.
3. Changed by hand (76 tools), each with its reason in the table:
    - signs and brackets: ⇄ ↔ / ( ) ×;
    - names too vague on their own ("CSV", "TOML", "Share");
    - addresses over 26 characters;
    - tools shown under different names in different groups (25 tools): one name is chosen.
4. All 634 addresses are different, use only a–z, 0–9 and hyphens, and are at most 26 characters.
5. Old IDs keep working: `/tools/text-case` redirects to `/tools/case-converter`, and old share links still open.

## Decisions

1. Split: `pdf-pages` became `pdf-to-images` (Images) and `reorder-pdf-pages` (PDF); `regex-test` became `regex-tester` (Developer) and `find-and-replace` (Text). Old links go to `reorder-pdf-pages` and `regex-tester`.
2. On-screen names changed to match their address where the old name was one vague word.
3. Tools that had several names show the chosen name in every group.
4. `pdf-metadata` was the old ID of Remove PDF metadata, so the PDF metadata viewer is `pdf-metadata-viewer`.

The old-to-new map is `src/data/tool-renames.json`.

## AI tools

### Photo editor

| Name on screen           | Address                    | Today                          | Why it differs from the name                                                |
| ------------------------ | -------------------------- | ------------------------------ | --------------------------------------------------------------------------- |
| Remove background        | `remove-background`        | `image-workflow-cutout`        |                                                                             |
| Portrait background blur | `portrait-background-blur` | `image-workflow-portrait-blur` |                                                                             |
| Upscale image 2×         | `upscale-image`            | `image-workflow-upscale`       | The "2×" would make it upscale-image-2                                      |
| Find photos of a person  | `find-photos-of-a-person`  | new                            |                                                                             |
| Image to text            | `image-to-text`            | `image-workflow-ocr`           | Shown as "Image to text" and "Image to text (OCR)"                          |
| Blur faces in a photo    | `blur-and-redact`          | `image-redact`                 | Shown as "Blur faces in a photo", "Blur & redact" and "Image blur & redact" |

### Designer

| Name on screen             | Address                 | Today                      | Why it differs from the name                                     |
| -------------------------- | ----------------------- | -------------------------- | ---------------------------------------------------------------- |
| Profile picture cut-out    | `profile-picture-maker` | `social-profile-picture`   | Shown as "Profile picture cut-out" and "Profile picture maker"   |
| Thumbnail with cut-out     | `youtube-thumbnail`     | `social-youtube-thumbnail` | Shown as "Thumbnail with cut-out" and "YouTube thumbnail"        |
| Social image with cut-out  | `social-image-maker`    | `social-image-maker`       | Shown as "Social image with cut-out" and "Social image maker"    |
| Meme with cut-out          | `meme-generator`        | `social-meme`              | Shown as "Meme with cut-out" and "Meme generator"                |
| Caption image with cut-out | `add-caption-to-image`  | `social-caption-image`     | Shown as "Caption image with cut-out" and "Add caption to image" |

### Transform

| Name on screen         | Address                  | Today                  | Why it differs from the name                      |
| ---------------------- | ------------------------ | ---------------------- | ------------------------------------------------- |
| Group lines by meaning | `group-lines-by-meaning` | `text-meaning-group`   |                                                   |
| Find similar lines     | `find-similar-lines`     | `text-meaning-similar` |                                                   |
| Key phrases            | `key-phrase-extractor`   | `text-meaning-phrases` | Shown as "Key phrases" and "Key phrase extractor" |
| Translate              | `translator`             | `text-translate`       | Shown as "Translate" and "Translator"             |

### Read and tools

| Name on screen       | Address         | Today         | Why it differs from the name                     |
| -------------------- | --------------- | ------------- | ------------------------------------------------ |
| Scanned PDF to text  | `pdf-to-text`   | `pdf-to-text` | Shown as "Scanned PDF to text" and "PDF to text" |
| Edit PDF text        | `edit-pdf-text` | New           |                                                  |
| OCR PDF              | `ocr-pdf`       | New           |                                                  |
| Repair PDF           | `repair-pdf`    | New           |                                                  |
| Cover faces in a PDF | `redact-pdf`    | `pdf-redact`  | Shown as "Cover faces in a PDF" and "Redact PDF" |

### Audio

| Name on screen | Address          | Today                       | Why it differs from the name |
| -------------- | ---------------- | --------------------------- | ---------------------------- |
| Speech to text | `speech-to-text` | `media-workflow-transcribe` |                              |

## Images

### Photo editor

| Name on screen                | Address                     | Today                              | Why it differs from the name                                                               |
| ----------------------------- | --------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------ |
| Photo editor                  | `photo-editor`              | `image-workflow-photo-editor`      |                                                                                            |
| Screenshot studio             | `screenshot-studio`         | `image-workflow-screenshot-studio` |                                                                                            |
| Image cropper                 | `image-cropper`             | `image-workflow-crop`              |                                                                                            |
| Image rotator                 | `image-rotator`             | `image-workflow-rotate`            |                                                                                            |
| Image metadata                | `exif-viewer`               | `image-exif`                       | Shown as "Image metadata" and "Image EXIF viewer"; "EXIF viewer" is what people search for |
| Remove metadata               | `exif-remover`              | `image-metadata-clean`             | Shown as "Remove metadata" and "Image EXIF remover"                                        |
| Image pixelate                | `pixelate-area`             | `image-workflow-pixelate-region`   | "Image pixelate" is too close to "Pixelate image"; rename on screen to "Pixelate an area"? |
| Color extractor               | `image-color-extractor`     | `image-palette`                    | Shown as "Color extractor" and "Image color extractor"                                     |
| Image dimensions              | `image-dimensions`          | `image-workflow-dimensions`        |                                                                                            |
| Image compare                 | `image-compare`             | `image-workflow-compare`           |                                                                                            |
| Image watermark               | `image-watermark`           | `image-workflow-watermark`         |                                                                                            |
| Image watermark remover       | `image-watermark-remover`   | New                                |                                                                                            |
| Image filters                 | `image-filters`             | `image-workflow-filters`           |                                                                                            |
| Image effects                 | `image-effects`             | `image-workflow-effects`           |                                                                                            |
| Grayscale image               | `grayscale-image`           | `image-workflow-grayscale`         |                                                                                            |
| Sepia filter                  | `sepia-filter`              | `image-workflow-sepia`             |                                                                                            |
| Invert colors                 | `invert-colors`             | `image-workflow-invert`            |                                                                                            |
| Duotone effect                | `duotone-effect`            | `image-workflow-duotone`           |                                                                                            |
| Posterize image               | `posterize-image`           | `image-workflow-posterize`         |                                                                                            |
| Black & white threshold       | `black-and-white-threshold` | `image-workflow-threshold`         |                                                                                            |
| Emboss effect                 | `emboss-effect`             | `image-workflow-emboss`            |                                                                                            |
| Edge detection                | `edge-detection`            | `image-workflow-edges`             |                                                                                            |
| Photo to pencil sketch        | `photo-to-pencil-sketch`    | `image-workflow-sketch`            |                                                                                            |
| Halftone generator            | `halftone-generator`        | `image-workflow-halftone`          |                                                                                            |
| Pixelate image                | `pixelate-image`            | `image-workflow-pixelate`          |                                                                                            |
| Colorize image                | `colorize-image`            | `image-workflow-colorize`          |                                                                                            |
| Vignette                      | `vignette`                  | `image-workflow-vignette`          |                                                                                            |
| Film grain                    | `film-grain`                | `image-workflow-grain`             |                                                                                            |
| Blur image                    | `blur-image`                | `image-workflow-blur`              |                                                                                            |
| Sharpen image                 | `sharpen-image`             | `image-workflow-sharpen`           |                                                                                            |
| Gamma correction              | `gamma-correction`          | `image-workflow-gamma`             |                                                                                            |
| Hue shift                     | `hue-shift`                 | `image-workflow-hue`               |                                                                                            |
| Solarize                      | `solarize`                  | `image-workflow-solarize`          |                                                                                            |
| Color blindness check (Image) | `color-blindness-simulator` | `design-color-blindness`           | Shown as "Color blindness check (Image)" and "Color blindness simulator"                   |
| Image viewer                  | `image-viewer`              | `image-workflow-viewer`            |                                                                                            |
| Image flipper                 | `image-flipper`             | `image-workflow-flip`              |                                                                                            |
| Add border & frame            | `add-border-and-frame`      | `image-workflow-frame`             |                                                                                            |
| Rounded corners               | `rounded-corners`           | `image-workflow-rounded`           |                                                                                            |
| Circle crop                   | `circle-crop`               | `image-workflow-circle`            |                                                                                            |
| Browser mockup                | `browser-mockup`            | `image-workflow-browser-frame`     |                                                                                            |
| macOS window frame            | `macos-window-frame`        | `image-workflow-macos-frame`       |                                                                                            |
| Windows window frame          | `windows-window-frame`      | `image-workflow-windows-frame`     |                                                                                            |
| Phone mockup                  | `phone-mockup`              | `image-workflow-phone-frame`       |                                                                                            |
| Laptop mockup                 | `laptop-mockup`             | `image-workflow-laptop-frame`      |                                                                                            |
| Remove solid background       | `remove-solid-background`   | `image-workflow-remove-background` |                                                                                            |
| Remove white background       | `remove-white-background`   | `image-workflow-remove-white`      |                                                                                            |
| Signature extractor           | `signature-extractor`       | `image-workflow-signature`         | Shown as "Signature extractor" and "Image signature extractor"                             |
| Green screen remover          | `green-screen-remover`      | `image-workflow-green-screen`      |                                                                                            |
| Add text to image             | `add-text-to-image`         | `image-workflow-add-text`          |                                                                                            |
| Edit image                    | `edit-image`                | `image-edit`                       |                                                                                            |

### Batch

| Name on screen                | Address                      | Today                              | Why it differs from the name                       |
| ----------------------------- | ---------------------------- | ---------------------------------- | -------------------------------------------------- |
| Image compressor              | `image-compressor`           | `image-compress`                   |                                                    |
| Image converter               | `image-converter`            | `image-convert`                    |                                                    |
| Image resizer                 | `image-resizer`              | `image-resize`                     |                                                    |
| Image optimizer               | `image-optimizer`            | `image-workflow-optimize`          |                                                    |
| Batch resize                  | `batch-resize`               | `image-workflow-batch-resize`      |                                                    |
| Batch converter               | `batch-converter`            | `image-workflow-batch-convert`     |                                                    |
| Batch compressor              | `batch-compressor`           | `image-workflow-batch-compress`    |                                                    |
| Image splitter                | `image-splitter`             | `image-workflow-split`             |                                                    |
| Image combiner                | `image-combiner`             | `image-workflow-combine`           |                                                    |
| Contact sheet                 | `contact-sheet`              | `image-contact-sheet`              | Shown as "Contact sheet" and "Image contact sheet" |
| Rotate, flip & crop (batch)   | `batch-rotate-flip-crop`     | `image-workflow-batch-transform`   | Brackets and commas in the name                    |
| Batch rotate                  | `batch-rotate`               | `image-workflow-batch-rotate`      |                                                    |
| Batch crop to ratio           | `batch-crop-to-ratio`        | `image-workflow-batch-crop`        |                                                    |
| Stitch screenshots (vertical) | `stitch-screenshots`         | `image-workflow-stitch-vertical`   | Shorter; brackets in the name                      |
| Stitch images (side by side)  | `stitch-images-side-by-side` | `image-workflow-stitch-horizontal` |                                                    |
| JPG to PNG                    | `jpg-to-png`                 | `image-workflow-jpg-to-png`        |                                                    |
| PNG to JPG                    | `png-to-jpg`                 | `image-workflow-png-to-jpg`        |                                                    |
| JPG to WebP                   | `jpg-to-webp`                | `image-workflow-jpg-to-webp`       |                                                    |
| PNG to WebP                   | `png-to-webp`                | `image-workflow-png-to-webp`       |                                                    |
| WebP to JPG                   | `webp-to-jpg`                | `image-workflow-webp-to-jpg`       |                                                    |
| WebP to PNG                   | `webp-to-png`                | `image-workflow-webp-to-png`       |                                                    |
| AVIF to JPG                   | `avif-to-jpg`                | `image-workflow-avif-to-jpg`       |                                                    |
| AVIF to PNG                   | `avif-to-png`                | `image-workflow-avif-to-png`       |                                                    |
| HEIC to JPG                   | `heic-to-jpg`                | New                                |                                                    |
| BMP to PNG                    | `bmp-to-png`                 | `image-workflow-bmp-to-png`        |                                                    |
| GIF to PNG                    | `gif-to-png`                 | `image-workflow-gif-to-png`        |                                                    |
| GIF maker                     | `gif-maker`                  | `image-workflow-gif-maker`         | Shown as "GIF maker" and "Images to GIF"           |
| Favicon generator             | `favicon-generator`          | `image-favicon`                    |                                                    |
| Image to ICO                  | `image-to-ico`               | `image-workflow-ico`               |                                                    |
| App icon generator            | `app-icon-generator`         | `image-workflow-app-icons`         |                                                    |
| Sprite sheet generator        | `sprite-sheet-generator`     | `design-sprite-sheet`              |                                                    |
| Batch image processor         | `batch-image-processor`      | `image-batch`                      |                                                    |
| Extract PDF images            | `extract-pdf-images`         | `image-workflow-extract-images`    |                                                    |
| SVG to PNG                    | `svg-to-png`                 | `design-svg-to-png`                |                                                    |
| GIF frame extractor           | `gif-frame-extractor`        | `image-workflow-gif-frames`        |                                                    |

### Generator

| Name on screen              | Address                   | Today                   | Why it differs from the name |
| --------------------------- | ------------------------- | ----------------------- | ---------------------------- |
| Letter / emoji favicon      | `letter-emoji-favicon`    | `design-letter-favicon` |                              |
| Placeholder image generator | `placeholder-image`       | `design-placeholder`    | Shorter                      |
| Background generator        | `background-generator`    | `design-background`     |                              |
| Mesh gradient generator     | `mesh-gradient-generator` | `design-mesh-gradient`  |                              |
| Pattern generator           | `pattern-generator`       | `design-pattern`        |                              |
| Noise texture generator     | `noise-texture-generator` | `design-noise-texture`  |                              |
| CSS pattern generator       | `css-pattern-generator`   | `design-css-pattern`    |                              |

### Transform

| Name on screen     | Address              | Today            | Why it differs from the name |
| ------------------ | -------------------- | ---------------- | ---------------------------- |
| Image to ASCII art | `image-to-ascii-art` | `image-to-ascii` |                              |
| Image to Base64    | `image-to-base64`    | `b64-from-file`  |                              |

### Organise pages

| Name on screen | Address         | Today                        | Why it differs from the name |
| -------------- | --------------- | ---------------------------- | ---------------------------- |
| Images to PDF  | `images-to-pdf` | `pdf-workflow-images-to-pdf` |                              |
| PDF to images  | `pdf-to-images` | `pdf-pages`                  | Split from "Reorder pages"   |

### Record

| Name on screen | Address        | Today                   | Why it differs from the name |
| -------------- | -------------- | ----------------------- | ---------------------------- |
| Webcam photo   | `webcam-photo` | `image-workflow-webcam` |                              |

## PDF

### Read and tools

| Name on screen              | Address                     | Today                        | Why it differs from the name                         |
| --------------------------- | --------------------------- | ---------------------------- | ---------------------------------------------------- |
| PDF editor                  | `pdf-editor`                | `pdf-workflow-editor`        |                                                      |
| PDF studio                  | `pdf-studio`                | `pdf-workflow-studio`        |                                                      |
| PDF viewer                  | `pdf-viewer`                | `pdf-workflow-viewer`        |                                                      |
| PDF annotator               | `pdf-annotator`             | `pdf-workflow-annotator`     |                                                      |
| Sign PDF                    | `sign-pdf`                  | `pdf-workflow-sign`          |                                                      |
| PDF metadata viewer         | `pdf-metadata-viewer`       | `pdf-workflow-metadata-info` | `pdf-metadata` was the old ID of Remove PDF metadata |
| Remove PDF metadata         | `remove-pdf-metadata`       | `pdf-metadata`               |                                                      |
| PDF size analyzer           | `pdf-size-analyzer`         | `pdf-workflow-size-analyzer` |                                                      |
| Add watermark               | `add-watermark`             | `pdf-workflow-watermark`     |                                                      |
| Remove PDF watermark        | `remove-pdf-watermark`      | New                          |                                                      |
| Add page numbers            | `add-page-numbers`          | `pdf-workflow-page-numbers`  |                                                      |
| PDF screenshot              | `pdf-screenshot`            | `pdf-workflow-screenshot`    |                                                      |
| PDF header & footer         | `pdf-header-and-footer`     | `pdf-workflow-header-footer` |                                                      |
| Add date to PDF             | `add-date-to-pdf`           | `pdf-workflow-add-date`      |                                                      |
| Bates numbering             | `bates-numbering`           | `pdf-workflow-bates`         |                                                      |
| Flatten PDF form            | `flatten-pdf-form`          | `pdf-workflow-flatten-form`  |                                                      |
| PDF structure inspector     | `pdf-structure-inspector`   | `pdf-workflow-structure`     |                                                      |
| PDF page counter            | `pdf-page-counter`          | `pdf-workflow-page-count`    |                                                      |
| PDF page size & orientation | `pdf-page-size`             | `pdf-workflow-page-size`     | Shorter; the page also shows orientation             |
| PDF version checker         | `pdf-version-checker`       | `pdf-workflow-version`       |                                                      |
| PDF font inspector          | `pdf-font-inspector`        | `pdf-workflow-fonts`         |                                                      |
| PDF attachment extractor    | `pdf-attachment-extractor`  | `pdf-workflow-attachments`   |                                                      |
| PDF color space inspector   | `pdf-color-space-inspector` | `pdf-workflow-color-spaces`  |                                                      |
| PDF word counter            | `pdf-word-counter`          | `pdf-workflow-word-count`    |                                                      |
| PDF to HTML                 | `pdf-to-html`               | `pdf-workflow-to-html`       |                                                      |
| PDF to Markdown             | `pdf-to-markdown`           | `pdf-workflow-to-markdown`   |                                                      |
| PDF presentation mode       | `pdf-presentation-mode`     | `pdf-workflow-presentation`  |                                                      |
| Unlock PDF                  | `unlock-pdf`                | `pdf-unlock`                 |                                                      |
| Protect PDF                 | `protect-pdf`               | `pdf-protect`                |                                                      |
| Change PDF password         | `change-pdf-password`       | `pdf-change-password`        |                                                      |
| Restrict PDF permissions    | `restrict-pdf-permissions`  | `pdf-restrict`               |                                                      |
| Crop PDF                    | `crop-pdf`                  | `pdf-workflow-crop`          |                                                      |

### Organise pages

| Name on screen             | Address                      | Today                            | Why it differs from the name |
| -------------------------- | ---------------------------- | -------------------------------- | ---------------------------- |
| Compress PDF               | `compress-pdf`               | `pdf-workflow-compress`          |                              |
| Rasterize PDF              | `rasterize-pdf`              | `pdf-workflow-rasterize`         |                              |
| PDF to black & white       | `pdf-to-black-and-white`     | `pdf-workflow-grayscale`         |                              |
| Merge PDF                  | `merge-pdf`                  | `pdf-workflow-merge`             |                              |
| Split PDF                  | `split-pdf`                  | `pdf-workflow-split`             |                              |
| Extract pages              | `extract-pages`              | `pdf-workflow-extract-pages`     |                              |
| Delete pages               | `delete-pages`               | `pdf-workflow-delete-pages`      |                              |
| Duplicate pages            | `duplicate-pages`            | `pdf-workflow-duplicate-pages`   |                              |
| Rotate PDF pages           | `rotate-pdf-pages`           | New                              |                              |
| Reverse pages              | `reverse-pages`              | `pdf-workflow-reverse-pages`     |                              |
| Remove pages by range      | `remove-pages-by-range`      | `pdf-workflow-remove-range`      |                              |
| Word to PDF                | `word-to-pdf`                | `pdf-workflow-word-to-pdf`       |                              |
| File to PDF                | `file-to-pdf`                | New                              |                              |
| EPUB to PDF                | `epub-to-pdf`                | New                              |                              |
| PDF to Word                | `pdf-to-word`                | New                              |                              |
| PDF to Excel               | `pdf-to-excel`               | New                              |                              |
| PDF to PowerPoint          | `pdf-to-powerpoint`          | New                              |                              |
| PDF to EPUB                | `pdf-to-epub`                | New                              |                              |
| PDF to PDF/A               | `pdf-to-pdfa`                | New                              |                              |
| File to images             | `file-to-images`             | New                              |                              |
| Excel to PDF               | `excel-to-pdf`               | `pdf-workflow-excel-to-pdf`      |                              |
| PowerPoint to PDF          | `powerpoint-to-pdf`          | `pdf-workflow-powerpoint-to-pdf` |                              |
| HTML to PDF                | `html-to-pdf`                | `pdf-workflow-html-to-pdf`       |                              |
| PDF to WebP                | `pdf-to-webp`                | `pdf-workflow-to-webp`           |                              |
| PDF to JPG                 | `pdf-to-jpg`                 | `pdf-workflow-to-jpg`            |                              |
| PDF to PNG                 | `pdf-to-png`                 | `pdf-workflow-to-png`            |                              |
| Extract odd or even pages  | `extract-odd-or-even-pages`  | `pdf-workflow-odd-even`          |                              |
| N-up PDF (pages per sheet) | `n-up-pdf`                   | `pdf-workflow-n-up`              | Brackets in the name         |
| PDF booklet maker          | `pdf-booklet-maker`          | `pdf-workflow-booklet`           |                              |
| Resize PDF pages           | `resize-pdf-pages`           | `pdf-workflow-resize`            |                              |
| Add margins to PDF         | `add-margins-to-pdf`         | `pdf-workflow-margins`           |                              |
| Merge front & back scans   | `merge-front-and-back-scans` | `pdf-workflow-interleave`        |                              |

### Source and preview

| Name on screen   | Address            | Today                           | Why it differs from the name |
| ---------------- | ------------------ | ------------------------------- | ---------------------------- |
| Text to PDF      | `text-to-pdf`      | `text-to-pdf`                   |                              |
| Markdown to PDF  | `markdown-to-pdf`  | `md-to-pdf`                     |                              |
| Markdown to Word | `markdown-to-word` | `md-to-word`                    |                              |
| Word to Markdown | `word-to-markdown` | `pdf-workflow-word-to-markdown` |                              |
| LaTeX editor     | `latex-editor`     | `latex-compile`                 |                              |

### Compare

| Name on screen | Address        | Today                  | Why it differs from the name |
| -------------- | -------------- | ---------------------- | ---------------------------- |
| Compare PDFs   | `compare-pdfs` | `pdf-workflow-compare` |                              |

## Data

### Table

| Name on screen         | Address                  | Today             | Why it differs from the name                                         |
| ---------------------- | ------------------------ | ----------------- | -------------------------------------------------------------------- |
| CSV studio             | `csv-studio`             | `csv-studio`      |                                                                      |
| Database studio        | `database-studio`        | New               |                                                                      |
| CSV analyzer           | `csv-analyzer`           | `csv-analyze`     |                                                                      |
| CSV cleaner            | `csv-cleaner`            | `csv-clean`       |                                                                      |
| CSV charts             | `csv-charts`             | `csv-charts`      |                                                                      |
| Chart generator        | `chart-generator`        | new               |                                                                      |
| Duplicate row finder   | `duplicate-row-finder`   | `csv-duplicates`  |                                                                      |
| Missing value analyzer | `missing-value-analyzer` | `csv-missing`     |                                                                      |
| CSV column splitter    | `csv-column-splitter`    | `csv-split`       |                                                                      |
| CSV column merger      | `csv-column-merger`      | `csv-merge`       |                                                                      |
| Sort & filter data     | `sort-and-filter-data`   | `csv-sort-filter` |                                                                      |
| CSV validator          | `csv-validator`          | `csv-validate`    |                                                                      |
| CSV                    | `csv-viewer`             | `csv-table`       | The name "CSV" alone is too vague; rename on screen to "CSV viewer"? |
| Excel viewer           | `excel-viewer`           | New               |                                                                      |
| Combine tables         | `combine-tables`         | New               |                                                                      |
| Compare tables         | `compare-tables`         | New               |                                                                      |
| Pivot table            | `pivot-table`            | New               |                                                                      |
| Parquet viewer         | `parquet-viewer`         | New               |                                                                      |

### Transform

| Name on screen          | Address                   | Today            | Why it differs from the name                                          |
| ----------------------- | ------------------------- | ---------------- | --------------------------------------------------------------------- |
| CSV to JSON             | `csv-to-json`             | `csv-to-json`    |                                                                       |
| CSV to Parquet          | `csv-to-parquet`          | New              |                                                                       |
| JSON to CSV             | `json-to-csv`             | `csv`            |                                                                       |
| JSON schema generator   | `json-schema-generator`   | `schema`         |                                                                       |
| TSV to CSV              | `tsv-to-csv`              | `csv-from-tsv`   |                                                                       |
| CSV to TSV              | `csv-to-tsv`              | `csv-to-tsv`     |                                                                       |
| CSV delimiter converter | `csv-delimiter-converter` | `csv-format`     |                                                                       |
| YAML ⇄ JSON             | `yaml-to-json`            | `yaml-to-json`   | The ⇄ sign; "YAML to JSON" is the search term (it converts both ways) |
| JSON minifier           | `json-minifier`           | `minify`         |                                                                       |
| JSON sort keys          | `json-sort-keys`          | `json-sort-keys` |                                                                       |
| JSON flatten            | `json-flatten`            | `json-flatten`   |                                                                       |
| JSON unflatten          | `json-unflatten`          | `json-unflatten` |                                                                       |
| JSON escape             | `json-escape`             | `escape`         |                                                                       |
| JSON unescape           | `json-unescape`           | `unescape`       |                                                                       |
| JSON to TypeScript      | `json-to-typescript`      | `typescript`     |                                                                       |
| CSV to SQL INSERT       | `csv-to-sql-insert`       | `csv-to-sql`     |                                                                       |
| JSON to SQL INSERT      | `json-to-sql-insert`      | `json-to-sql`    |                                                                       |
| Linked test data        | `linked-test-data`        | New              |                                                                       |

### JSON tree

| Name on screen | Address          | Today         | Why it differs from the name                                              |
| -------------- | ---------------- | ------------- | ------------------------------------------------------------------------- |
| JSON studio    | `json-studio`    | `format`      |                                                                           |
| JSON validator | `json-validator` | `validate`    |                                                                           |
| JSON viewer    | `json-viewer`    | `tree`        |                                                                           |
| TOML           | `toml-formatter` | `toml-format` | The name "TOML" alone is too vague; rename on screen to "TOML formatter"? |

### Calculator

| Name on screen                | Address                 | Today              | Why it differs from the name                                      |
| ----------------------------- | ----------------------- | ------------------ | ----------------------------------------------------------------- |
| Statistics calculator         | `statistics-calculator` | `stats-summary`    | Shown as "Statistics calculator" and "Text statistics calculator" |
| Standard deviation calculator | `standard-deviation`    | `stats-deviation`  | Shorter                                                           |
| Percentile calculator         | `percentile-calculator` | `stats-percentile` |                                                                   |

### Playground

| Name on screen  | Address           | Today        | Why it differs from the name |
| --------------- | ----------------- | ------------ | ---------------------------- |
| JSONPath tester | `jsonpath-tester` | `json-query` |                              |
| jq playground   | `jq-playground`   | `jq-run`     |                              |

### Builder

| Name on screen      | Address               | Today             | Why it differs from the name |
| ------------------- | --------------------- | ----------------- | ---------------------------- |
| Mock data generator | `mock-data-generator` | `sample-generate` |                              |
| Mock CSV generator  | `mock-csv-generator`  | `sample-mock-csv` |                              |

### Compare

| Name on screen | Address     | Today     | Why it differs from the name |
| -------------- | ----------- | --------- | ---------------------------- |
| JSON diff      | `json-diff` | `compare` |                              |

### Diagram

| Name on screen | Address      | Today             | Why it differs from the name |
| -------------- | ------------ | ----------------- | ---------------------------- |
| DB diagram     | `db-diagram` | `db-diagram-edit` |                              |

## Developer

### Transform

| Name on screen               | Address                     | Today                      | Why it differs from the name                                                          |
| ---------------------------- | --------------------------- | -------------------------- | ------------------------------------------------------------------------------------- |
| JWT decoder                  | `jwt-decoder`               | `jwt-decode`               |                                                                                       |
| Token inspector              | `token-inspector`           | New                        | Listed in Security                                                                    |
| Base64 encoder               | `base64-encoder`            | `b64-encode`               |                                                                                       |
| Base64 decoder               | `base64-decoder`            | `b64-decode`               |                                                                                       |
| URL encoder                  | `url-encoder`               | `url-encode`               |                                                                                       |
| URL decoder                  | `url-decoder`               | `url-decode`               |                                                                                       |
| HTML encoder                 | `html-encoder`              | `html-encode`              |                                                                                       |
| HTML decoder                 | `html-decoder`              | `html-decode`              |                                                                                       |
| Hash generator               | `hash-generator`            | `hash-generate`            |                                                                                       |
| Webhook signature checker    | `webhook-signature-checker` | New                        |                                                                                       |
| SQL formatter                | `sql-formatter`             | `sql-format`               |                                                                                       |
| SQL minifier                 | `sql-minifier`              | `sql-minify`               |                                                                                       |
| SQL checker                  | `sql-checker`               | New                        |                                                                                       |
| Query plan viewer            | `query-plan-viewer`         | New                        |                                                                                       |
| Schema compare               | `schema-compare`            | New                        |                                                                                       |
| YAML formatter               | `yaml-formatter`            | `yaml-format`              |                                                                                       |
| XML formatter                | `xml-formatter`             | `xml-format`               |                                                                                       |
| XML validator                | `xml-validator`             | `xml-validate`             |                                                                                       |
| User-Agent inspector         | `user-agent-inspector`      | `ua-analyze`               |                                                                                       |
| Hex encoder                  | `hex-encoder`               | `developer-hex-encode`     |                                                                                       |
| Hex decoder                  | `hex-decoder`               | `developer-hex-decode`     |                                                                                       |
| Text ⇄ binary                | `text-to-binary`            | `developer-binary`         | The ⇄ sign                                                                            |
| Text ⇄ ASCII codes           | `text-to-ascii`             | `developer-ascii`          | The ⇄ sign                                                                            |
| Text ⇄ octal                 | `text-to-octal`             | `developer-octal`          | The ⇄ sign                                                                            |
| Unicode escape converter     | `unicode-escape-converter`  | `developer-unicode-escape` |                                                                                       |
| Text ⇄ Unicode code points   | `text-to-code-points`       | `developer-code-points`    | The ⇄ sign                                                                            |
| Base32 encode / decode       | `base32`                    | `developer-base32`         | The slash in "encode / decode"                                                        |
| ROT13                        | `rot13`                     | `developer-rot13`          |                                                                                       |
| Morse code translator        | `morse-code-translator`     | `developer-morse`          |                                                                                       |
| Unicode character inspector  | `unicode-inspector`         | `uni-inspect`              | Shorter                                                                               |
| URL parser                   | `url-parser`                | `developer-parse`          |                                                                                       |
| URL cleaner                  | `url-cleaner`               | `social-url-cleaner`       |                                                                                       |
| UTM cleaner                  | `utm-cleaner`               | `developer-clean-utm`      |                                                                                       |
| Query string parser          | `query-string-parser`       | `developer-query-parse`    |                                                                                       |
| cURL converter               | `curl-converter`            | `curl-convert`             |                                                                                       |
| GitHub URL parser            | `github-url-parser`         | `developer-github-url`     |                                                                                       |
| HTML formatter               | `html-formatter`            | `html-format`              |                                                                                       |
| HTML minifier                | `html-minifier`             | `html-minify`              |                                                                                       |
| CSS formatter                | `css-formatter`             | `css-format`               |                                                                                       |
| CSS minifier                 | `css-minifier`              | `css-minify`               |                                                                                       |
| Regex escape                 | `regex-escape`              | `regex-escape`             |                                                                                       |
| .env files                   | `env-files`                 | `env-check`                |                                                                                       |
| HTTP headers                 | `http-headers`              | `headers-parse`            |                                                                                       |
| JavaScript                   | `javascript-formatter`      | `js-format`                | The name "JavaScript" alone is too vague; rename on screen to "JavaScript formatter"? |
| MessagePack, CBOR & Protobuf | `msgpack-cbor-protobuf`     | `msgpack-decode`           | Shorter than messagepack-cbor-and-protobuf                                            |
| Docker run → compose         | `docker-run-to-compose`     | `docker-to-compose`        | The ↔ sign                                                                            |
| Docker checker               | `docker-checker`            | New                        |                                                                                       |
| Kubernetes checker           | `kubernetes-checker`        | New                        |                                                                                       |
| GraphQL                      | `graphql-formatter`         | `graphql-format`           | The name "GraphQL" alone is too vague; rename on screen to "GraphQL formatter"?       |
| Email header analyzer        | `email-header-analyzer`     | `mail-analyze`             |                                                                                       |
| camelCase                    | `camel-case`                | `text-camel-case`          | camelCase would run together as camelcase                                             |
| PascalCase                   | `pascal-case`               | `text-pascal-case`         | PascalCase would run together as pascalcase                                           |
| snake_case                   | `snake-case`                | `text-snake-case`          |                                                                                       |
| kebab-case                   | `kebab-case`                | `text-kebab-case`          |                                                                                       |
| Slug generator               | `slug-generator`            | `text-slug`                |                                                                                       |
| Whitespace visualizer        | `whitespace-visualizer`     | `text-whitespace`          |                                                                                       |
| CONSTANT_CASE                | `constant-case`             | `text-constant-case`       |                                                                                       |
| dot.case                     | `dot-case`                  | `text-dot-case`            |                                                                                       |
| path/case                    | `path-case`                 | `text-path-case`           |                                                                                       |
| lowercase                    | `lowercase`                 | `text-lowercase`           |                                                                                       |
| UPPERCASE                    | `uppercase`                 | `text-uppercase`           |                                                                                       |
| Title case                   | `title-case`                | `text-title-case`          |                                                                                       |
| Sentence case                | `sentence-case`             | `text-sentence-case`       |                                                                                       |
| Spam words                   | `spam-words`                | `spam-check`               |                                                                                       |

### Builder

| Name on screen              | Address                     | Today                           | Why it differs from the name      |
| --------------------------- | --------------------------- | ------------------------------- | --------------------------------- |
| Cron expression helper      | `cron-expression-helper`    | `cron-build`                    |                                   |
| Form builder                | `form-builder`              | New                             |                                   |
| Query string builder        | `query-string-builder`      | `developer-query-build`         |                                   |
| UTM link builder            | `utm-link-builder`          | `social-utm`                    |                                   |
| cURL generator              | `curl-generator`            | `developer-generate`            |                                   |
| fetch() code generator      | `fetch-code-generator`      | `developer-fetch`               |                                   |
| Axios code generator        | `axios-code-generator`      | `developer-axios`               |                                   |
| HTTPie command generator    | `httpie-command-generator`  | `developer-httpie`              |                                   |
| Gitignore generator         | `gitignore-generator`       | `gitignore-generate`            |                                   |
| Conventional commit builder | `conventional-commit`       | `developer-conventional-commit` | Shorter                           |
| Git branch name generator   | `git-branch-name-generator` | `git-branch-name`               |                                   |
| SQL INSERT generator        | `sql-insert-generator`      | `developer-insert`              |                                   |
| SQL IN clause generator     | `sql-in-clause-generator`   | `developer-in-clause`           |                                   |
| Mock JSON generator         | `mock-json-generator`       | `developer-mock-json`           |                                   |
| JWT generator / signer      | `jwt-generator`             | `jwt-sign`                      | The slash in "generator / signer" |
| HTML head generator         | `html-head-generator`       | `html-head-generate`            |                                   |

### Request

| Name on screen               | Address              | Today              | Why it differs from the name                                              |
| ---------------------------- | -------------------- | ------------------ | ------------------------------------------------------------------------- |
| HTTP client                  | `http-client`        | `api-request`      |                                                                           |
| WebSocket tester             | `websocket-tester`   | `ws-test`          |                                                                           |
| Webhook inbox                | `webhook-inbox`      | `webhook-inbox`    |                                                                           |
| CORS checker                 | `cors-checker`       | `cors-check`       |                                                                           |
| DNS lookup                   | `dns-lookup`         | `dns-lookup`       |                                                                           |
| IP tools                     | `ip-tools`           | `ip-analyze`       |                                                                           |
| STUN / TURN                  | `stun-turn-tester`   | `stun-check`       | The name "STUN / TURN" doesn’t say what it does                           |
| RSS                          | `rss-feed-viewer`    | `rss-analyze`      | The name "RSS" alone is too vague; rename on screen to "RSS feed viewer"? |
| SSL/TLS checker              | `ssl-tls-checker`    | `ssl-check`        |                                                                           |
| WHOIS lookup                 | `whois-lookup`       | `whois-lookup`     |                                                                           |
| Link preview (Open Graph)    | `link-preview`       | `og-preview`       | Brackets in the name                                                      |
| robots.txt & sitemap checker | `robots-txt-checker` | `robots-check`     | Shorter; the page also checks the sitemap                                 |
| Temp email checker           | `temp-email-checker` | `temp-email-check` |                                                                           |
| Free email checker           | `free-email-checker` | `free-email-check` |                                                                           |

### Calculator

| Name on screen           | Address                   | Today                     | Why it differs from the name                                         |
| ------------------------ | ------------------------- | ------------------------- | -------------------------------------------------------------------- |
| Timestamp converter      | `timestamp-converter`     | `timestamp-convert`       |                                                                      |
| SemVer calculator        | `semver-calculator`       | `semver-check`            |                                                                      |
| Subnet / CIDR calculator | `subnet-calculator`       | `ip-cidr`                 | The slash in "Subnet / CIDR"; "subnet calculator" is the search term |
| Subnet splitter          | `subnet-splitter`         | `developer-split-subnet`  |                                                                      |
| IP range to CIDR         | `ip-range-to-cidr`        | `developer-range-to-cidr` |                                                                      |
| IP address converter     | `ip-address-converter`    | `developer-convert`       |                                                                      |
| IPv6 calculator          | `ipv6-calculator`         |                           | New                                                                  |
| chmod calculator         | `chmod-calculator`        | `chmod-calc`              |                                                                      |
| px ⇄ rem / em converter  | `px-to-rem`               | `css-unit-convert`        | The ⇄ and slash; "px to rem" is the search term                      |
| 8px grid calculator      | `8px-grid-calculator`     | `design-grid`             |                                                                      |
| Golden ratio calculator  | `golden-ratio-calculator` | `design-golden-ratio`     |                                                                      |
| Number base converter    | `number-base-converter`   | `number-base-convert`     |                                                                      |

### Reference

| Name on screen         | Address                  | Today                     | Why it differs from the name                                                 |
| ---------------------- | ------------------------ | ------------------------- | ---------------------------------------------------------------------------- |
| Regex patterns         | `regex-patterns`         | `developer-patterns`      |                                                                              |
| HTTP status codes      | `http-status-codes`      | `http-status-ref`         |                                                                              |
| MIME type lookup       | `mime-type-lookup`       | `mime-ref`                |                                                                              |
| Browser info           | `browser-info`           | `developer-browser`       |                                                                              |
| Keyboard inspector     | `keyboard-inspector`     | `developer-keyboard`      |                                                                              |
| HTTP headers reference | `http-headers-reference` | `developer-reference`     |                                                                              |
| Git command reference  | `git-command-reference`  | `developer-git-reference` |                                                                              |
| ASCII table            | `ascii-table`            | `ascii-ref`               |                                                                              |
| Unicode                | `unicode-lookup`         | `uni-lookup`              | The name "Unicode" alone is too vague; rename on screen to "Unicode lookup"? |
| Content types          | `content-types`          | `content-type-ref`        |                                                                              |

### Generator

| Name on screen            | Address                   | Today               | Why it differs from the name              |
| ------------------------- | ------------------------- | ------------------- | ----------------------------------------- |
| UUID generator            | `uuid-generator`          | `id-uuid`           |                                           |
| Nano ID generator         | `nano-id-generator`       | `id-nanoid`         |                                           |
| Random string generator   | `random-string-generator` | `random-string`     |                                           |
| Secret key generator      | `secret-key-generator`    | `random-key`        |                                           |
| 2FA code generator (TOTP) | `totp-generator`          | `totp-code`         | Brackets in the name, and a leading digit |
| Key pair generator        | `key-pair-generator`      | `keys-generate`     |                                           |
| SSH key generator         | `ssh-key-generator`       | `ssh-generate`      |                                           |
| RSA key generator         | `rsa-key-generator`       | `rsa-generate`      |                                           |
| Code to image             | `code-to-image`           | `design-code-image` |                                           |
| Color picker              | `color-picker`            | `color-picker`      |                                           |
| CSS clamp() generator     | `css-clamp-generator`     | `design-clamp`      |                                           |

### Playground

| Name on screen        | Address                 | Today               | Why it differs from the name |
| --------------------- | ----------------------- | ------------------- | ---------------------------- |
| Regex tester          | `regex-tester`          | `regex-test`        | Split from "Find & replace"  |
| Regex splitter        | `regex-splitter`        | `developer-split`   |                              |
| Regex match extractor | `regex-match-extractor` | `developer-extract` |                              |

### Code playground

| Name on screen             | Address                  | Today            | Why it differs from the name                               |
| -------------------------- | ------------------------ | ---------------- | ---------------------------------------------------------- |
| HTML / CSS / JS playground | `html-css-js-playground` | `web-live`       | Shown as "HTML / CSS / JS playground" and "CSS playground" |
| JavaScript playground      | `javascript-playground`  | `web-run-js`     |                                                            |
| Code playground            | `code-playground`        | `web-playground` |                                                            |

### Compare

| Name on screen | Address     | Today       | Why it differs from the name |
| -------------- | ----------- | ----------- | ---------------------------- |
| Text diff      | `text-diff` | `text-diff` |                              |

### Hex

| Name on screen       | Address         | Today       | Why it differs from the name   |
| -------------------- | --------------- | ----------- | ------------------------------ |
| Hex viewer           | `hex-viewer`    | `file-hex`  |                                |
| File hash / checksum | `file-checksum` | `hash-file` | The slash in "hash / checksum" |

### Checker

| Name on screen   | Address            | Today             | Why it differs from the name |
| ---------------- | ------------------ | ----------------- | ---------------------------- |
| Contrast checker | `contrast-checker` | `design-contrast` |                              |

### Designer

| Name on screen              | Address            | Today               | Why it differs from the name                                                                          |
| --------------------------- | ------------------ | ------------------- | ----------------------------------------------------------------------------------------------------- |
| Open graph image (1200×630) | `open-graph-image` | `social-open-graph` | Shown as "Open graph image (1200×630)" and "Open graph image"; the size doesn’t belong in the address |

### Table

| Name on screen | Address      | Today      | Why it differs from the name |
| -------------- | ------------ | ---------- | ---------------------------- |
| HAR viewer     | `har-viewer` | `har-view` |                              |

### Browser

| Name on screen | Address        | Today       | Why it differs from the name |
| -------------- | -------------- | ----------- | ---------------------------- |
| Email reader   | `email-reader` | `mail-read` |                              |

## Text

### Transform

| Name on screen           | Address                    | Today                   | Why it differs from the name |
| ------------------------ | -------------------------- | ----------------------- | ---------------------------- |
| Text cleaner             | `text-cleaner`             | `text-clean`            |                              |
| Text analyzer            | `text-analyzer`            | `text-analyze`          |                              |
| Word counter             | `word-counter`             | `text-word-count`       |                              |
| Character counter        | `character-counter`        | `text-character-count`  |                              |
| Reading time             | `reading-time`             | `text-reading-time`     |                              |
| Remove duplicate lines   | `remove-duplicate-lines`   | `text-duplicate-lines`  |                              |
| Sort lines               | `sort-lines`               | `text-sort-lines`       |                              |
| Reverse lines            | `reverse-lines`            | `text-reverse-lines`    |                              |
| Remove empty lines       | `remove-empty-lines`       | `text-empty-lines`      |                              |
| Extract URLs             | `extract-urls`             | `text-extract-urls`     |                              |
| Extract emails           | `extract-emails`           | `text-extract-emails`   |                              |
| Extract hashtags         | `extract-hashtags`         | `text-extract-hashtags` |                              |
| Extract mentions         | `extract-mentions`         | `text-extract-mentions` |                              |
| Case converter           | `case-converter`           | `text-case`             |                              |
| Line numbers             | `line-numbers`             | `text-add-line-numbers` |                              |
| Markdown link extractor  | `markdown-link-extractor`  | `md-links`              |                              |
| Duplicate word finder    | `duplicate-word-finder`    | `text-duplicate-words`  |                              |
| Repeated phrase finder   | `repeated-phrase-finder`   | `text-repeated-phrases` |                              |
| Shuffle lines            | `shuffle-lines`            | `text-shuffle-lines`    |                              |
| Trim whitespace          | `trim-whitespace`          | `text-trim-whitespace`  |                              |
| Remove extra spaces      | `remove-extra-spaces`      | `text-extra-spaces`     |                              |
| Strip HTML tags          | `strip-html-tags`          | `text-strip-tags`       |                              |
| Smart quotes to straight | `smart-quotes-to-straight` | `text-straight-quotes`  |                              |
| Extract numbers          | `extract-numbers`          | `text-extract-numbers`  |                              |
| Extract phone numbers    | `extract-phone-numbers`    | `text-extract-phones`   |                              |
| Sentence counter         | `sentence-counter`         | `text-sentence-count`   |                              |
| Paragraph counter        | `paragraph-counter`        | `text-paragraph-count`  |                              |
| Line counter             | `line-counter`             | `text-line-count`       |                              |
| Fancy text generator     | `fancy-text-generator`     | `fancy-generate`        |                              |
| Fancy text to plain text | `fancy-text-to-plain-text` | `fancy-decode`          |                              |
| Text redactor            | `text-redactor`            | `redact-text`           |                              |
| Leet text                | `leet-text`                | `leet-encode`           |                              |
| Text art                 | `text-art`                 | `art-generate`          |                              |
| Token counter            | `token-counter`            | `token-count`           |                              |
| Encrypt text             | `encrypt-text`             | `aes-encrypt`           |                              |
| Decrypt text             | `decrypt-text`             | `aes-decrypt`           |                              |

### Source and preview

| Name on screen         | Address                  | Today          | Why it differs from the name |
| ---------------------- | ------------------------ | -------------- | ---------------------------- |
| Markdown editor        | `markdown-editor`        | `md-preview`   |                              |
| Markdown to HTML       | `markdown-to-html`       | `md-to-html`   |                              |
| HTML to Markdown       | `html-to-markdown`       | `md-from-html` |                              |
| Markdown TOC generator | `markdown-toc-generator` | `md-toc`       |                              |
| Markdown formatter     | `markdown-formatter`     | `md-format`    |                              |

### Compare

| Name on screen | Address         | Today        | Why it differs from the name |
| -------------- | --------------- | ------------ | ---------------------------- |
| Markdown diff  | `markdown-diff` | `md-compare` |                              |

### Builder

| Name on screen | Address       | Today            | Why it differs from the name |
| -------------- | ------------- | ---------------- | ---------------------------- |
| Lorem ipsum    | `lorem-ipsum` | `lorem-generate` |                              |

### Reference

| Name on screen | Address | Today          | Why it differs from the name |
| -------------- | ------- | -------------- | ---------------------------- |
| Emoji          | `emoji` | `emoji-browse` |                              |

## Design

### Generator

| Name on screen             | Address                      | Today                    | Why it differs from the name |
| -------------------------- | ---------------------------- | ------------------------ | ---------------------------- |
| Palette generator          | `palette-generator`          | `color-palette`          |                              |
| Gradient generator         | `gradient-generator`         | `design-gradient`        |                              |
| Shadow generator           | `shadow-generator`           | `design-shadow`          |                              |
| Border radius              | `border-radius`              | `design-border-radius`   |                              |
| Type scale                 | `type-scale`                 | `design-type-scale`      |                              |
| Spacing calculator         | `spacing-calculator`         | `design-spacing`         |                              |
| Text shadow generator      | `text-shadow-generator`      | `design-text-shadow`     |                              |
| Glassmorphism generator    | `glassmorphism-generator`    | `design-glassmorphism`   |                              |
| Neumorphism generator      | `neumorphism-generator`      | `design-neumorphism`     |                              |
| Neo-Brutalism generator    | `neo-brutalism-generator`    | `design-neo-brutalism`   |                              |
| CSS button generator       | `css-button-generator`       | `design-button`          |                              |
| CSS blob generator         | `css-blob-generator`         | `design-blob`            |                              |
| CSS noise generator        | `css-noise-generator`        | `design-css-noise`       |                              |
| Responsive font calculator | `responsive-font-calculator` | `design-responsive-font` |                              |

### Checker

| Name on screen | Address         | Today                  | Why it differs from the name |
| -------------- | --------------- | ---------------------- | ---------------------------- |
| Font pairing   | `font-pairing`  | `design-font-pairing`  |                              |
| Font preview   | `font-preview`  | `design-font-preview`  |                              |
| Bangla fonts   | `bangla-fonts`  | `design-bangla-fonts`  |                              |
| SVG viewer     | `svg-viewer`    | `svg-preview`          |                              |
| SVG inspector  | `svg-inspector` | `design-svg-inspector` |                              |

### Calculator

| Name on screen          | Address                   | Today                 | Why it differs from the name |
| ----------------------- | ------------------------- | --------------------- | ---------------------------- |
| Aspect ratio calculator | `aspect-ratio-calculator` | `design-aspect-ratio` |                              |
| DPI & print size        | `dpi-and-print-size`      | `design-dpi`          |                              |

### Transform

| Name on screen | Address         | Today          | Why it differs from the name |
| -------------- | --------------- | -------------- | ---------------------------- |
| SVG optimizer  | `svg-optimizer` | `svg-optimize` |                              |

### Diagram

| Name on screen   | Address            | Today            | Why it differs from the name |
| ---------------- | ------------------ | ---------------- | ---------------------------- |
| Mermaid renderer | `mermaid-renderer` | `mermaid-render` |                              |

## Files

### Browser

| Name on screen        | Address                 | Today             | Why it differs from the name |
| --------------------- | ----------------------- | ----------------- | ---------------------------- |
| ZIP extractor         | `zip-extractor`         | `zip-extract`     |                              |
| ZIP creator           | `zip-creator`           | `zip-create`      |                              |
| File size analyzer    | `file-size-analyzer`    | `file-sizes`      |                              |
| Batch rename          | `batch-rename`          | `file-rename`     |                              |
| Duplicate file finder | `duplicate-file-finder` | `file-duplicates` |                              |
| Folder overview       | `folder-overview`       | `file-folder`     |                              |
| Archive browser       | `archive-browser`       | `zip-browse`      |                              |

### Hex

| Name on screen     | Address              | Today              | Why it differs from the name |
| ------------------ | -------------------- | ------------------ | ---------------------------- |
| File inspector     | `file-inspector`     | `inspect-file`     |                              |
| File type detector | `file-type-detector` | `file-type`        |                              |
| File compare       | `file-compare`       | `file-compare`     |                              |
| Encrypt file       | `encrypt-file`       | `aes-file-encrypt` |                              |
| Decrypt file       | `decrypt-file`       | `aes-file-decrypt` |                              |

## Utilities

### Calculator

| Name on screen                 | Address                     | Today                      | Why it differs from the name           |
| ------------------------------ | --------------------------- | -------------------------- | -------------------------------------- |
| Scientific calculator          | `scientific-calculator`     | `utility-scientific`       |                                        |
| Scientific calculator Pro      | `scientific-calculator-pro` | New                        |                                        |
| Unix timestamp                 | `unix-timestamp`            | New                        |                                        |
| ISO 8601 formatter             | `iso-8601-formatter`        | New                        |                                        |
| Viewport unit calculator       | `viewport-unit-calculator`  | New                        |                                        |
| Unit converter                 | `unit-converter`            | `utility-measure`          |                                        |
| Length converter               | `length-converter`          | `utility-length`           |                                        |
| Weight converter               | `weight-converter`          | `utility-weight`           |                                        |
| Temperature converter          | `temperature-converter`     | `utility-temperature`      |                                        |
| Speed converter                | `speed-converter`           | `utility-speed`            |                                        |
| Area converter                 | `area-converter`            | `utility-area`             |                                        |
| Volume converter               | `volume-converter`          | `utility-volume`           |                                        |
| Bytes converter                | `bytes-converter`           | `unit-data`                |                                        |
| Percentage calculator          | `percentage-calculator`     | `utility-percentage`       |                                        |
| Percentage change              | `percentage-change`         | `utility-percent-change`   |                                        |
| Ratio calculator               | `ratio-calculator`          | `utility-ratio`            |                                        |
| Compound interest              | `compound-interest`         | `utility-compound`         |                                        |
| CAGR calculator                | `cagr-calculator`           | `utility-cagr`             |                                        |
| Loan calculator                | `loan-calculator`           | `utility-loan`             |                                        |
| EMI calculator                 | `emi-calculator`            | `utility-emi`              |                                        |
| Discount calculator            | `discount-calculator`       | `utility-discount`         |                                        |
| Tip calculator                 | `tip-calculator`            | `utility-tip`              |                                        |
| Time calculator                | `time-calculator`           | `utility-time-calculator`  |                                        |
| Date difference                | `date-difference`           | `timestamp-diff`           |                                        |
| Time zone converter            | `time-zone-converter`       | `unit-timezone`            |                                        |
| Resolution calculator          | `resolution-calculator`     | `utility-resolution`       |                                        |
| Simple interest                | `simple-interest`           | `utility-simple-interest`  |                                        |
| SIP calculator                 | `sip-calculator`            | `utility-sip`              |                                        |
| Inflation calculator           | `inflation-calculator`      | `utility-inflation`        |                                        |
| Savings goal calculator        | `savings-goal-calculator`   | `utility-savings-goal`     |                                        |
| Rule of 72                     | `rule-of-72`                | `utility-rule-of-72`       |                                        |
| Unit price comparison          | `unit-price-comparison`     | `utility-unit-price`       |                                        |
| VAT / GST / sales tax          | `sales-tax-calculator`      | `utility-sales-tax`        | The slashes in "VAT / GST / sales tax" |
| Average calculator             | `average-calculator`        | `utility-average`          |                                        |
| Weighted average               | `weighted-average`          | `utility-weighted-average` |                                        |
| Prime number checker           | `prime-number-checker`      | `utility-prime`            |                                        |
| GCD & LCM calculator           | `gcd-and-lcm-calculator`    | `utility-gcd-lcm`          |                                        |
| Factorial calculator           | `factorial-calculator`      | `utility-factorial`        |                                        |
| Exponent & root calculator     | `exponent-calculator`       | `utility-power-root`       | Shorter                                |
| Logarithm calculator           | `logarithm-calculator`      | `utility-logarithm`        |                                        |
| Modulo calculator              | `modulo-calculator`         | `utility-modulo`           |                                        |
| Quadratic equation solver      | `quadratic-equation-solver` | `utility-quadratic`        |                                        |
| Fraction calculator            | `fraction-calculator`       | `utility-fraction`         |                                        |
| Split bill calculator          | `split-bill-calculator`     | `utility-split-bill`       |                                        |
| Proportion calculator          | `proportion-calculator`     | `utility-proportion`       |                                        |
| Mortgage calculator            | `mortgage-calculator`       | `utility-mortgage`         |                                        |
| Week number                    | `week-number`               | `utility-week-number`      |                                        |
| Relative time                  | `relative-time`             | `utility-relative-time`    |                                        |
| Duration calculator            | `duration-calculator`       | `utility-duration`         |                                        |
| Working days calculator        | `working-days-calculator`   | `utility-working-days`     |                                        |
| Add / subtract days            | `add-subtract-days`         | `timestamp-add`            |                                        |
| Roman numeral converter        | `roman-numeral-converter`   | `utility-roman`            |                                        |
| Number to words                | `number-to-words`           | `utility-number-words`     |                                        |
| Amount in words (check writer) | `amount-in-words`           | `utility-amount-words`     | Brackets in the name                   |
| BMI calculator                 | `bmi-calculator`            | `utility-bmi`              |                                        |
| Calorie calculator (TDEE)      | `tdee-calculator`           | `utility-tdee`             | Brackets in the name                   |
| Age calculator                 | `age-calculator`            | `utility-age`              |                                        |
| Life countdown                 | `life-countdown`            |                            |                                        |
| Fuel cost calculator           | `fuel-cost-calculator`      | `utility-fuel`             |                                        |
| Electricity cost calculator    | `electricity-cost`          | `utility-electricity`      | Shorter                                |
| Running pace calculator        | `running-pace-calculator`   | `utility-running-pace`     |                                        |
| Hourly ↔ annual salary         | `salary-converter`          | `utility-salary`           | The ↔ sign                             |
| ROI calculator                 | `roi-calculator`            | `utility-roi`              |                                        |
| Freelance rate calculator      | `freelance-rate-calculator` | `utility-freelance`        |                                        |
| Vesting schedule               | `vesting-schedule`          | New                        |                                        |
| Funding round calculator       | `funding-round-calculator`  | New                        |                                        |
| Cap table calculator           | `cap-table-calculator`      | New                        |                                        |
| Runway calculator              | `runway-calculator`         | New                        |                                        |
| Unit economics calculator      | `unit-economics-calculator` | New                        |                                        |

### Timer

| Name on screen  | Address           | Today                      | Why it differs from the name |
| --------------- | ----------------- | -------------------------- | ---------------------------- |
| World clock     | `world-clock`     | `tz-world-clock`           |                              |
| Countdown       | `countdown`       | `utility-countdown`        |                              |
| Stopwatch       | `stopwatch`       | `time-stopwatch`           |                              |
| Countdown timer | `countdown-timer` | New                        |                              |
| Pomodoro timer  | `pomodoro-timer`  | `utility-pomodoro`         |                              |
| Metronome       | `metronome`       | `media-workflow-metronome` |                              |

### Generator

| Name on screen          | Address                   | Today                   | Why it differs from the name        |
| ----------------------- | ------------------------- | ----------------------- | ----------------------------------- |
| Random number generator | `random-number-generator` | `utility-random-number` |                                     |
| Random color generator  | `random-color-generator`  | `utility-random-color`  |                                     |
| Random name generator   | `random-name-generator`   | `utility-random-name`   |                                     |
| Random picker           | `random-picker`           | `utility-random-picker` |                                     |
| Dice roller & coin flip | `dice-roller`             | `utility-dice`          | Shorter; the page also flips a coin |
| QR code generator       | `qr-code-generator`       | `qr-create`             |                                     |
| Wi-Fi QR code           | `wifi-qr-code`            | New                     | "wifi" is what people type          |
| Contact QR code         | `contact-qr-code`         | New                     |                                     |
| Barcode generator       | `barcode-generator`       | `utility-barcode`       |                                     |
| EAN-13 barcode          | `ean-13-barcode`          | `utility-ean-13`        |                                     |
| UPC-A barcode           | `upc-a-barcode`           | `utility-upc-a`         |                                     |

### Record

| Name on screen             | Address                 | Today                  | Why it differs from the name                          |
| -------------------------- | ----------------------- | ---------------------- | ----------------------------------------------------- |
| Tone generator             | `tone-generator`        | `media-workflow-tone`  |                                                       |
| White / pink / brown noise | `white-noise-generator` | `media-workflow-noise` | The slashes; the page also makes pink and brown noise |

### Scanner

| Name on screen        | Address           | Today     | Why it differs from the name     |
| --------------------- | ----------------- | --------- | -------------------------------- |
| Image QR code scanner | `qr-code-scanner` | `qr-read` | "Image" adds nothing to remember |

## Business

### Document

| Name on screen             | Address                     | Today                | Why it differs from the name    |
| -------------------------- | --------------------------- | -------------------- | ------------------------------- |
| Invoice generator          | `invoice-generator`         | `business-invoice`   |                                 |
| Receipt generator          | `receipt-generator`         | `business-receipt`   |                                 |
| Quote / estimate generator | `quote-generator`           | `business-quote`     | The slash in "Quote / estimate" |
| Simple bill generator      | `simple-bill-generator`     | `business-bill`      |                                 |
| Expense report             | `expense-report`            | `business-expense`   |                                 |
| Packing slip               | `packing-slip`              | `business-packing`   |                                 |
| Timesheet to invoice       | `timesheet-to-invoice`      | `business-timesheet` |                                 |
| Purchase order generator   | `purchase-order-generator`  | `business-purchase`  |                                 |
| Proforma invoice           | `proforma-invoice`          | `business-proforma`  |                                 |
| Credit note                | `credit-note`               | `business-credit`    |                                 |
| Email signature generator  | `email-signature-generator` | new                  |                                 |
| Email templates            | `email-templates`           | new                  |                                 |
| Resume builder             | `resume-builder`            | new                  |                                 |

### Calculator

| Name on screen             | Address                      | Today                     | Why it differs from the name |
| -------------------------- | ---------------------------- | ------------------------- | ---------------------------- |
| Profit margin calculator   | `profit-margin-calculator`   | `utility-margin`          |                              |
| Markup calculator          | `markup-calculator`          | `utility-markup`          |                              |
| Break-even calculator      | `break-even-calculator`      | `utility-break-even`      |                              |
| Revenue calculator         | `revenue-calculator`         | `utility-revenue`         |                              |
| Commission calculator      | `commission-calculator`      | `utility-commission`      |                              |
| ROAS calculator            | `roas-calculator`            | `utility-roas`            |                              |
| Conversion rate calculator | `conversion-rate-calculator` | `utility-conversion-rate` |                              |
| CTR calculator             | `ctr-calculator`             | `utility-ctr`             |                              |
| CPM calculator             | `cpm-calculator`             | `utility-cpm`             |                              |
| CPC calculator             | `cpc-calculator`             | `utility-cpc`             |                              |

## Social

### Designer

| Name on screen       | Address                | Today                    | Why it differs from the name |
| -------------------- | ---------------------- | ------------------------ | ---------------------------- |
| Social image resizer | `social-image-resizer` | `social-image-resizer`   |                              |
| Instagram post       | `instagram-post`       | `social-instagram-post`  |                              |
| Instagram story      | `instagram-story`      | `social-instagram-story` |                              |
| X post               | `x-post`               | `social-x-post`          |                              |
| X header             | `x-header`             | `social-x-header`        |                              |
| LinkedIn post        | `linkedin-post`        | `social-linkedin-post`   |                              |
| LinkedIn banner      | `linkedin-banner`      | `social-linkedin-banner` |                              |
| YouTube banner       | `youtube-banner`       | `social-youtube-banner`  |                              |

### Composer

| Name on screen           | Address                    | Today                      | Why it differs from the name                                           |
| ------------------------ | -------------------------- | -------------------------- | ---------------------------------------------------------------------- |
| Social character counter | `social-character-counter` | `social-character-counter` |                                                                        |
| Caption formatter        | `caption-formatter`        | `social-caption`           |                                                                        |
| Line break formatter     | `line-break-formatter`     | `social-line-breaks`       |                                                                        |
| Hashtag formatter        | `hashtag-formatter`        | `social-hashtags`          |                                                                        |
| Thread splitter          | `thread-splitter`          | `social-thread`            |                                                                        |
| Share                    | `share-text`               | `text-share`               | The name "Share" alone is too vague; rename on screen to "Share text"? |

### Request

| Name on screen | Address         | Today         | Why it differs from the name |
| -------------- | --------------- | ------------- | ---------------------------- |
| URL shortener  | `url-shortener` | `url-shorten` |                              |

## Security

### Generator

| Name on screen          | Address                   | Today                 | Why it differs from the name |
| ----------------------- | ------------------------- | --------------------- | ---------------------------- |
| Password generator      | `password-generator`      | `password-generate`   |                              |
| Passphrase generator    | `passphrase-generator`    | `passphrase-generate` |                              |
| Random hex generator    | `random-hex-generator`    | `random-hex`          |                              |
| Random Base64 generator | `random-base64-generator` | New                   |                              |
| PIN generator           | `pin-generator`           | `random-pin`          |                              |
| Password hash generator | `password-hash-generator` | New                   |                              |

### Transform

| Name on screen      | Address               | Today          | Why it differs from the name |
| ------------------- | --------------------- | -------------- | ---------------------------- |
| Checksum            | `checksum`            | `check-crc`    |                              |
| ASN.1 inspector     | `asn-1-inspector`     | `asn-inspect`  |                              |
| Certificate decoder | `certificate-decoder` | `cert-details` |                              |

## Media

### Video

| Name on screen               | Address                    | Today                             | Why it differs from the name |
| ---------------------------- | -------------------------- | --------------------------------- | ---------------------------- |
| Video metadata               | `video-metadata`           | `media-workflow-video-metadata`   |                              |
| Video frame extractor        | `video-frame-extractor`    | `media-workflow-video-frames`     |                              |
| Video thumbnails             | `video-thumbnails`         | `media-workflow-video-thumbnails` |                              |
| Video to GIF                 | `video-to-gif`             | `media-workflow-video-to-gif`     |                              |
| Extract audio from video     | `extract-audio-from-video` | `media-workflow-extract-audio`    |                              |
| Trim video                   | `trim-video`               | `media-workflow-video-trim`       |                              |
| Crop video                   | `crop-video`               | `media-workflow-video-crop`       |                              |
| Compress video               | `compress-video`           | `media-workflow-video-compress`   |                              |
| Resize video                 | `resize-video`             | `media-workflow-video-resize`     |                              |
| Remove audio from video      | `remove-audio-from-video`  | `media-workflow-video-mute`       |                              |
| Rotate / flip video          | `rotate-video`             | `media-workflow-video-rotate`     | The slash in "Rotate / flip" |
| Change video speed           | `change-video-speed`       | `media-workflow-video-speed`      |                              |
| Video converter (WebM / MP4) | `video-converter`          | `media-workflow-video-convert`    | Brackets in the name         |
| Video metadata cleaner       | `video-metadata-cleaner`   | `video-clean`                     |                              |

### Audio

| Name on screen            | Address                  | Today                            | Why it differs from the name |
| ------------------------- | ------------------------ | -------------------------------- | ---------------------------- |
| Audio inspector           | `audio-inspector`        | `media-workflow-audio-inspector` |                              |
| Waveform viewer           | `waveform-viewer`        | `media-workflow-waveform`        |                              |
| Audio trimmer             | `audio-trimmer`          | `media-workflow-audio-trim`      |                              |
| Audio spectrogram         | `audio-spectrogram`      | `media-workflow-spectrogram`     |                              |
| Change audio volume       | `change-audio-volume`    | `media-workflow-audio-volume`    |                              |
| Audio fade in / out       | `audio-fade`             | `media-workflow-audio-fade`      | The slash in "in / out"      |
| Change audio speed        | `change-audio-speed`     | `media-workflow-audio-speed`     |                              |
| Change tempo (keep pitch) | `change-tempo`           | `media-workflow-tempo`           | Brackets in the name         |
| Pitch shifter             | `pitch-shifter`          | `media-workflow-pitch`           |                              |
| Reverse audio             | `reverse-audio`          | `media-workflow-audio-reverse`   |                              |
| Normalize audio           | `normalize-audio`        | `media-workflow-normalize`       |                              |
| Remove silence            | `remove-silence`         | `media-workflow-remove-silence`  |                              |
| Stereo ↔ mono             | `stereo-to-mono`         | `media-workflow-channels`        | The ↔ sign                   |
| Audio to WAV converter    | `audio-to-wav-converter` | `media-workflow-audio-to-wav`    |                              |
| Audio joiner              | `audio-joiner`           | `media-workflow-audio-join`      |                              |

### Record

| Name on screen      | Address               | Today                            | Why it differs from the name |
| ------------------- | --------------------- | -------------------------------- | ---------------------------- |
| Screen recorder     | `screen-recorder`     | `media-workflow-screen-recorder` |                              |
| Webcam recorder     | `webcam-recorder`     | `media-workflow-webcam-recorder` |                              |
| Voice recorder      | `voice-recorder`      | `media-workflow-voice-recorder`  |                              |
| Frequency sweep     | `frequency-sweep`     | `media-workflow-sweep`           |                              |
| Binaural beats      | `binaural-beats`      | `media-workflow-binaural`        |                              |
| DTMF tone generator | `dtmf-tone-generator` | `media-workflow-dtmf`            |                              |
