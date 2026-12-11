# Building a new page

Read this before adding or changing a tool page (JSON, XML, CSV, encoders, the security tools…).
Every item is required. A page is not done until **Definition of done** at the end passes.

Reuse what exists. Do not invent a new layout, button, state or animation when one below fits.

## 0. The design spec

- `design/spec/index.html` is the approved design: every page, workspace mode and state at desktop,
  tablet and phone, light and dark. Pages look exactly like it; where it and a rule below disagree,
  the spec wins. `design/spec/tool-ui-manifest.json` lists every tool's settings.
- Open one frame at full size with `design/spec/index.html?shot=<page>,<d|t|p>,<state>,<light|dark>`.
- The plan for building it is `docs/redesign-plan.md`.
- UI is built from components and logic from functions: never draw the same thing twice, never
  copy logic between a page, its REST API and MCP.
- The spec's colours are tokens (`bg-app`, `bg-surface`, `bg-surface-2`, `border-line`,
  `border-line-strong`, `text-ink`, `text-subtle`, `brand` / `brand-soft` / `brand-ink`, `danger`,
  `warn`, `ai`); new code uses them, not `slate-*` or `dark:` pairs. Its basic parts are in
  `src/components/ui` (Button, Input, Segmented `spec`, Switch, Badge, Chip, Kbd, NavRow, Card,
  Callout, WorkspaceHeader, PageHeader, SectionLabel, EmptyState, Skeleton, Progress, CodeBlock,
  ContextMenu), all shown on `/dev/components` (development only). `pnpm check:spec --project
components` compares them with the spec's own CSS; keep it passing when you change one.
- The shell (sidebar, app bar, task bar, menus, dialogs, toasts, Not found and crash pages) is shared:
  pages never draw their own. Right-click on an input or result is `PaneMenu`; every item runs an
  action that also has a key or a button. `pnpm check:spec --project shell` measures the shell.
- File workspaces (images, PDF, media) are built from the mode regions in
  `src/components/workspace/mode.tsx`: `ModeLayout` (tool rail, options strip, canvas, inspector,
  status bar; a bottom rail and a sheet on phones), `DropArea` before a file, `WorkCard` over the
  canvas for slow work, `Banner` for errors and warnings, `InspectorSection` / `KeyValue` /
  `History` in the inspector. Single-image tools share the Photo editor's rail (`EDITOR_RAIL`),
  which carries the picture and its History to the next tool.
