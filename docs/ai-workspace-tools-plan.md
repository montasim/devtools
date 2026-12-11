# Running the other tools in the AI Workspace: what it takes

Analysis before building, 2026-12-10. It rests on the routing bench
([tool-routing-bench.md](tool-routing-bench.md)), on reading the workspace code as it is today,
and on two measurements taken for it (the request and its input in one message; the engines'
download size). Nothing here is built yet.

**Short answer.** The hard part is already measured and works: matching a request to one of 412
tool tasks (right first 78%, in the top three 92%), reading the settings it states (74% all
right) and running the task's engine in the browser (408 of 412 give their documented result).
What is missing is the workspace around it. Today the chat only knows files, image and PDF
actions, and file results. Five pieces are needed. In order of risk:

1. **Telling the request from the input** when both come in one message ("format this" plus
   200 lines of JSON, or "base32 decode NBSWY3DP"). Measured: a pasted input kept apart, or one
   typed below the request, after a colon or in quotes, routes as well as a separate input
   (76–77% first). An input typed straight after the request words doesn't split reliably
   (44%), and needs its own handling.
2. **Running a tool task in the chat** through its REST endpoint (`runEndpoint`), the same
   engine the page and the API use.
3. **Showing any result**: text in a language, key/value answers, or a file.
4. **Secrets**: passwords, keys and generated secrets must not stay in the chat history,
   which is kept in IndexedDB.
5. **"Open in its tool" with the settings filled in.** The input can be handed over today. The
   settings can't, except for the 90 JSON-workspace tasks, and adding that is work on each page.

The recommendation is to run tasks in the chat and show their settings in the plan card, where
the person can change them. Then "Open in its tool" only has to carry the input, which already
works.

## How the workspace works today

| Piece    | Where                       | What it does                                                                                                                                                                                                                                                |
| -------- | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actions  | `file-commands/actions.ts`  | 1 list of image and PDF actions, built from the pages' own field definitions (`imageFields`, `PDF_FIELDS`). Each has `accept` (file types), parameters, defaults.                                                                                           |
| Plan     | `file-commands/plan.ts`     | `planRequest(text, file)`: keeps the actions that accept the file, splits the request into steps, ranks them with MiniLM (8), re-ranks by settings (`rerank`), keeps 3, and sets `fits` from a 0.5 cut-off (0.45 for text tools; docs/ai-workspace-e2e.md). |
| Settings | `file-commands/settings.ts` | `fillSettings`, now shared with the tool bench.                                                                                                                                                                                                             |
| Run      | `workspace/run.ts`          | `runAction` calls `runImageJob` or the PDF engines. `runSteps` chains steps on files. `runsInChat` sends pages that need drawing, a camera or a model download to their page instead.                                                                       |
| Chat     | `workspace/chats.ts`        | Messages: user (text + files), plan, result (`summary`, `files`, `text`), note. All in IndexedDB on the device.                                                                                                                                             |
| Page     | `workspace-page.tsx`        | Accepts `image/*,.pdf` only; a request with no file waits for one ("Attach an image or a PDF"). "Open" hands the file and settings to the page through `stageFileImport`.                                                                                   |

Everything is file-shaped: no file, no plan.

## What the tool tasks offer

Counted from `API_ENDPOINTS` (412 tasks that work without the network; 22 that need it are left
out, as in the bench):

|                                                                   |                               Tasks |
| ----------------------------------------------------------------- | ----------------------------------: |
| Take text                                                         | 236 (11 of them two texts: compare) |
| Take JSON                                                         |                                  26 |
| Take nothing (generators, calculators, lists)                     |                                 150 |
| Run by their own `run` function                                   |                                 277 |
| Run by the JSON engine (`runTask`) with settings mapped (`apply`) |                                  90 |
| Run by the JSON engine, no settings                               |                                  45 |
| Result has a language (text, JSON, CSS, SQL …)                    |                                 297 |
| Result is structured only (calculators, analyses: no output text) |                                  99 |
| Result can be a file (`raw`: decoded Base64, QR code SVG …)       |                                  21 |
| Reply holds secrets (`secretReply`: passwords, keys, TOTP)        |                                  18 |
| Need data loaded first (`ready`: word lists, data sets)           |                                  16 |
| Pages of the "security" style / JSON workspace                    |                           254 / 158 |

`runEndpoint(endpoint, body)` checks the body against the zod schema, fills defaults, runs the
engine and returns `{ status, body }` with the `result` the API documents. The bench ran it in the
browser for every task. The browser can't run three regex tasks (`regex/test`, `/split`,
`/extract` use Node's `vm`), and `color/convert` gives a different result there. Those four
open in their page.

## The pieces, in detail

### 1. Request and input in one message

The bench gave the input separately. In a chat, people paste the input into the message or type
it in. Most inputs in the test set are short single lines (482 of 780 with an input: "Hello",
"48 65 6c 6c 6f", "NBSWY3DP"), so typing them inline will be common, not only pasting.

