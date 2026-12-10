# Routing requests to every tool: bench before adding them to the AI Workspace

The AI Workspace runs image and PDF actions today. Before adding the other tools, this bench
measures whether the shipped setup (MiniLM picks the task, code reads the settings, see
[model-bench.md](model-bench.md)) still works when it chooses among every tool with a REST
API. These are our own measurements, taken 2026-12-10.

**Short answer.** Picking the tool is about as good as for images and PDFs. When each task is
described by its tool, label and description and the pasted input narrows the choice, the right
task comes first for **76.6%** of 1,236 requests and is among the first three for **90.0%**.
For image and PDF single requests the first pick is right 77–81% of the time
([model-bench.md](model-bench.md), and below). The engines are ready: **408 of 412** tasks give their
documented result in the browser. Two things are not ready:

- **Settings** are read right for only **40%** of requests that state them, against 94% for
  images and PDFs. The REST options are named for code (`small`, `large`, `from`), not with
  the page's labels the settings reader relies on.
- **"No tool for that"** is as weak as before: refusing 83% of out-of-scope requests also turns
  away 12% of real ones.

So, as planned: show the top three as choices, open the chosen tool with its settings in place,
and fix the two gaps before running tools straight from the chat.

## Setup

|              |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tasks        | 412 tasks: every REST endpoint (`API_ENDPOINTS`) except the 22 that need the network or the server (DNS, WHOIS, SSL, short links, shares, webhooks, CORS, Open Graph, robots fetch, GraphQL requests, live RSS, site headers). `pnpm bench:catalogue` writes them to `src/dev/tool-bench/catalogue.json` with their tool, label, description, options (as JSON Schema) and example.                                                                                                                              |
| Test set     | 1,236 requests in `src/dev/tool-bench/tests.json`, 3 per task: **plain** (in the asker's own words), **casual** (lower case, questions, typos) and **settings** (states 1–2 option values; 373 do). Each has a realistic input, apart from the generators', and lists the other tasks that would answer it just as well (`alsoOk`). They were written by six model-run writers from the task briefs, told not to reuse the label's wording. 190 still name the label ("frequency sweep") and are reported apart. |
| Out of scope | 36 requests in `none.json`: 12 for network tools the workspace leaves out, 24 that no tool does (translate, summarize, explain code, weather, book a table). The right answer is no tool.                                                                                                                                                                                                                                                                                                                        |
| Matching     | The app's MiniLM (`Xenova/all-MiniLM-L6-v2`, q8, `embedTexts`). Each task is embedded as either **name** (`Tool: Label`) or **described** (`Tool: Label. Description`). Cosine score, best first. No re-ranking by settings.                                                                                                                                                                                                                                                                                     |
| Narrowing    | `src/dev/tool-bench/detect.ts` tells JSON, JWT, URL, HTML, XML, SQL, TOML, .env, YAML, CSV/TSV, Markdown or plain text apart. A task's kind is the same function on its own documented example, so nothing is mapped by hand (JSON → YAML is a JSON task, YAML → JSON a YAML task). With input, only tasks of that kind or of plain text stay; with none, only tasks that take no input.                                                                                                                         |
| Settings     | The shipped code (`fillSettings`, `src/features/ai/file-commands/settings.ts`) on each task's options turned into its parameters: enums and number literals → choices, booleans → On/Off, numbers with their range, strings. Arrays and objects are not read from words. Scored when the task is right: every stated value matches.                                                                                                                                                                              |
| Engines      | Every endpoint's documented example run through `runEndpoint` in the browser and compared with the documented result, like `pnpm check:api` does on the server.                                                                                                                                                                                                                                                                                                                                                  |
| Hardware     | Windows 11, the Claude desktop app's built-in Chromium, WASM. `pnpm bench:tools` → http://localhost:3199, **Run all**.                                                                                                                                                                                                                                                                                                                                                                                           |

## Results

### Picking the task

| Matching text | Narrowed by input |     top 1 |     top 3 | Plain | Casual | Settings | Own words | Names the label | Tasks considered (median) |
| ------------- | ----------------- | --------: | --------: | ----: | -----: | -------: | --------: | --------------: | ------------------------: |
| name          | no                |     64.4% |     83.3% |       |        |          |           |                 |                       412 |
| name          | yes               |     67.6% |     83.6% |       |        |          |           |                 |                       159 |
| described     | no                |     74.2% | **91.2%** | 80.6% |  69.2% |    72.8% |     73.9% |           75.8% |                       412 |
| described     | yes               | **76.6%** |     90.0% | 82.0% |  71.4% |    76.5% |     75.5% |           82.6% |                       159 |

- **Descriptions are worth 10 points.** A label alone ("Format", "Decode") says too little;
  the description says what is formatted or decoded.
- **Narrowing fixes direction.** Without it, the top mix-ups are opposites: YAML → JSON picked
  for JSON → YAML, and the same for TOML, .env and CSV. With it they are gone, and the first pick
  gains 2.4 points.
- **But narrowing drops the right task 38 times (3.1%)**, which is why top 3 falls slightly.
  Where the right task is kept, it is first 79.0% and in the top three 92.8% of the time. The drops are
  fixable:
    - XML samples with tags like `<title>` or `<p>` read as HTML (10);
    - the validators get broken input on purpose, which reads as text (JSON, CSV: 5);
    - "list" tasks (passphrase word list, common passwords, sample user agents, styles) are
      asked with no input but take optional input (11);
    - three task examples are misread (a conventional commit as SQL, a JS compare as CSV,
      SQL INSERT from JSON).
- **What still goes wrong** is opposites of the same kind: escape ↔ unescape, flatten ↔
  unflatten, CSV → TSV ↔ TSV → CSV, hash ↔ verify a password, decode ↔ verify a JWT, and a
  tool's list task against its main one (cron presets for "build a cron", .gitignore templates
  for "make a .gitignore").