- Single-key shortcuts (D download, L share link, H guide, [ sidebar) find the page's controls by
  their labels (`runShortcut` in `shortcuts.ts`): keep Download labelled "Download" and the task
  bar's Guide and Share buttons in `TaskToolbar`. They never fire while typing and can be turned off.

## 1. Register it (routing, catalogue, search)

- **Registry** — `src/features/json/tasks/registry.ts` is the single source of truth:
    - add the tool to `TOOL_IDS` and `TOOLS` (`name`, `icon`, `groups`, `quick`, `defaultTask`,
      `workspace: 'security'` for security-style pages);
    - add each task to `TASK_IDS` and `TASKS` (`id`, `tool`, `slug`, `label`, `description`,
      `icon`, `input`).
- **Address** — tasks live at `/tools/<tool>/<slug>`; a one-task tool lives at `/tools/<tool>`. Group a task
  under the tool it belongs to (password hashing is `/tools/password/hash`, not `/tools/password-hash/hash`).
  If you move a page, add a redirect route for the old address (see `src/routes/password-hash/`).
- **Catalogue** — add a card to `src/features/catalog/tools.ts`. It feeds the Home tools list,
  the All tools menu **and ⌘K search**: a page without a card can't be found by search.

## 2. Layout: right for this page, consistent with the rest

- Pick one of the two layouts, by what the page does:
    - **Input | result** (`SPLIT` in `src/features/security/components/layout.tsx`, or the JSON
      `Workspace`): something is pasted or typed and a result is derived from it. The two panes sit
      flush, split by one line (the spec's look); put `Panel`s straight inside `SPLIT` and it does this;
    - **One card with a settings bar** (`Card` + `Bar`): generators, lists, lookups — settings in
      the bar, results filling the card.
- Think from the user's side: only what this page's job needs, nothing borrowed from another page
  because it was there. No page titles or descriptions inside the page (the navigation and the browser tab name it).
- Full width under the task bar, like every other tool. Cards fill the height.
- **Sizes and spacing** (measure them in the browser):
    - action buttons are 32px (`Button variant="primary" size="sm"`, `CopyChip`, `DownloadButton`);
      dropdowns in bars are 32px (`BarSelect`); segmented switches are 32px;
    - 40px only for a page's one main call to action, where the spec shows it (Home and Games
      heroes, a game's start screen);
    - **8px between outlined buttons** (`gap-2`), the same as Save · Share in the task bar;
    - panel headers 44px; bars use `Bar` (settings wrap on the left, actions stay together on the
      right; on phones the actions get their own row);
    - every password or secret field is `SecretBox` / `SecretField` (tinted box, lock, eye).
- **Save and Share live only in the task bar** (`TaskToolbar`), never in result headers.
- Result headers hold Copy and the split Download (all formats via `DownloadButton`).

## 3. Motion

- Page entrance: `data-enter` / `data-enter-group` on the page's root (cards rise in turn). Tool
  switches replay it because `ToolWorkspace` is keyed by tool — keep it that way.
- New results crossfade in: wrap result areas in `Motion` (security) or `ResultTransition`.
- Lists cascade (`sec-cascade`), changed values settle (`sec-swap`), icons hint on hover (`nudge`).
- Everything sits inside `prefers-reduced-motion: no-preference`; reduced motion shows the plain UI.

## 4. Loading: skeletons only

- **Never** a "Loading…" text or a spinner standing in for a page or a result.
- Page loading: add a case to `PageSkeleton` in `src/features/security/components/skeletons.tsx`
  built from the same parts as the real page at the real sizes (`Bar`, `Btn`, `Select`, `Check`,
  `Range`, `Field`, `Editor`, `PanelShell`, `EmptyState`…). The task bar outline is automatic.
- Slow work (hashing, key generation, network): `WorkSkeleton` — the shape of the result coming.
- Check: render the skeleton in place of the page and compare positions; nothing may jump.

## 5. States: no section is ever blank

- Before input: the "will appear here" state (`Empty` / `Centered`) saying what to do.
  **No sample-data buttons**: no "Sample" in input headers and no "Try it with sample data" in
  empty states (removed app-wide on purpose; don't add them back).
- Search or filter with no matches: `NoMatches` with what to try instead.
- Errors: `ToolError` in place, or the error state of the workspace; unknown addresses and crashes
  are handled by `NotFoundPage` / `ErrorPage` (`src/components/layout/page-states.tsx`).
- Also cover the odd inputs: `{}`, `[]`, header-only CSV, empty documents, nothing selected.

## 6. Save, Share, My library, search

- Save · Share: on unless the task opts out (`library: false`, only with a reason). The page hands
  its result to the shell with `operation.run(…)` (work) or `operation.publish(…)` (live results).
- My library: a saved item must reopen. Pages that can't re-run a saved item show it read-only
  (`SavedReport`).
- Share: Link, Email and Work with AI all work (`emailText` is what Email and the AI tab send).
- **Never put secrets in a save, share or email** — passwords, private keys, the checked password.
  A JWT the user is decoding or has made is the tool's subject, not a secret: it is kept. The key
  or secret that signs or verifies it is left out.
- Search: ⌘K finds the tool and each of its tasks by name.

## 7. Guide

- Every tool has a guide in `src/features/guide/content/<area>.ts` (`tools`): one-line intro, how
  to use it in steps, every setting by its on-screen label, and tips. Write it from the page's
  code: nothing it doesn't do. A task that works differently gets its own entry (`tasks`).
- Pages with real setup (several settings that interact, a connection, a server) also get a tour:
  give those steps a `target` and put `data-guide="<target>"` on visible elements of the page. The
  tour starts from Guide → Take the tour; only the app tour starts by itself, once.
- When you change a page's controls, labels or layout, update its guide (and its tour targets) in
  the same change.

## 8. REST API

Every tool page gets a REST API that does everything the page does (the JSON tool is the model).

**Exception: the video metadata cleaner**. It inspects and rewrites local files in the browser, like the image tools.

**Exception: Mermaid rendering and PNG export**. Diagram rendering uses the browser DOM and canvas. The REST API exposes the editable flowchart structure.

**Exception: the image tools** (resize, compress, convert, edit, favicons, palette, EXIF) and the **QR
reader** have no API. They work on the user's files in the browser and never upload them; an API
would mean sending images to the server.

**Design asset exports** use the browser canvas for PNG, JPEG, WebP and favicon packages. The Design API returns the CSS, text or SVG source for generated assets. Local fonts, SVG rasterization, image simulation and sprite sheets keep file inputs in the browser.
A new page that only works on local files can be exempt in the same way: say so here.

**Exception: PDF tools** reads, edits, renders and exports local files on the device. It has no REST API or Library entry for source files.

**Exception: PDF to text, Image to ASCII art, browser printing and LaTeX compilation.** PDF and image sources are opened locally. Text and Markdown PDF exports use the browser’s print dialog. LaTeX compilation runs in a browser worker and keeps project files local.

**Exception: social image tools.** The image maker, resizer, platform presets, profile pictures, memes and image captions render and export with browser Canvas. They keep source photos and generated images on the device. Social text and link tools have REST endpoints.

**Exception: local file security tools.** File hashing, inspection, encryption and decryption, image redaction, and PDF privacy accept local files and keep their inputs and outputs in the browser. The random value and key pair generators have REST endpoints, with secret results excluded from Library and Share.

**Exception: Files tools and batch image tools.** ZIP creation, browsing and extraction, batch renaming, folder analyses, file comparison, hex viewing and detection, image batch processing and contact sheets keep their source files and results in the browser. They have no REST API or Library or Share payload.

**Exception: local image workflows.** Photo editing, image effects, composition, batch conversion, GIFs, icon packages, embedded PDF images and camera capture work with local inputs and exports. These tasks have no REST API or Library or Share payload.

**Exception: Media files and recordings.** Audio and video inspection, editing and recording keep files, streams and exports on the device. They do not have REST, Library or Share payloads. The audio generators use the same synthesis engine for the workspace and REST API, and Save and Share use the generator settings.

**Exception: browser and keyboard inspection.** Browser capabilities and focused key events describe the current device. They have no REST endpoint or Library or Share payload. Request snippet tools have REST endpoints, but their inputs and outputs can contain credentials and are excluded from Library and Share.

**Exception: redaction restoration** uses an in-memory map of original secrets. The REST API returns redacted text and counts. Restore stays on the device.

**Exception: Email reader** opens EML and Outlook MSG files locally. It has no REST API or Library entry for messages and attachments.

**Exception: on-device AI tasks.** Background removal, upscaling, portrait blur, image OCR, speech to text, translation and the text-by-meaning tasks run models in the browser and keep files and text on the device. They have no REST API; the image and media ones have no Library or Share payload, and the text ones save their result like other text tools.

**Exception: the HAR viewer** works with HAR files opened on the user's device. Raw captures can
contain credentials, bodies and private URLs. It exports a timing-only copy locally and has no API.

**Exception: stopwatch and standalone JavaScript execution**. Elapsed time belongs to the browser session, and arbitrary JavaScript runs only inside the isolated browser runner. Media metadata and checksum file inputs are local; checksum text and hex have a REST API.

**Exception: live countdowns, Pomodoro sessions, and barcode PNG export.** The timers run in the browser and keep their in-progress state out of Library and Share. Barcode creation has an API with SVG output. The browser rasterizes PNG downloads locally.

**Exception: Markdown to PDF and Markdown to Word.** They produce print output or a .docx file in the browser. The Markdown API's `to-html` endpoint returns the same rendered document.

**Business documents** render from the same validated data in the browser and API. For scripts outside the embedded PDF font’s coverage, use browser printing with system fonts. The API returns printable HTML for those documents.

**Exception: the hash cost tester** (`password-cost`) has no API. It times hashing on the user's
device; timing the shared server says nothing about the user's own server, and would be an easy
way to load it.

- **Endpoints** — one list per tool in `src/features/api/<tool>-endpoints.ts` (see `json-endpoints.ts`),
  added to `API_ENDPOINTS` in `src/features/api/endpoints.ts`: each task's slug, options as a zod schema
  with the page's defaults, the `result` shape, the `output` language, `raws` for extra outputs, and
  an example. Run the page's own engine (`runTask`, or `run` for pages without an input); never a
  second copy. Shared pieces (indent, compare, runner) are in `src/features/api/endpoint.ts`.
- **Route** — nothing to add: `src/routes/api/v1/tools/$tool/$slug.ts` serves every list in
  `API_ENDPOINTS` (API key, rate limit, CORS, one error shape), and `openApiDocument` describes it.
- **API tab** — a `<tool>-api` task (slug `api`, `workspace: 'security'`) in a "Use from code" group,
  rendered by `ApiPage` (`src/features/api/components/api-page.tsx`), with an `apiGuide` entry in
  `src/features/guide/content/data-formats.ts` and the `JsonApiSkeleton` case. Save · Share keep the
  call, never the key typed there.
- **Check** — add the tool to `scripts/check-api.mjs`: every documented example must give
  exactly its documented result, plus the error cases.

## Definition of done

- [ ] `node node_modules/typescript/bin/tsc --noEmit -p .` and ESLint (from the repo root) are clean.
- [ ] In the browser at 1440px, 1200px and 375px: layout, 8px button gaps, nothing overflowing.
- [ ] The entrance plays when arriving from another tool; results crossfade.
- [ ] The skeleton matches the page (positions measured), for the page and for slow work.
- [ ] Empty, no-match and error states seen; no blank section (also after odd inputs).
- [ ] Save → appears in My library → reopens; Share link and Email open with the right content.
- [ ] ⌘K finds the tool and each task.
- [ ] Guide opens with the right content; a tour (if any) points at every step's control.
- [ ] Download offers every format, and the files open.
- [ ] `pnpm check:spec --grep <page>/` passes: the page matches its spec frames (1440 × 900,
      820 × 1060, 390 × 844) in light and dark. Add the page to `design/spec/routes.json` first.
