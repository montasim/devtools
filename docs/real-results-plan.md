# Real results, one group at a time

Most tools in devtools-next still show sample results. This plan replaces them with real
results and connects the backend one group at a time, without changing the UI that is
already built.

## How the work splits

Every tool is made of three kinds of parts. Each is built once and reused:

| Part          | Built                       | Covers                                                                                                                                                 |
| ------------- | --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Shared parts  | once, in the pilot (step 0) | Save and My library, Share link, Email, Work with AI, Download, Copy, History, progress, errors, the REST API route (key, rate limit, one error shape) |
| Layout wiring | once per layout type (19)   | How a layout passes its input, files and settings to an engine and shows the result                                                                    |
| Engine        | once per tool               | The tool's own work, ported from the old repo                                                                                                          |

So the first tool is the slowest, each new layout type costs a little, and from then on most of
the work is porting engines.

The catalog lists 731 tool entries in 13 groups, but only 575 different tools: some tools
appear in more than one group (Image to text is in AI tools and Images). A tool is done once,
in the first group that reaches it; later groups skip it.

## Principles

- **One engine per tool.** The page and the REST API call the same function. Never a second copy.
- **Most engines run in the browser.** Text, data, developer, security, design and utility
  transforms are plain TypeScript and run on the device as you type. The server copy only
  serves the REST API.
- **Only network lookups need the server.** DNS, WHOIS, SSL, HTTP client, link preview,
  email checks and the URL shortener call out from the server.
- **Local files never leave the device.** Images, PDF, media, files, email and the on-device
  AI tasks run in the browser (canvas, workers, WASM, MediaRecorder). They have no REST API,
  as `AGENTS.md` lists.
- **Secrets never go into Save, Share or email.** This already holds and must keep holding.
- **Every package needs an OK before it is installed.** Each group lists its packages; approve
  them when the group starts.

## Coding pattern

### Engines are pure functions

Every tool's work is one function: `run(input, options, { signal, progress })` returns the
result or throws a `ToolError` with a plain-language message.

- No React, store, DOM, `fetch` or `Date.now()` inside. What has side effects is passed in: a
  network tool receives a `lookup` function, a timer receives a clock.
- `signal` cancels the run (typing again or leaving the tool stops it, so a stale result never
  shows); `progress` feeds the shell's progress bar.
- Inputs and results are plain data (text, objects, `Blob`, `ArrayBuffer`), never functions or
  DOM objects, so any engine can run in a worker unchanged.
- Each engine keeps a small `console.assert` self-check, as the existing `src/lib` files do.

### One definition per tool, as plain data

Each tool exports one definition. The page, the REST API, the MCP server and the AI workspace
all read it; none of them repeats it.

```ts
export const caseConverter = defineTool({
    id: 'case-converter',
    description: 'Change text to camelCase, snake_case, Title Case and other styles',
    input: 'text',
    output: 'text',
    options: z.object({
        style: z
            .enum(['camel', 'snake', 'kebab', 'title'])
            .default('camel')
            .describe('Target case'),
    }),
    run: (text, options) => convertCase(text, options.style),
    summary: (result, options) => [`Changed to ${options.style} case`],
    downloads: ['txt'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    examples: [{ input: 'hello world', options: { style: 'camel' }, result: 'helloWorld' }],
});
```

| Field                    | Used by                                                                                                      |
| ------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `description`            | ⌘K, the API docs and the AI workspace, to choose the tool                                                    |
| `options` (zod)          | the page's defaults and controls, the API's request check, and the JSON Schema the AI calls the tool with    |
| `input` / `output` kinds | text, JSON, image, PDF, audio, video or files; lets the AI chain tools (crop → compress)                     |
| `run`                    | the engine                                                                                                   |
| `summary`                | the plain-language steps the AI workspace and History show                                                   |
| `downloads`, `emailText` | Download, Copy, Save, Share and Email, built by the shell                                                    |
| `effects`                | `none`, `network` (asks before calling out) or `secret` (kept out of Save, Share, Email and AI chat history) |
| `runsIn`                 | `page` for quick work, `worker` for heavy work, `model` for on-device AI                                     |
| `examples`               | the API docs, `scripts/check-api.mjs`, and the AI's calling examples                                         |

This needs `zod` (OK it in step 0).

### Side effects only at the edges

- `useToolRun` is the only place a page calls an engine. It picks where the engine runs,
  cancels stale runs, shows progress, and turns a `ToolError` into the error state.
- The REST API route and the AI workspace call the same `run` through the same definition.
- Components only display; they hold no engine logic.

### State

- **Zustand stays for app state**: Library, chats, settings, tool values, history, chosen files,
  recordings and the other existing stores, some kept in the browser.
- **Results are never stored.** They are derived from input and options by `useToolRun`;
  storing them too would make two copies that can disagree.
- **Server data** (Share links, short links, API keys) goes through small typed functions on
  TanStack Start's server functions. TanStack Query is added only if caching becomes a real need.

