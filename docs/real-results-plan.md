# Real results for every tool

Today most tools in devtools-next show sample results. This plan replaces them with real
results, one area at a time, without changing the UI that is already built.

## Principle

- **One engine per tool.** The page and the REST API call the same function. Never a second copy.
- **Most engines run in the browser.** Text, data, developer, security, design and utility
  transforms are plain TypeScript. They run on the device as you type. The server copy only
  serves the REST API.
- **Only network lookups need the server.** DNS, WHOIS, SSL, HTTP client, link preview,
  email checks and the URL shortener call out from the server.
- **Local files never leave the device.** Images, PDF, media, files, email and the on-device
  AI tasks run in the browser (canvas, workers, WASM, MediaRecorder).
- **Secrets never go into Save, Share or email.** This already holds and must keep holding.

## One contract for every page

Each page asks the shell for its result instead of drawing a sample:

```ts
const run = useToolRun(toolId, { input, file, settings });
// run.status: 'empty' | 'work' | 'ready' | 'error' | 'warning'
// run.result, run.progress, run.error
```

The shell already has a slot for every status: the empty drop zone, the work overlay with
progress, the error and warning notices, the file chip and Download. So most pages only need
wiring, not a redesign. The chosen file (`File`) from the picker is passed in as `file`.

## Order of work

Engines come from the old repo (`E:\WORK\PERSONAL\devtools`, read only). Counts are tools
per page type in devtools-next.

| Step | Area (page types)                                                                               | Tools | Runs in | Packages needed                                                       |
| ---- | ----------------------------------------------------------------------------------------------- | ----- | ------- | --------------------------------------------------------------------- |
| 1    | Text transforms, diffs (`text-xform`, `text-diff`, `text-doc`)                                  | 66    | browser | `marked`, `turndown` for Markdown and HTML                            |
| 2    | Developer transforms and builders (`dev-xform`, `dev-build`, `dev-ref`, `dev-play`, `dev-code`) | 104   | browser | `yaml`, `smol-toml`, `sql-formatter`, `js-beautify`, `semver`, `uuid` |
| 3    | Calculators and timers (`util-calc`, `util-timer`)                                              | 90    | browser | none                                                                  |
| 4    | Data (`data-json`, `data-table`)                                                                | 16    | browser | `xlsx` for spreadsheets                                               |
| 5    | Security generators (`sec-gen`)                                                                 | 17    | browser | `hash-wasm`, `@peculiar/x509`                                         |
| 6    | Design generators and checks (`design-gen`, `design-check`, `design-diagram`)                   | 36    | browser | `@bwip-js/browser` for barcodes, `mermaid` for diagrams               |
| 7    | Business documents, social (`biz-doc`, `social-post`, `social-design`)                          | 30    | browser | `pdf-lib` for PDF export                                              |
| 8    | Network lookups (`dev-net`)                                                                     | 15    | server  | none (Node APIs); needs a rate limit                                  |
| 9    | PDF (`pdf-read`, `pdf-org`)                                                                     | 58    | browser | `pdfjs-dist`, `pdf-lib`, `@arshad-shah/qpdf-wasm` for passwords       |
| 10   | Images (`img-edit`, `img-batch`)                                                                | 89    | browser | `@jsquash/avif`, `exifr`, `modern-gif`                                |
| 11   | Media (`media-audio`, `media-video`, `media-rec`)                                               | 39    | browser | `music-metadata`, `@fix-webm-duration/fix`                            |
| 12   | Files (`files-browse`, `files-hex`)                                                             | 15    | browser | `fflate` for ZIP reading                                              |
| 13   | REST API for steps 1 to 8                                                                       | —     | server  | `zod`                                                                 |
| 14   | On-device AI tasks                                                                              | 17    | browser | `@huggingface/transformers`, `@mediapipe/tasks-vision`                |

The email reader also needs `postal-mime` (EML) and `@kenjiuno/msgreader` (Outlook MSG).

Steps 1 to 5 cover about 290 tools with few packages, so real results reach most of the app
early. Every package needs your OK before it is installed.

## Done means, per step

- Typing or opening a file changes the result; the sample is only the starting example.
- Slow work shows progress; bad input shows the page's error state in plain language.
- Download, Copy, Save and Share carry the real result (never secrets).
- `pnpm run check` passes; the area's pages are checked at phone, tablet and desktop widths.
- Each engine keeps a small `console.assert` self-check, as the existing `src/lib` files do.

## Open questions

1. Which packages from the table may be installed? They can be approved step by step.
2. Should the REST API (step 13) live in devtools-next now, or stay in the old repo until the
   move is finished?
3. The old repo has a database (`drizzle-orm`, `postgres`) for Share links, the URL shortener
   and the Library. Should devtools-next keep these on the device for now?