- **Weakest families**, first pick: the text styles (leet, fancy, ASCII art: 33–44%, three
  near-identical tasks each), project files 44%, HTML entities 33%, user agents 33%.
- **Speed**: MiniLM takes 11 ms a request; ranking 412 tasks takes under 1 ms.

### Images and PDFs with everything in one list

418 single image and PDF requests from the model bench. With only the image and PDF actions
the first pick is right 81.1% of the time (no settings re-ranking here). With the 412 tasks
added to the same list, it is right 79.7% of the time: 6 fewer right. Text tools take 11 first picks
(`timestamp/add`, `text-art/styles`, `design/shadow`, …). In the app this does not happen: a
dropped image or PDF only offers image or PDF actions, and pasted text only text tasks.

### Out of scope

The best score each request gets, against a cut-off below which the workspace would say "no
tool for that" (described, narrowed):

| Cut-off | Out of scope refused | Real requests turned away |
| ------: | -------------------: | ------------------------: |
|    0.30 |                  50% |                      2.1% |
|    0.35 |                  58% |                      6.7% |
|    0.40 |                  83% |                     12.1% |
|    0.45 |                  89% |                     20.1% |
|    0.50 |                  94% |                     31.6% |

Same as for images and PDFs: no cut-off separates them well. The 0.35 used today refuses
about half. A "none of these" choice beside the three options stays necessary.

### Settings

| Scored on                                                         |   n | Right |
| ----------------------------------------------------------------- | --: | ----: |
| Requests stating settings, right task given: every value          | 355 | 39.7% |
| Same, each value                                                  | 738 | 54.7% |
| Requests where MiniLM picked the right task (described, narrowed) | 274 | 41.2% |

The settings reader was built for the image and PDF fields, whose labels are what the page
shows ("Blur radius (px)"). The REST options are code names with short descriptions or none,
so "clamp from 14px to 28px between 400 and 1200" can't tell `small` and `large` from `from`
and `to`. Typical misses: two colours or two numbers for two settings, a font name for the
heading and the body swapped, free text taken as the wrong setting. Giving each option the
label its page shows (they exist in the pages and guides) is the first fix, then re-measure.

### Engines in the browser

408 of 412 examples give their documented result in the browser. The four that don't:

- `regex/test`, `regex/split`, `regex/extract`: the server runs patterns in Node's `vm` with a
  timeout (`vm.runInNewContext is not a function` here). The page has its own runner; the
  workspace should use that one.
- `color/convert`: the result differs from the documented one. Not looked into yet.

## What this means for the workspace

1. **Pasted text or a text file → text tasks; nothing pasted → generators and calculators.**
   Narrow by input as measured, after fixing the 38 drops above.
2. **Show three choices** with a "none of these", never run the first pick unasked: the right
   one is among three for about 90% of requests.
3. **Open the chosen tool** with the input and the settings read so far, until settings are
   read reliably. Running in the chat comes after the label fix brings settings near the image
   and PDF level.
4. **Name opposite tasks by direction** in their descriptions ("JSON text in, YAML out"), as the
   PDF "keep only" / "delete" fix did, and re-measure.

## Reproducing

```powershell
pnpm bench:catalogue
```

```powershell
pnpm bench:tools
```

Open http://localhost:3199 and choose **Run all** (MiniLM must already be on that origin: the
page stops rather than download it). `window.results` holds every breakdown, including the most
common mix-ups and the weakest families.