### Style

- Functional, in plain TypeScript: functions, immutable data and composition. No FP library and
  no Result types everywhere: throw a `ToolError` and catch it in `useToolRun`.
- One job per function, and dependencies passed in rather than imported. The rest of SOLID is
  about classes and isn't forced.
- DRY with a rule of three: two similar tools may stay separate; on the third, pull out the
  shared part. Many conversions look alike but differ in their details.
- Boundaries are enforced in `scripts/check-rules.mjs`: engines (`src/tools`) never import
  React or components, and components never import an engine except through `useToolRun`.
- Folders: `src/tools/<group>/<tool>.ts` for each definition and engine, `src/lib` for shared
  helpers, `src/stores` unchanged.

## Workers

Engines are pure, so any of them can run in a worker. One shared runner decides where:

- **`page`**: quick tools (most text and developer tools) run directly; starting a worker would
  cost more than the work.
- **`worker`**: heavy tools run in one shared **worker pool**, sized to the device's cores minus
  one, so the page stays responsive. An engine module loads into the pool the first time it is
  needed.
- **Batches split across workers.** Batch images, PDF pages and many files go one item per free
  worker, and results are put back in order: 24 images on 8 cores is 3 rounds, not 24 steps.
- **Large files are transferred, not copied**, to the worker.
- **`model`**: each on-device AI model gets its **own dedicated worker**, loaded once and kept.
  Several copies of a model would run out of memory.
- Cancelling (`signal`) stops the work in the worker too.

The pool is built in step 0; Case converter stays on the page, and the first heavy tool proves
the pool.

## The AI workspace

Every tool is usable by the AI assistant with no extra code, because its definition carries
what the assistant needs: the `description` to choose it, the `options` schema (as JSON Schema)
to call it, `input` and `output` kinds to chain it with other tools, `summary` to explain what it
did, and `examples` to call it correctly.

- The assistant runs tools on the device, through `useToolRun` and the worker pool, so a file it
  edits never leaves the browser, as the Privacy Policy says.
- `network` tools ask before calling out; `secret` results never go into the chat history.
- The AI workspace's sample steps are replaced by each run's real `summary`.

## One contract for every page

Each page asks the shell for its result instead of drawing a sample:

```ts
const run = useToolRun(toolId, { input, files, settings });
// run.status: 'empty' | 'work' | 'ready' | 'error' | 'warning'
// run.result, run.progress, run.error, run.summary, run.cancel()
```

The shell already has a slot for every status: the empty drop zone, the work overlay with
progress, the error and warning notices, the file chip and Download. Chosen files come from
`useOpenedFiles(toolId)`.

## Step 0: the pilot tool

One simple text tool, **Case converter**, is built from start to finish, for real. Nothing else
starts until it is done, because every later tool follows its pattern.

1. `defineTool`, `useToolRun` and the worker pool in the shell, and the text-xform layout wired
   to `useToolRun`.
2. The tool's definition and engine, with a `console.assert` self-check.
3. Save → My library → reopen, with the real result.
4. A Share link stored on the server and opened in another browser; Email and Work with AI carry
   the real text.
5. The REST API: the shared route with its key check and rate limit, the tool's endpoint, the
   API tab, and `scripts/check-api.mjs` comparing every documented example with its result.
6. Progress, error, empty and odd-input states seen.
7. The AI workspace finds the tool, calls it from its schema and an example, and shows its
   real summary.
8. The boundary rules added to `scripts/check-rules.mjs`.

Decisions to make in step 0:

1. **Where the server lives.** Recommended: devtools-next's own server routes (TanStack Start),
   so the old repo can be retired.
2. **Where Share links, short links and API keys are stored.** The old repo uses Postgres
   (`drizzle-orm`, `postgres`). My library can stay in the browser.
3. **Hosting and email.** The old repo uses Vercel and Resend; the legal pages already say so.

## Group order

Cheap and server-touching groups first, heavy local-file groups after, AI last. Numbers are
tools per layout type in that group; ✓ marks a layout already wired by an earlier group.

