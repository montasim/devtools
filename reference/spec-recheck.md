# Recheck against the 02:03 design spec

**Decision (16 Dec 2026):** keep each tool’s own content. The design spec draws these 67 tools from the app, and the current spec matches the app for all of them.

Each group was compared in turn, one after another. The reference is the spec saved at 02:03, before any app-derived data was added. Score = average grayscale difference of the main area, 0–255. Up to 6 is the baseline (the example pages themselves score up to 6).

For each listed tool, decide: **keep the app** (the spec should show this tool’s own content) or **fix the app** to match the 02:03 drawing.

## AI tools — 17 tools, 6 differ

| Tool | Score | Why |
|---|---|---|
| image-workflow-cutout | 19.2 | App shows the tool’s effect (cut-out, rotated, mirrored, crop). Spec drew the plain photo. |
| social-profile-picture | 9.2 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |
| social-youtube-thumbnail | 21.3 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |
| social-image-maker | 8.6 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |
| social-caption-image | 26.4 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |
| pdf-to-text | 12.5 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |

## Images — 95 tools, 8 differ

| Tool | Score | Why |
|---|---|---|
| image-workflow-crop | 6.8 | App shows the tool’s effect (cut-out, rotated, mirrored, crop). Spec drew the plain photo. |
| image-workflow-rotate | 11.3 | App shows the tool’s effect (cut-out, rotated, mirrored, crop). Spec drew the plain photo. |
| image-workflow-flip | 8.1 | App shows the tool’s effect (cut-out, rotated, mirrored, crop). Spec drew the plain photo. |
| design-background | 13.8 | App fixed this session: it drew a blank card. Spec drew the shadow example. |
| design-mesh-gradient | 11.6 | App fixed this session: it drew a blank card. Spec drew the shadow example. |
| image-to-ascii | 21.8 | App shows the image next to its output. Spec drew the JWT example. |
| b64-from-file | 21.8 | App shows the image next to its output. Spec drew the JWT example. |
| pdf-workflow-images-to-pdf | 11.2 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |

## PDF — 60 tools, 25 differ

| Tool | Score | Why |
|---|---|---|
| pdf-workflow-metadata-info | 13 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-metadata | 12.6 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-size-analyzer | 12.2 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-structure | 12.4 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-page-count | 12.4 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-page-size | 12.4 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-version | 12.2 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-fonts | 12.3 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-attachments | 12.4 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-color-spaces | 12.5 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-word-count | 12.3 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-to-html | 12.7 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-to-markdown | 12.8 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-unlock | 12.4 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-protect | 12.3 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-change-password | 12.7 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-restrict | 12.3 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-word-to-pdf | 7.2 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-excel-to-pdf | 8.3 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-html-to-pdf | 7.7 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-to-webp | 6.5 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-to-jpg | 6.5 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-to-png | 6.5 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-resize | 6.5 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |
| pdf-workflow-margins | 6.5 | App shows the page with the tool’s own result (one file, report table or text). Spec drew the example: one page, or three merged files. |

## Data — 40 tools, 0 differ

All within the baseline.

## Developer — 131 tools, 3 differ

| Tool | Score | Why |
|---|---|---|
| rsa-generate | 7.2 | App shows the key pair. Spec drew the password example. |
| color-picker | 7.6 | App fixed this session: it drew a blank card. Spec drew the shadow example. |
| social-open-graph | 23.3 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |

## Text — 44 tools, 0 differ

All within the baseline.

## Design — 22 tools, 8 differ

| Tool | Score | Why |
|---|---|---|
| color-palette | 9.4 | App fixed this session: it drew a blank card. Spec drew the shadow example. |
| design-gradient | 14.9 | App fixed this session: it drew a blank card. Spec drew the shadow example. |
| design-border-radius | 6.8 | App fixed this session: it drew a blank card. Spec drew the shadow example. |
| design-glassmorphism | 10.4 | App fixed this session: it drew a blank card. Spec drew the shadow example. |
| design-blob | 7.1 | App fixed this session: it drew a blank card. Spec drew the shadow example. |
| design-font-pairing | 8.2 | App fixed this session: it drew an empty box. Spec drew the contrast example. |
| svg-preview | 10.4 | App fixed this session: it drew an empty box. Spec drew the contrast example. |
| design-svg-inspector | 22.7 | App fixed this session: it drew an empty box. Spec drew the contrast example. |

## Files — 12 tools, 0 differ

All within the baseline.

## Utilities — 76 tools, 7 differ

| Tool | Score | Why |
|---|---|---|
| tz-world-clock | 6.6 | App shows the world clock table. Spec drew the Pomodoro timer. |
| qr-create | 11 | Spec drew the shadow example; the app draws the code. |
| utility-barcode | 6.7 | Spec drew the shadow example; the app draws the code. |
| utility-ean-13 | 9.5 | Spec drew the shadow example; the app draws the code. |
| utility-upc-a | 10.6 | Spec drew the shadow example; the app draws the code. |
| media-workflow-noise | 6.5 | App shows the generator’s waveform. Spec drew the screen recorder. |
| qr-read | 41.5 | The 02:03 spec put this tool under a different page type; the app uses the photo layout. |

## Business — 20 tools, 1 differ

| Tool | Score | Why |
|---|---|---|
| business-invoice | 6.8 | Example page: small drawing differences. |

## Social — 15 tools, 8 differ

| Tool | Score | Why |
|---|---|---|
| social-image-resizer | 8 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |
| social-instagram-post | 12.7 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |
| social-instagram-story | 42.1 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |
| social-x-post | 21.2 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |
| social-x-header | 28.1 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |
| social-linkedin-post | 8.2 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |
| social-linkedin-banner | 31.3 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |
| social-youtube-banner | 21.2 | Spec drew one Instagram post for every social image tool; the app draws each tool’s own size, colours and text. |

## Security — 7 tools, 0 differ

All within the baseline.

## Media — 35 tools, 1 differ

| Tool | Score | Why |
|---|---|---|
| media-workflow-sweep | 6.7 | App shows the generator’s waveform. Spec drew the screen recorder. |

