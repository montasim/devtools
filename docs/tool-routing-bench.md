# Routing requests to every tool: bench before adding them to the AI Workspace

The AI Workspace runs image and PDF actions today. Before adding the other tools, this bench
measures whether the shipped setup (MiniLM picks the task, code reads the settings, see
[model-bench.md](model-bench.md)) still works when it chooses among every tool with a REST
API. These are our own measurements, taken 2026-12-10.

**Short answer.** Picking the tool is about as good as for images and PDFs. When each task is
described by its tool, name and description and the pasted input narrows the choice, the right
task comes first for **78.3%** of 1,236 requests and is among the first three for **92.0%**.
For image and PDF single requests the first pick is right 77–81% of the time
([model-bench.md](model-bench.md), and below). The engines are ready: **408 of 412** tasks give their
documented result in the browser. What is left:

- **Settings** stated in the request are all read right for **74%** of requests (each value
  82%), against 94% for images and PDFs. Settings the request only implies ("for a 15-year
  loan", "at 18px bold" for a heading's size) are not read at all (1%).
- **"No tool for that"** is as weak as before: refusing 81% of out-of-scope requests also turns
  away 10% of real ones.

So, as planned: show the top three as choices, open the chosen tool with its settings in place,
and keep a "none of these".

## Setup

|              |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tasks        | 412 tasks: every REST endpoint (`API_ENDPOINTS`) except the 22 that need the network or the server (DNS, WHOIS, SSL, short links, shares, webhooks, CORS, Open Graph, robots fetch, GraphQL requests, live RSS, site headers). `pnpm bench:catalogue` writes them to `src/dev/tool-bench/catalogue.json` with their tool, label, description, options (as JSON Schema) and example.                                                                                                                                                                                                                              |
| Test set     | 1,236 requests in `src/dev/tool-bench/tests.json`, 3 per task: **plain** (in the asker's own words), **casual** (lower case, questions, typos) and **settings** (states 1–2 option values; 373 do). Each has a realistic input, apart from the generators', and lists the other tasks that would answer it just as well (`alsoOk`). They were written by six model-run writers from the task briefs, told not to reuse the label's wording. 190 still name the label ("frequency sweep") and are reported apart.                                                                                                 |
| Out of scope | 36 requests in `none.json`: 12 for network tools the workspace leaves out, 24 that no tool does (translate, summarize, explain code, weather, book a table). The right answer is no tool.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Matching     | The app's MiniLM (`Xenova/all-MiniLM-L6-v2`, q8, `embedTexts`). Each task is embedded as either **name** (`Tool: Label`) or **described** (`Tool: Summary. Description`, the endpoint's own name: a page task's label can be shared, JWT verify sits on the Decode page). Cosine score, best first. No re-ranking by settings.                                                                                                                                                                                                                                                                                   |
| Narrowing    | `src/dev/tool-bench/detect.ts` tells JSON, JWT, URL, HTML, XML, SQL, TOML, .env, YAML, CSV/TSV, Markdown or plain text apart. A task's kind is the same function on its own documented example, so nothing is mapped by hand (JSON → YAML is a JSON task, YAML → JSON a YAML task). With input, only tasks of that kind or of plain text stay (XML tasks also take HTML-looking input; URL, HTML and code tasks also take plain text); with none, only tasks that take no input or where it is optional. `src/dev/tool-bench/narrow.ts`; `pnpm check:tool-narrowing` counts the drops in Node without the model. |
| Settings     | The shipped code (`fillSettings`, `src/features/ai/file-commands/settings.ts`) on each task's options turned into its parameters: enums and number literals → choices, booleans → On/Off, numbers with their range, strings. Arrays and objects are not read from words. Scored when the task is right: every stated value matches. `pnpm check:tool-settings` runs the same in Node, splits values stated in the request from implied ones, and re-checks the image and PDF settings.                                                                                                                           |
| Engines      | Every endpoint's documented example run through `runEndpoint` in the browser and compared with the documented result, like `pnpm check:api` does on the server.                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Hardware     | Windows 11, the Claude desktop app's built-in Chromium, WASM. `pnpm bench:tools` → http://localhost:3199, **Run all**.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

## Results

### Picking the task

| Matching text | Narrowed by input |     top 1 |     top 3 | Plain | Casual | Settings | Own words | Names the label | Tasks considered (median) |
| ------------- | ----------------- | --------: | --------: | ----: | -----: | -------: | --------: | --------------: | ------------------------: |
| name          | no                |     64.4% |     83.3% |       |        |          |           |                 |                       412 |
| name          | yes               |     68.8% |     85.4% |       |        |          |           |                 |                       179 |
| described     | no                |     74.5% |     91.2% | 80.8% |  68.2% |    74.5% |     74.1% |           76.8% |                       412 |
| described     | yes               | **78.3%** | **92.0%** | 84.2% |  73.1% |    77.7% |     77.4% |           83.2% |                       179 |

First measured (the same day, before the fixes below): described and narrowed 76.6% / 90.0%,
with narrowing costing top-3 places.

- **Descriptions are worth 10 points.** A label alone ("Format", "Decode") says too little;
  the description says what is formatted or decoded.
- **Narrowing fixes direction.** Without it, the top mix-ups are opposites: YAML → JSON picked
  for JSON → YAML, and the same for TOML, .env and CSV. With it they are gone: the first pick
  gains 3.8 points and the top three 0.8.
- **Narrowing drops the right task 7 times (0.6%)**, down from 38. Fixed: XML with HTML-like
  tags (`<title>`, `<p>`) read as HTML, broken JSON and CSV for the validators read as text,
  list tasks asked with nothing pasted, and misread examples (a commit message starting with
  "Update" read as SQL, a JS snippet as CSV). Left: the random picker takes its list as a
  setting, not as input (3), and four inputs that read as another kind (single-quoted JSON as
  text, a Markdown list as YAML).
- **What still goes wrong** is opposites and neighbours: escape ↔ unescape (3), cron build ↔
  presets (3), fancy text generate ↔ characters (3), then pairs of 2 (password hash ↔ verify,
  JWT decode ↔ verify, Markdown to ↔ from HTML, YAML format ↔ validate). Flatten ↔ unflatten and
  CSV ↔ TSV are gone after giving their API descriptions the page's own wording.
- **Weakest families**, first pick: the text styles (leet, fancy, ASCII art: 44%, three
  near-identical tasks each), then HTML entities, Unicode, passphrases, encryption and spam
  words at 50%.
- **Speed**: MiniLM takes 11–25 ms a request (the second run with the pane hidden, so
  throttled); ranking 412 tasks takes under 1 ms.

### Images and PDFs with everything in one list

418 single image and PDF requests from the model bench. With only the image and PDF actions
the first pick is right 81.1% of the time (no settings re-ranking here). With the 412 tasks
added to the same list, it is right 79.4% of the time: 7 fewer right. Text tools take 12 first picks
(`timestamp/add`, `text-art/styles`, `design/shadow`, …). In the app this does not happen: a
dropped image or PDF only offers image or PDF actions, and pasted text only text tasks.

### Out of scope

The best score each request gets, against a cut-off below which the workspace would say "no
tool for that" (described, narrowed):

| Cut-off | Out of scope refused | Real requests turned away |
| ------: | -------------------: | ------------------------: |
|    0.30 |                  50% |                      1.6% |
|    0.35 |                  53% |                      5.5% |
|    0.40 |                  81% |                     10.0% |
|    0.45 |                  89% |                     18.2% |
|    0.50 |                  94% |                     29.0% |

Same as for images and PDFs: no cut-off separates them well. The 0.35 used today refuses
about half. A "none of these" choice beside the three options stays necessary.

### Settings

| Scored on (right task given)                         |   n | First measured |       Now |
| ---------------------------------------------------- | --: | -------------: | --------: |
| All requests stating settings: every value           | 355 |          39.7% |     58.9% |
| Same, each value                                     | 738 |          54.7% |     71.0% |
| Values stated in the request: every value            | 282 |              – | **73.8%** |
| Same, each value                                     | 578 |              – |     82.0% |
| Values only implied ("a 15-year loan" → months: 180) |  73 |              – |      1.4% |
| Image and PDF settings (guard, model bench)          | 448 |          94.0% |     94.0% |

Where MiniLM picked the right task (described, narrowed), every value is right for 59.9% of 274.

What changed, all in the shared reader (`fillSettings`), with the image and PDF score held at 94.0%:

- the options are named by their descriptions, as the page labels them, not `key (description)`;
- several numbers: each goes to the setting named right after it ("40px blur and 3 layers"),
  else right before it, else the rest fill the open number settings in order ("gcd of 36 and 60");
- two settings with the same choices (from / to units, source / output format): the one right
  after a number or not after "to / into / in" is the first ("how many inches in 30 cm");
- ranges ("from 1 to 50", "between 400 and 1200") fill a minimum / maximum pair;
- two dates fill two date settings; "1920 by 1080" is a size; delimiters by name ("semicolon",
  "pipe", "dots between");
- free text: the setting's own key first ("comment dev@laptop", "password swordfish"), and a
  "no …" anywhere turns a toggle off.

What is left is mostly implied values (the request says "loan for 15 years" and the setting is
months), values a word can't carry ("JS-style lists" for a choice called `flags`), and
expressions or lists as values ("sqrt(144) * log(100)", "5.5, 6.5, 9"). Those need either a
small model or a field-specific rule each.

### Engines in the browser

408 of 412 examples give their documented result in the browser. The four that don't:

- `regex/test`, `regex/split`, `regex/extract`: the server runs patterns in Node's `vm` with a
  timeout (`vm.runInNewContext is not a function` here). Fixed since: the workspace runs them in
  a worker (`tool-commands/regex.worker.ts`) that it stops after the same 1 s limit.
- `color/convert`: the result differs from the documented one. Not looked into yet.

## What this means for the workspace

1. **Pasted text or a text file → text tasks; nothing pasted → generators and calculators.**
   Narrow by input as measured (`narrow.ts`).
2. **Show three choices** with a "none of these", never run the first pick unasked: the right
   one is among three for 92% of requests.
3. **Open the chosen tool** with the input and the settings read so far. Settings stated in the
   request are read about as often as the first pick is right; implied ones aren't, so the page
   is where they get checked.
4. **Opposites** left (escape ↔ unescape, hash ↔ verify, decode ↔ verify) are best settled by the
   three choices, or by asking which way when the top two are a known pair.

## Reproducing

```powershell
pnpm bench:catalogue
```

```powershell
pnpm bench:tools
```

The settings and narrowing halves also run in Node, without the model:

```powershell
pnpm check:tool-settings
```

```powershell
pnpm check:tool-narrowing
```

Open http://localhost:3199 and choose **Run all** (MiniLM must already be on that origin: the
page stops rather than download it). `window.results` holds every breakdown, including the most
common mix-ups and the weakest families.