| Step | Group     | Tools | Layouts (tools)                                                                                                                                                                                                                                                                        | Runs in            | Packages                                               |
| ---- | --------- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------------------ |
| 1    | Text      | 70    | text-xform 51, text-doc 9, dev-xform 4, text-diff 2, dev-build 1, dev-play 1, pdf-read 1, dev-ref 1                                                                                                                                                                                    | browser            | `marked`, `turndown`                                   |
| 2    | Data      | 40    | dev-xform ✓ 16, data-table 11, data-json 4, util-calc 3, dev-play ✓ 2, dev-build ✓ 2, text-diff ✓ 1, design-diagram 1                                                                                                                                                                  | browser            | `xlsx`, `yaml`, `smol-toml`                            |
| 3    | Security  | 35    | sec-gen 11, dev-xform ✓ 9, pdf-read ✓ 6, files-hex 4, img-edit 3, text-xform ✓ 1, dev-build ✓ 1                                                                                                                                                                                        | browser            | `hash-wasm`, `@peculiar/x509`                          |
| 4    | Developer | 155   | dev-xform ✓ 55, dev-build ✓ 17, dev-net 14, text-xform ✓ 14, util-calc ✓ 11, dev-ref ✓ 10, sec-gen ✓ 8, dev-play ✓ 4, design-gen 4, dev-code 3, img-batch 3, data-json ✓ 3, text-diff ✓ 2, files-hex ✓ 2, one each of pdf-org, design-check, social-design, data-table ✓, files-browse | browser and server | `sql-formatter`, `js-beautify`, `semver`, `uuid`       |
| 5    | Design    | 45    | design-gen ✓ 24, design-check ✓ 6, util-calc ✓ 5, img-batch ✓ 3, dev-xform ✓ 2, img-edit ✓ 2, dev-code ✓ 1, dev-build ✓ 1, design-diagram ✓ 1                                                                                                                                          | browser            | `@bwip-js/browser`, `mermaid`                          |
| 6    | Utilities | 84    | util-calc ✓ 67, util-timer 5, sec-gen ✓ 5, design-gen ✓ 4, media-rec 2 (already real), img-edit ✓ 1                                                                                                                                                                                    | browser            | none                                                   |
| 7    | Business  | 31    | util-calc ✓ 17, biz-doc 10, design-gen ✓ 2, img-edit ✓ 1, dev-build ✓ 1                                                                                                                                                                                                                | browser            | `pdf-lib`                                              |
| 8    | Social    | 28    | social-design ✓ 14, social-post 6, text-xform ✓ 3, design-gen ✓ 2, dev-xform ✓ 1, dev-build ✓ 1, dev-net ✓ 1                                                                                                                                                                           | browser and server | none                                                   |
| 9    | Files     | 17    | files-browse ✓ 7, files-hex ✓ 7, img-batch ✓ 2, dev-ref ✓ 1                                                                                                                                                                                                                            | browser            | `fflate`                                               |
| 10   | PDF       | 65    | pdf-read ✓ 33, pdf-org ✓ 25, text-doc ✓ 5, img-batch ✓ 1, text-diff ✓ 1                                                                                                                                                                                                                | browser            | `pdf-lib`, `@arshad-shah/qpdf-wasm`                    |
| 11   | Images    | 102   | img-edit ✓ 54, img-batch ✓ 34, design-gen ✓ 7, social-design ✓ 2, dev-xform ✓ 2, pdf-org ✓ 2, media-rec ✓ 1                                                                                                                                                                            | browser            | `@jsquash/avif`, `exifr`, `modern-gif`                 |
| 12   | Media     | 42    | media-audio 16, media-video 14, media-rec ✓ 9, img-batch ✓ 2, util-timer ✓ 1                                                                                                                                                                                                           | browser            | `music-metadata`, `@fix-webm-duration/fix`             |
| 13   | AI tools  | 17    | img-edit ✓ 5, social-design ✓ 5, text-xform ✓ 4, pdf-read ✓ 2, media-audio ✓ 1                                                                                                                                                                                                         | browser            | `@huggingface/transformers`, `@mediapipe/tasks-vision` |

Why this order:

- **Text** proves the pilot's pattern on 70 tools and wires 8 layouts with two small packages.
- **Data, Security and Developer** reuse most of those layouts. Developer brings the network
  lookups (dev-net), the second server piece after Share, with its own rate limit.
- **Design to Social** use layouts that are mostly wired already, so they are mostly engine
  porting.
- **Files, PDF, Images and Media** need no backend but are heavy work in the browser: workers,
  WASM and large files.
- **AI tools** come last: model downloads, workers and memory limits, and no API or Share.

Already real before this plan: recordings (media-rec), the email reader, Create ZIP and PDF Find.

## Inside a group

1. Approve the group's packages.
2. Wire each layout type the group needs that isn't wired yet.
3. Port the engines one section of the group at a time, each with its self-check.
4. Add each tool's REST endpoint (unless `AGENTS.md` lists it as an exception) and its examples
   to `scripts/check-api.mjs`.
5. Update a tool's guide where the real behaviour differs from what it says.
6. Check the group (below), then commit it as one change.

## A group is done when

- Typing or opening a file changes the result in every tool; no sample output is left.
- Slow work shows progress; bad input shows the page's error state in plain language; empty and
  odd inputs (`{}`, `[]`, empty files) never leave a blank section.
- Download, Copy, Save and Share carry the real result (never secrets); a saved item reopens.
- Each REST endpoint returns exactly its documented examples.
- Each tool's definition is complete (description, described options, input and output kinds,
  summary, examples), and the tool works when called the way the AI calls it.
- Heavy tools run in a worker, can be cancelled, and show progress.
- `pnpm run check` passes, and the group's pages are checked at phone, tablet and desktop widths.