**Measurement.** Every test with one input (744) written as a single message in the ways people
write them, then split back by rules (`splitMessage`, `src/dev/tool-bench/mixed.ts`), then routed
as in the bench (described, narrowed by the split input). `pnpm check:tool-mixed` scores the
split in Node; the bench page scores the routing.

| Message written as                           | Example                               |      Input split back exactly | Right task first / top 3 |
| -------------------------------------------- | ------------------------------------- | ----------------------------: | -----------------------: |
| Input apart (a paste chip)                   | the bench's own setup                 |                          100% |        **77.2% / 90.3%** |
| Input on the lines below                     | `format this json⏎⏎{"a":1}`           |                         99.3% |            76.2% / 89.7% |
| Input on the lines above                     | `{"a":1}⏎⏎format this json`           |                         91.0% |            70.7% / 83.6% |
| After a colon                                | `decode this: eyJhbGci…`              |                         96.1% |            76.5% / 89.4% |
| In quotes                                    | `make it uppercase "hello world"`     |                         98.5% |            77.3% / 90.0% |
| Straight after the words                     | `turn this text into hex bytes Hello` |                         43.9% |            49.1% / 56.1% |
| Same, routed on the whole message, all tasks | (no split)                            |                             – |            64.9% / 84.6% |
| No input at all (generators, calculators)    | `noise with seed 7`                   | 14 of 492 given a false input |            78.5% / 92.1% |

What this says:

- **Pasting and the usual typed forms cost nothing.** Below, after a colon, in quotes: within a
  point of a separate input. A paste chip makes the paste case exact.
- **Input above the request** splits right 91% of the time. When it is wrong, the request and the
  input are swapped, which costs 6 points.
- **An input typed straight after the words can't be split by rules**: "turn this text into hex
  bytes Hello" has no mark where the input starts. A wrong split narrows to the wrong kind and
  hides the right task (49% first). Routing the whole message over all tasks does better (65% /
  85%).
- **Requests without an input** rarely get a false one (14 of 492): trailing numbers, dates,
  versions, colours and addresses are left to the settings reader ("with seed 7", "after
  2025-01-15"), as intended.

**Recommended:**

1. **A paste becomes an input chip** when it is several lines, long, or reads as data (JSON, CSV,
   a JWT …). Typed words stay the request. Text files go in the same chip.
2. **Typed messages are split by the rules** above (lines, colon, quotes).
3. **When only the "straight after" rule finds an input**, route the whole message over every
   task, and show the guessed input in the plan card, where the person can correct it before
   running.
4. Short values inside the words ("is 2.4.0 in ^2.1.0") stay with the settings reader.

### 2. Running a tool task in the chat

- **Actions for tools.** A second list beside the image and PDF actions, built from
  `API_ENDPOINTS`: each endpoint's options turned into parameters (`task-actions.ts` in the
  bench does this today; it moves into `file-commands`). Matching text: tool name, the
  endpoint's own summary, and its description (the "described" setup).
- **Which list.** By input, as measured: an image or a PDF → image and PDF actions; text or a
  text file → text tasks of that kind (`narrow.ts`); nothing → tasks that take no input. They
  are never mixed (mixing cost image and PDF requests 1.7 points in the bench).
- **Run.** `runEndpoint` with the input plus the settings, and `await endpoint.ready?.()`
  first. Its errors (bad JSON, bad option) become the chat's error note.
- **Not in the chat:** the 22 network tasks (as today, the workspace stays on the device), the
  four above, and pages with no endpoint (diagram rendering, the media tools …) unless they
  already are image or PDF actions.
- **Download size (measured).** Built for the browser on its own (minified):
  `API_ENDPOINTS` and what it imports up front come to **about 3 MB, 850 KB gzipped**: the
  endpoint lists (344 KB gz), the shared text engines (YAML, Markdown, HTML parsing: 328 KB gz)
  and a DBML parser (135 KB gz). Big pieces load only for the task that needs them: the DBML
  converter (3 MB gz), the token counter's vocabulary (1 MB gz), the passphrase word list
  (800 KB gz), common passwords (400 KB gz), the barcode library (270 KB gz). So: load the
  endpoint lists with `import()` on the first text request, never with the workspace page, and
  show the "working" skeleton meanwhile. Some of the 850 KB is already in the app's other
  chunks; the real extra is less.
- **Server code must stay out.** The full list imports the network tools' server functions
  (DNS, TLS, fetch through the server). The browser list should be built without the 22 live
  endpoints, so that their server code isn't imported at all.
- **Embedding 412 task texts.** That is done once per session, in batches; 5–10 s on this
  machine by the bench's rate. Keep the vectors in memory, or in IndexedDB keyed by the model
  version.

### 3. Showing results

The result card takes files and a text today. Needed:

- **Text with a language** (297): a code block with Copy and Download in that language, the
  same `output` the API tab uses.
- **Structured only** (99: loan, age, contrast…): label and value rows from the endpoint's
  `result`. Labels need care: the keys are code names (`monthlyPayment`).
