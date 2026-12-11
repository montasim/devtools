# Small tool-calling models for file chat: bench and choice

Phase 2 of the local file chat needs a small model that runs in the browser, picks an image or PDF
action, fills its settings from free text and chains two or three steps. These are our own
measurements on this app's actions, taken 2026-12-10.

**Short answer.** Version 1 needs no language model. MiniLM, which the app already ships,
picks the action. Plain code reads the settings from the request using each action's own setting
definitions. This setup gets 68% of the 503 requests fully right, against 37% for the best model
we ran (LFM2-350M). It answers in about 10 ms, with no download and no invalid output. When the
action is right, the code fills the settings right 94% of the time. What it can't do well is say
"no tool for that": it gets 38% of those, against about 90% for the models. Neither model we ran
is usable as downloaded. LFM2-350M gets the action right 55% of the time and the settings 32% on
single requests. FunctionGemma 270M gets the action right 13% of the time, and 34% of its output
can't be read or doesn't fit the settings. A fine-tuned model is only worth it for what the code
misses (see [Without a model](#without-a-model-minilm--code)). Three candidates were not run. See
[What was not run](#what-was-not-run).

## Setup

|                 |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actions         | 127 functions: every image workflow (`image-workflow-*`) and PDF workflow (`pdf-workflow-*`) task in the registry, named `image_<slug>` / `pdf_<slug>`. Parameters are read from `imageFields` and `PDF_FIELDS` (number → min/max, choice → enum, text, colour as hex text); nothing is added. Source: `src/features/ai/file-commands/actions.ts`.                                                                                                                                                                                                                                                                                                               |
| Test set        | 503 requests in `src/dev/model-bench/tests.json`, made by `pnpm bench:tests` (`scripts/model-bench-tests.mjs`) from the guides' setting labels. 418 single-action, 55 the tools can't do (right answer: no call), 30 with two or three steps. 351 plain; 152 reworded as polite requests, questions, lower case or with typos. 217 requests state values ("rotate 90 degrees", "pages 3 to 5", "under 2 MB"). Each test lists every acceptable answer, e.g. "delete page 4" accepts Delete Pages or Remove Pages by Range. On load the bench checks every expected answer against the schemas.                                                                   |
| Shipped setup   | The app's MiniLM search model (`Xenova/all-MiniLM-L6-v2`, q8, through `embedTexts` in `semantic-search.ts`) ranks the 127 actions by meaning. Its top 5 are the only tools the model sees.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Prompt          | Each model's own chat template with `tools` (Transformers.js `apply_chat_template`). System prompt: call the function that does what the user asks, set only the settings the user states, one call per step, no call when nothing fits. FunctionGemma also gets the opening line its model card requires. Qwen3 would use `enable_thinking: false`. Greedy decoding, at most 200 new tokens.                                                                                                                                                                                                                                                                    |
| Scoring         | **Action**: the called functions, in order, match an acceptable answer. **Settings**: the action is right, every expected setting has its value, and any other setting given equals the tool's default. Numbers given as text, enum case, spaces in page ranges and basic colour names are accepted. **Invalid**: the reply can't be read as a call, or names an unknown function or setting, or a value is outside the schema (wrong enum, out of range). Parsers are checked by `pnpm check:model-bench`.                                                                                                                                                      |
| Without a model | `src/features/ai/file-commands/settings.ts`. The request is split into steps at "then" and at "and" or a comma before a verb. MiniLM's first pick is taken for each step. Settings are read with code from that action's schema only: page ranges, numbers with their units (%, px, °, pt, DPI, ms) placed by the setting named next to them, choices (also with one typo), On/Off settings named in the text ("repeating", "doesn't loop"), hex colours, dates, quoted text and text after "saying" or after the setting's name. A step scores below a cut-off on MiniLM's similarity scale → no call. The cut-off is tuned on the even-numbered requests only. |
| Hardware        | Windows 11, AMD GCN-4 GPU (no `shader-f16`), the Claude desktop app's built-in Chromium browser. WebGPU without f16 cannot run the q4f16 builds, so every model ran the **q4** build (4-bit weights, fp32 activations) on WebGPU.                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Harness         | `pnpm bench:models` → http://localhost:3199. It is a standalone Vite entry (`src/dev/model-bench/`), separate from the app's routes, navigation and production build. Results stay in the page's localStorage and can be saved as JSON.                                                                                                                                                                                                                                                                                                                                                                                                                          |

## Results

### Shortlist recall (MiniLM, no LLM)

How often the right action, or every action of a multi-step request, is among MiniLM's top k.
This caps what any model can score in the shipped setup.

| top 1 | top 3 |     top 5 | top 8 |
| ----: | ----: | --------: | ----: |
| 74.6% | 89.5% | **92.4%** | 96.0% |

### Models

All runs use WebGPU with q4 weights on the machine above. "Shortlist" means MiniLM's top 5 tools; "all"
means all 127 tools in the prompt.

| Model (build)                                                        | Mode      |   n |    Action |  Settings |  Invalid |        Single | Values | Reworded |  None |        Steps | Offered | Median / p90 latency | Prompt tokens |  Load |
| -------------------------------------------------------------------- | --------- | --: | --------: | --------: | -------: | ------------: | -----: | -------: | ----: | -----------: | ------: | -------------------: | ------------: | ----: |
| LFM2-350M (`onnx-community/LFM2-350M-ONNX`, q4)                      | shortlist | 503 | **55.9%** | **36.6%** | **4.8%** | 55.3% / 32.1% |  29.8% |    32.2% | 90.9% |      0% / 0% |   32.4% |    **1.4 s** / 4.9 s |           645 |  75 s |
| FunctionGemma 270M (`onnx-community/functiongemma-270m-it-ONNX`, q4) | shortlist | 503 |     21.5% |     15.1% |    34.0% |  13.4% / 6.2% |   9.1% |    13.2% | 87.3% | 13.3% / 6.7% |    6.8% |        2.8 s / 5.1 s |           472 | 275 s |
| FunctionGemma 270M, only its model-card system line                  | shortlist | 100 |     25.0% |     14.0% |    30.0% |  15.5% / 3.6% |   5.0% |     9.1% |  100% |     20% / 0% |    3.7% |        2.9 s / 5.3 s |           363 | 208 s |
| LFM2-350M                                                            | all 127   |  50 |     14.0% |      8.0% |    58.0% |     7.1% / 0% |     0% |       0% | 66.7% |      0% / 0% |       – |      15.5 s / 19.7 s |        14,656 |  76 s |
| FunctionGemma 270M                                                   | all 127   |   0 |         – |         – |        – |             – |      – |        – |     – |            – |       – |                    – |             – | 200 s |

FunctionGemma could not run with all 127 tools. The first request, about 12k tokens, failed in ONNX
Runtime with an integer overflow (`SafeIntOnOverflow`). Its attention buffers outgrow 2 GB at that
length. The crash also lost the page's WebGPU adapter until a reload. The "all" runs use 50 requests
spread evenly over the set, so every kind and action family appears. "Load" includes the download,
because the weights are fetched on every load (see below).

**The shortlist is not optional.** With all 127 tools, LFM2-350M reads a 14.7k-token prompt per
request: 11× slower, and almost no right answers.

Columns: **Action / Settings / Invalid** over all requests in the run. **Single** shows action /
settings for single-action requests. **Values** is settings right where the request states values.
**Reworded** is settings right on polite, question, lower-case and typo variants. **None** is the
share of impossible requests answered without a call. **Steps** shows action / settings on the
two- and three-step requests. **Offered** is settings right when the right action was in the
shortlist. Latency is per request and includes prompt reading and generation on this GPU. A
refusal that rambles to 200 tokens is what makes p90 long.

### Without a model (MiniLM + code)

The same 503 requests and scoring, with no LLM. Choose **Run without a model** in the bench.

| Setup                                     |   n |    Action |  Settings | Invalid |        Single | Values | Reworded |  None |         Steps | Median / p90 latency |    Download |
| ----------------------------------------- | --: | --------: | --------: | ------: | ------------: | -----: | -------: | ----: | ------------: | -------------------: | ----------: |
| MiniLM top 1 + code, cut-off 0.35         | 503 | **71.8%** | **68.0%** |  **0%** | 77.3% / 72.7% |  60.1% |    60.5% | 38.2% | 56.7% / 56.7% |    **10 ms** / 13 ms | 0 (shipped) |
| Same, re-ranked by stated settings (0.06) | 503 |     74.0% |     69.8% |      0% | 79.7% / 74.6% |  65.2% |    61.8% | 38.2% | 60.0% / 60.0% |        10 ms / 13 ms | 0 (shipped) |
| Same, after the description fixes         | 503 |     75.7% |     71.6% |      0% | 81.3% / 76.3% |  68.2% |    63.2% | 41.8% | 60.0% / 60.0% |                    – | 0 (shipped) |
| MiniLM top 1, first version of the code   | 503 |     71.8% |     64.4% |      0% | 77.3% / 68.7% |  54.0% |    57.9% | 38.2% | 56.7% / 53.3% |                    – |           – |
| Code only, right actions given            | 448 |      100% |     94.0% |      0% |    100% / 94% |  87.4% |    94.2% |     – |  100% / 93.3% |               < 1 ms |           – |
| LFM2-350M, for comparison (from above)    | 503 |     55.9% |     36.6% |    4.8% | 55.3% / 32.1% |  29.8% |    32.2% | 90.9% |       0% / 0% |        1.4 s / 4.9 s |      294 MB |

- **A fair warning about tuning.** The code was written without looking at the failures and measured
  once ("first version"). Then the failures of the code-only run were read, and
  general rules were added: typo-tolerant choices, "doesn't", "no shadow" → 0, and a name needs a connector
  word ("titled Settings") or must look like one. That second version is tuned on this set, so its
  numbers are optimistic. The first version, 64.4% settings and 89.7% with the right action
  given, is the clean result. The cut-off was tuned on the even-numbered requests only;
  even and odd ones score alike (66.1% / 69.8% settings right).
- **Settings.** Given the right action, code gets 94% where LFM2-350M got about a third. It can't
  invent settings, and every value comes from the schema, so nothing is ever invalid.
- **Re-ranking by stated settings (in the app).** MiniLM's top 8 are re-ordered: each setting the
  request gives a value for adds 0.06 to that action's score, and at most two count. So "blur it
  by 10 px" lifts the blur action past a slightly closer one with no blur setting. The weight was
  chosen on the even-numbered requests (0.06 to 0.10 tie). On the odd-numbered ones, fully right
  goes from 69.8% to 71.0%. The right action is among the three the app shows for 93.8% of single
  requests, up from 90.9%. It is a small gain, and it can't rescue a request MiniLM ranks far
  off: "turn it 90 degrees counterclockwise" still misses Image Rotator.
- **Descriptions matter (found testing the AI Workspace).** "Rotate it 180 degrees" picked
  Rotate, Flip & Crop (Batch), whose defaults also frame the image on a padded card with a shadow;
  "keep only pages 1 to 3" picked Remove Pages by Range. Those descriptions now say what the
  action does to the result (the frame; which pages stay). Re-measured with the same 0.06 weight:
  fully right 71.6% (held-out 72.2%, was 71.0%), "none" requests 41.8% (was 38.2%), and the right
  action is among the three shown for 92.8% / 93.8% of single requests (dev / held-out). MiniLM
  still ranks Remove Pages first for "keep only pages 1 to 3" (0.55 against 0.50 for Extract
  Pages): Extract Pages is now among the three choices, so the check before running catches it.
- **Choosing the action is now the limit.** MiniLM's first pick is right for 77% of single
  requests. Most remaining misses pick a near neighbour: the single-image version of a batch
  action, or an image action for a PDF step ("make it grayscale" after a PDF step went to
  `image_grayscale`). The app knows the dropped files' type, so offering only image or only PDF
  actions should remove the second kind. This is not measured.
- **Steps.** Splitting the text gets 57% of the multi-step requests fully right. LFM2-350M got
  none. The misses are the same neighbour mix-ups, per step.
- **"No tool for that" is the weak spot.** MiniLM gives impossible requests ("translate this PDF",
  "convert to Word") high scores, because they talk about PDFs and images too. The best cut-off
  still acts on 34 of the 55, while wrongly dropping 10 of 448 real requests. A confirmation step
  with "none of these" is needed either way.
  The app has used 0.5 since the end-to-end test (2026-12-11): that cut-off weighs a wrong proposal as heavily as a right one it no longer makes. It proposes 9.1% of the 55 out-of-scope requests, and the closest actions are still listed to pick from (docs/ai-workspace-e2e.md).
- **What the code misses, with the right action given (27 of 448):**
    - settings implied by others: `mode: "Every N pages"` when a step count is given,
      `metadataAction: "Write"` when a title is set, `mode: "Smaller images"` from a quality;
    - one number for several settings ("36pt off the top and bottom", "72pt margins all around");
    - words that aren't the setting's own: "upside down", "stretch", "keeping the left side",
      "in a column", "single pages", "500 KB" for 0.5 MB.

    A small table of such phrases per action would fix most of them, without a model.

- **Latency** is per request in the browser: split the text, run MiniLM on each step, and rank
  127 actions. The code part takes under 1 ms. The embedding worker remembers texts it has
  already seen, so each request is timed again with a few extra characters, so it is new text.

### Memory

Sampled every 2–4 s outside the browser with Windows performance counters: dedicated memory of the
browser's GPU process, and private memory of the largest renderer process. The idle baseline was
about 0.25 GB GPU and 0.7 GB renderer. Figures are above that baseline and rounded. The GPU process
is shared with other pages, so these are approximate.

| Model              | Mode              | GPU while answering | GPU peak (load) | Renderer peak |
| ------------------ | ----------------- | ------------------: | --------------: | ------------: |
| LFM2-350M          | shortlist         |             ~1.1 GB |         ~2.1 GB |       ~2.2 GB |
| FunctionGemma 270M | shortlist         |             ~2.1 GB |         ~3.2 GB |       ~4.1 GB |
| LFM2-350M          | all 127           |                   – |         ~4.2 GB |       ~0.1 GB |
| FunctionGemma 270M | all 127 (crashed) |                   – |         ~5.8 GB |       ~4.3 GB |

The renderer holds the downloaded weights while they are handed to the GPU. FunctionGemma also keeps
a large share of that memory afterwards. Its fp32 vocabulary table (262k tokens) and per-step logits
make it the heavier model despite fewer parameters.

### What the errors look like

- **LFM2-350M** reads well and its calls almost always fit the schema (4.8% invalid). It fails in
  two ways:
    - **It invents settings.** "add text to this image" comes back with made-up text, font, colour
      and outline. "read the words in this screenshot" calls OCR with an invented `text` argument.
      "flip it upside down" gets `flipX="Off"` but no `flipY`.
    - **It refuses with the right tool offered.** "crop the photo to 4:5 for instagram" gets "I don't
      have a tool to crop to 4:5". It also confuses close neighbours: rotate becomes Batch Transform,
      and a 16:9 crop becomes Circle Crop.

    It never produced a correct multi-step answer. It emits one call, or the wrong pair.

- **FunctionGemma 270M** often breaks its own format: about 100 of 503 replies are fragments such
  as `<start_function_call>}";`. About 50 name functions that don't exist, about 50 use settings
  that don't exist, and many replies ask the user for parameters instead of calling. Its model card
  says it is meant to be fine-tuned before use, and these results agree. It answers impossible
  requests correctly 87% of the time, but mostly because it rarely calls anything.

## What was not run

| Model          | ONNX build (onnx-community) |  q4f16 / q4 size | Why not                                                                                                                                                                   |
| -------------- | --------------------------- | ---------------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| LFM2-1.2B-Tool | `LFM2-1.2B-Tool-ONNX`       |   868 / 1,218 MB | Download not approved (the user limited it to the small models); later decided not to run them (2026-12-10).                                                              |
| Qwen3-0.6B     | `Qwen3-0.6B-ONNX`           |     570 / 919 MB | Same.                                                                                                                                                                     |
| Qwen3-1.7B     | `Qwen3-1.7B-ONNX`           | 1,426 / 2,147 MB | Same. Its q4 file is a single 2.1 GB ONNX file with no external data, so it would probably fail to load here anyway. Machines with `shader-f16` could use q4f16 (1.4 GB). |

The bench already includes all three, with their parsers (Qwen's `<tool_call>` JSON, LFM's pythonic
or JSON lists). Tick them on the bench page to measure them. On a machine with `shader-f16` the
bench picks the smaller q4f16 builds automatically.

## Download size and caching

Sizes are the q4 files fetched on this machine: FunctionGemma 270M 802 MB, LFM2-350M 294 MB, plus
the 14 MB WASM runtime (the WebGPU build of the runtime is larger) and 24 MB MiniLM.
FunctionGemma is large for its size: its 262k-token vocabulary keeps a full-precision embedding
table. Its q4f16 build is 426 MB.

Transformers.js 4.3 kept the small files (config, tokenizer, the `.onnx` graph) in the Cache API.
It did **not** keep the weights in `model_q4.onnx_data`, so each page load downloaded the weights
again. Before shipping, the app needs to cache external-data files itself, the way
`downloadToCache` does for other models, or the "downloaded once" promise breaks.

## Licences

| Model                     | Licence                                  | Commercial use                                                                                                                                                                                                                                                                            |
| ------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FunctionGemma 270M        | Gemma Terms of Use                       | Allowed, including fine-tuned versions. The Gemma Prohibited Use Policy applies and must be passed on to anyone we distribute the model, or a derivative, to. The model is gated on Hugging Face: downloads need accepting the terms there, which matters if users fetch it from the Hub. |
| LFM2-350M, LFM2-1.2B-Tool | LFM Open License v1.0 (Apache-2.0-based) | Allowed only while the user's organisation has under US$10M annual revenue (section 5). Above that, commercial use is not licensed without a separate agreement with Liquid AI. Derivatives (fine-tunes) carry the same limit.                                                            |
| Qwen3-0.6B, Qwen3-1.7B    | Apache 2.0                               | Allowed without limits, with attribution and the licence text.                                                                                                                                                                                                                            |

For an app where each user downloads the model to their own device, the LFM limit applies to
every organisation using it. We would have to tell users, or get a licence from Liquid AI. Gemma's
terms are permissive for this but come with the use policy and the gated download. Qwen3 is the
cleanest licence, but it isn't measured yet.

## Recommendation

1. **Ship version 1 without a language model.** MiniLM picks each step's action, and code fills
   the settings. It gets twice as many requests fully right as
   the best model we ran (68% against 37%), in 10 ms rather than 1.4 s. It needs no download
   beyond MiniLM and can't produce an invalid call. **Done:** the home page's "Open with a tool"
   card has "Or describe what to do" for images and PDFs. The code is in
   `src/features/ai/file-commands/`, and the bench uses the same files.
2. **Always confirm before running.** Show the chosen action with its filled settings. Offer
   MiniLM's next two actions (the top 3 hold the right one for 89.5% of requests) and "none of
   these". That covers MiniLM's wrong picks and the impossible requests it can't spot. **Done**
   in the same card. Open hands the file and the settings to the action's page. Requests with
   several steps open the first step and name the rest.
3. **Offer only actions for the dropped files' type** (image or PDF). It's free, and it should
   remove a common kind of wrong pick. The card already does this, using each page's own accept
   list. The bench doesn't measure it yet, because its requests come without a file.
4. **Add per-action phrases for the gaps above** (implied modes, "upside down", "all around"),
   each with a check. Measure every change on the bench's odd-numbered requests, which haven't
   been used for tuning.
5. **A model only if the confirmation step shows it's needed.** If people often have to correct
   the action or a setting, fine-tune LFM2-350M for the settings of a known action (see below).
   Check its licence limit first. Qwen3-0.6B, LFM2-1.2B-Tool and Qwen3-1.7B were not run, and are
   not planned (decided 2026-12-10).

## Fine-tuning: is it worth it, and how

Not for version 1: code already fills 94% of settings once the action is right. Worth it later
only if the confirmation step shows real requests that code can't read. The target would then be
"settings for a known action, and two or three steps". Both models get
the format mostly right (LFM2) or know the idea (FunctionGemma). What they lack is knowledge of
this app's 127 actions and their settings. That is cheap to generate, because every setting, range
and choice is already in code, and the bench checks the result.

How we would do it:

1. **Data.** Extend `scripts/model-bench-tests.mjs` into a training generator:
    - more templates per action;
    - values sampled from each field's range or choices (`imageFields`, `PDF_FIELDS`);
    - wordings that name the setting by its on-screen label;
    - typos, questions and polite forms;
    - chains of two or three actions that fit together (output of one is input to the next);
    - impossible requests answered without a call.

    Render each example exactly as shipped: the system prompt, the MiniLM top 5 for that request,
    and the target calls. Include cases where the right action is not in the top 5 (answer: no
    call, or ask). Aim for 5–20k examples. Keep the 503 bench requests out of training (different
    templates and seeds) so the bench stays a fair held-out test.

2. **Training.** LoRA supervised fine-tuning with Hugging Face TRL (`SFTTrainer`), on the model's
   own chat template, with loss on the assistant turn only. Both models are small enough for one
   consumer GPU or a free Colab T4 in under an hour per epoch. Google publishes a FunctionGemma
   fine-tuning recipe, and Liquid AI publishes LFM2 SFT recipes for TRL and Unsloth. Two or three
   epochs, then merge the adapter.
3. **Export.** Convert the merged model to ONNX the way onnx-community does: Optimum export, then
   q4 and q4f16 quantisation. Host it where users download it, as a model with its licence
   (Gemma terms or the LFM licence apply to the fine-tune too).
4. **Check.** Run this bench on the fine-tuned model:
    - aim for well above 75% right action (MiniLM's top 1);
    - aim for under 2% invalid output;
    - steps must work, or they stay rules-based.

    Then add a quantisation check: compare q4 and q4f16 against fp16 on the same set.

## Reproducing

```powershell
pnpm install
```

```powershell
pnpm bench:models
```

Open http://localhost:3199. **Run without a model** measures MiniLM + code (no download beyond
MiniLM). For models, select **MiniLM shortlists**, tick the models, choose the mode
(shortlist or all actions), optionally a request count (spread over the set), and select **Run**.
Running a model downloads it into the page's cache; nothing else asks first, so tick only models you mean to fetch. `pnpm bench:tests`
regenerates the test set and `pnpm check:model-bench` checks the parsers, the scoring and the settings code.
