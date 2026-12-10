# Running the other tools in the AI Workspace: what it takes

Analysis before building, 2026-12-10. It rests on the routing bench
([tool-routing-bench.md](tool-routing-bench.md)) and on reading the workspace code as it is today.
Nothing here is built yet.

**Short answer.** The hard part is already measured and works: matching a request to one of 412
tool tasks (right first 78%, in the top three 92%), reading the settings it states (74% all
right) and running the task's engine in the browser (408 of 412 give their documented result).
What is missing is the workspace around it. Today the chat only knows files, image and PDF
actions, and file results. Five pieces are needed. In order of risk:

1. **Telling the request from the input** when both come in one message ("format this" plus
   200 lines of JSON). The bench always had them separate. This is the main unmeasured risk.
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

| Piece    | Where                       | What it does                                                                                                                                                                                                   |
| -------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actions  | `file-commands/actions.ts`  | 1 list of image and PDF actions, built from the pages' own field definitions (`imageFields`, `PDF_FIELDS`). Each has `accept` (file types), parameters, defaults.                                              |
| Plan     | `file-commands/plan.ts`     | `planRequest(text, file)`: keeps the actions that accept the file, splits the request into steps, ranks them with MiniLM (8), re-ranks by settings (`rerank`), keeps 3, and sets `fits` from the 0.35 cut-off. |
| Settings | `file-commands/settings.ts` | `fillSettings`, now shared with the tool bench.                                                                                                                                                                |
| Run      | `workspace/run.ts`          | `runAction` calls `runImageJob` or the PDF engines. `runSteps` chains steps on files. `runsInChat` sends pages that need drawing, a camera or a model download to their page instead.                          |
| Chat     | `workspace/chats.ts`        | Messages: user (text + files), plan, result (`summary`, `files`, `text`), note. All in IndexedDB on the device.                                                                                                |
| Page     | `workspace-page.tsx`        | Accepts `image/*,.pdf` only; a request with no file waits for one ("Attach an image or a PDF"). "Open" hands the file and settings to the page through `stageFileImport`.                                      |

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

### 1. Request and input in one message (unmeasured: the main risk)

The bench gave the input separately. In a chat, people paste the input into the message.
Options:

| Option                                                                                                                                | For                                                                                                              | Against                                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| **A. Long or code-shaped pastes become an input chip** (like an attachment: "JSON, 214 lines"), and the typed words stay the request. | Clear to the person; the request and the input stay apart; text files (.json, .csv, .env …) go in the same chip. | Needs a paste handler. A short inline value ("decode eyJ…", "is 2.4.0 in ^2.1") stays in the text. |
| B. Split one message by rules (the first line that looks like data starts the input).                                                 | Nothing new to learn.                                                                                            | Brittle on short values. Unmeasured.                                                               |
| C. A separate "input" box.                                                                                                            | No guessing.                                                                                                     | One more field; unlike any chat.                                                                   |

**Recommended: A**, and for short inline values let the settings reader take them, as it does
now ("version 1.9.5 … range >=2 <3"). Before building, measure: add messages that mix the
request and the input to the bench, and score B's split as a fallback.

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
- **Bundle (unmeasured).** `API_ENDPOINTS` imports every tool's engine. It has to load with
  `import()` when the first text request comes, never with the workspace page. Measure that
  chunk before deciding; if it is large, load each tool's list on its own.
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

1. **Measure first (a day):** mixed request-and-input messages in the bench; the size of the
   endpoints chunk.
2. **Text and no-input tasks, one step, run in the chat:** tool actions from `API_ENDPOINTS`,
   choosing the list by input, the input chip, the plan card with editable settings, result
   cards for text, rows and files, secrets kept out of the history, "Open in its tool" with the
   input. Guide, skeleton and empty states per AGENTS.md.
3. **Then:** text files as input, chained text steps, settings handed to pages (the JSON
   workspace first, via `apply`).

## Decisions needed before building

- Run tool tasks **in the chat** (recommended), or only open the tool with the input?
- Input: **the paste-to-chip** approach (recommended), or splitting by rules?
- Secrets: **memory only, "[hidden]" in the history** (recommended), or leave secret tasks
  out of the chat?
- First release: all 412 tasks, or the families the bench rates best (formatters, converters,
  calculators) first?