- **Files** (21): the endpoint's `raw` body as a `File`, so the existing file chips and
  downloads work and the next step can take it.
- **Chaining text steps** ("format it, then sort the keys"): `runSteps` passes files today; it
  would pass the output text on. Not needed at first.

### 4. Secrets

Chats are stored with their messages in IndexedDB. Today that holds images and PDFs. With
tools it would hold:

- generated secrets (18 tasks: passwords, passphrases, keys, TOTP);
- secrets typed in a request: "decrypt with the password swordfish", "hmac with key …",
  "verify this password".

AGENTS.md: never put secrets in a save, share or email. A chat history is a kind of save.
Proposal: for `secretReply` tasks and settings named password, key, secret or passphrase, keep
the value in memory only, show it once, and store "[hidden]" in the history. Re-running asks
for it again. Decide this before building.

### 5. "Open in its tool" with the settings

| Pages                      | Input handed over today       | Settings handed over                                                       |
| -------------------------- | ----------------------------- | -------------------------------------------------------------------------- |
| Image and PDF              | `stageFileImport`             | Yes (`IncomingSettings`)                                                   |
| JSON workspace (158)       | `loadIntoWorkspace`           | Possible for the 90 with `apply`, through `setOptions`                     |
| Security-style pages (254) | `usePastedInput` (input only) | No: each page keeps its own settings, under its own keys (`usePreference`) |

Filling each page's settings from the chat means mapping the API's option names to each
page's keys, page by page. Running in the chat (piece 2) avoids it: the settings are shown and
changed in the plan card, and "Open in its tool" carries the input only. That is enough to
continue there.

## Proposed order

1. **Measured (done):** request and input in one message; the engines' download size.
2. **Text and no-input tasks, one step, run in the chat:** tool actions from `API_ENDPOINTS`,
   choosing the list by input, the input chip, the plan card with editable settings, result
   cards for text, rows and files, secrets kept out of the history, "Open in its tool" with the
   input. Guide, skeleton and empty states per AGENTS.md.
3. **Then:** text files as input, chained text steps, settings handed to pages (the JSON
   workspace first, via `apply`).

## Decisions (taken 2026-12-10)

- **Tool tasks run in the chat**, with their settings shown and editable in the plan card.
  "Open in its tool" carries the input.
- **Input:** a paste of data becomes an input chip; typed messages are split by rules (below,
  above, colon, quotes); when only the "straight after the words" rule finds an input, the whole
  message is routed over every task and the guessed input is shown for correction.
- **Secrets:** generated secrets and secret settings stay in memory, are shown once, and are
  saved as "[hidden]" in the chat history; re-running asks for them again.
- **Scope:** all 412 tasks that run on the device, from the first release.

## First release (built 2026-12-11)

What the chat does now (`src/features/ai/tool-commands/`, `workspace-page.tsx`, `message-cards.tsx`):

- **Inputs.** Pasted text that is multi-line, longer than 200 characters or reads as data becomes an
  input chip ("Pasted CSV.csv"). Text files can be attached: one, or two to compare, of 1 MB or less,
  not mixed with images or PDFs. Otherwise the message is split (`split.ts`). A guessed split routes
  the whole message over every task, and the plan card shows the input to check. With no input, a
  follow-up works on the last text result.
- **Routing.** The pool is narrowed by input kind. MiniLM ranks it (top 8). Tasks made for the pasted
  kind get +0.06. The settings re-rank images and PDFs use (+0.06 a setting, two at most) runs on
  top. Three options are shown.
- **Running.** The endpoint runs on the device (`runEndpoint`). Validators' answers for bad input
  show as results. Text, label and value rows, and SVG or PNG files are shown. Results that aren't
  secret are kept as a file, so the next request can work on them.
- **Settings.** The plan card has a "Change settings" editor: choices, numbers, text, and `SecretBox`
  for secret settings.
- **Secrets.** Generated secrets, secret settings and checked passwords stay in memory only.
  `withoutSecrets` saves them as "[hidden]".
- **Open in its tool** carries the input only.

Measured in the tool bench (described, narrowed; 1,236 requests):

| Variant                                | First     | Top three |
| -------------------------------------- | --------- | --------- |
| As decided                             | 78.3%     | 92.0%     |
| + kind bonus 0.06                      | 79.3%     | 92.4%     |
| + kind bonus and settings re-rank 0.06 | **79.8%** | **93.0%** |

- The kind bonus gains on pasted data: 80.8% → 84.5% first.
- Naming the pasted kind in the request ("convert to json (CSV)") did worse: 78.9% first.
- Every check is unchanged (`check-tool-*`, `check-api`, `check-model-bench`).

Known limits, seen in the browser:

- Short requests can still miss. For "convert to json" with CSV pasted, CSV → JSON is the third
  option. For "what is 2+2*3", the scientific calculator doesn't rank.
- 12.3% of requests get a setting nobody asked for (`check-tool-settings`). It shows in the card and
  can be changed.
