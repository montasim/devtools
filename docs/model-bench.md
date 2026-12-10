# Small tool-calling models for file chat: bench and choice

Phase 2 of the local file chat needs a small model that runs in the browser, picks an image or PDF
action, fills its settings from free text and chains two or three steps. These are our own
measurements on this app's actions, taken 2026-12-10.

**Short answer.** Neither model we ran is usable as downloaded. LFM2-350M is the better base:
55% right action, 32% right settings on single requests. It is smaller, faster and its output is
almost always readable. Out of the box it is still worse at picking the action than the MiniLM
search model alone (75%). FunctionGemma 270M is worse: 13% right action, 34% unreadable or
off-schema output. Both look worth fine-tuning on generated data like this test set. Start with
LFM2-350M, and use FunctionGemma as a second try for licence reasons (see below). Three candidates
were not run. See [What was not run](#what-was-not-run).

## Setup

|               |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Actions       | 127 functions: every image workflow (`image-workflow-*`) and PDF workflow (`pdf-workflow-*`) task in the registry, named `image_<slug>` / `pdf_<slug>`. Parameters are read from `imageFields` and `PDF_FIELDS` (number → min/max, choice → enum, text, colour as hex text); nothing is added. Source: `src/dev/model-bench/functions.ts`.                                                                                                                                                                                                                                                     |
| Test set      | 503 requests in `src/dev/model-bench/tests.json`, made by `pnpm bench:tests` (`scripts/model-bench-tests.mjs`) from the guides' setting labels. 418 single-action, 55 the tools can't do (right answer: no call), 30 with two or three steps. 351 plain; 152 reworded as polite requests, questions, lower case or with typos. 217 requests state values ("rotate 90 degrees", "pages 3 to 5", "under 2 MB"). Each test lists every acceptable answer, e.g. "delete page 4" accepts Delete Pages or Remove Pages by Range. On load the bench checks every expected answer against the schemas. |
| Shipped setup | The app's MiniLM search model (`Xenova/all-MiniLM-L6-v2`, q8, through `embedTexts` in `semantic-search.ts`) ranks the 127 actions by meaning. Its top 5 are the only tools the model sees.                                                                                                                                                                                                                                                                                                                                                                                                     |
| Prompt        | Each model's own chat template with `tools` (Transformers.js `apply_chat_template`). System prompt: call the function that does what the user asks, set only the settings the user states, one call per step, no call when nothing fits. FunctionGemma also gets the opening line its model card requires. Qwen3 would use `enable_thinking: false`. Greedy decoding, at most 200 new tokens.                                                                                                                                                                                                  |
| Scoring       | **Action**: the called functions, in order, match an acceptable answer. **Settings**: the action is right, every expected setting has its value, and any other setting given equals the tool's default. Numbers given as text, enum case, spaces in page ranges and basic colour names are accepted. **Invalid**: the reply can't be read as a call, or names an unknown function or setting, or a value is outside the schema (wrong enum, out of range). Parsers are checked by `pnpm check:model-bench`.                                                                                    |
| Hardware      | Windows 11, AMD GCN-4 GPU (no `shader-f16`), the Claude desktop app's built-in Chromium browser. WebGPU without f16 cannot run the q4f16 builds, so every model ran the **q4** build (4-bit weights, fp32 activations) on WebGPU.                                                                                                                                                                                                                                                                                                                                                              |
| Harness       | `pnpm bench:models` → http://localhost:3199. It is a standalone Vite entry (`src/dev/model-bench/`), separate from the app's routes, navigation and production build. Results stay in the page's localStorage and can be saved as JSON.                                                                                                                                                                                                                                                                                                                                                        |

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
| LFM2-1.2B-Tool | `LFM2-1.2B-Tool-ONNX`       |   868 / 1,218 MB | Download not approved for this bench run (the user limited it to the small models).                                                                                       |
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

1. **Don't ship either model as is.** With five MiniLM candidates, both pick the action less often
   than MiniLM's own first choice (75%). Neither handles multi-step requests.
2. **Keep MiniLM for choosing, and use the LLM for settings.** The shortlist reaches 92% at top 5.
   Showing the user MiniLM's top action, and asking the model only for that action's settings, is
   an easier job than both at once, and it is what fine-tuning should teach first.
3. **Fine-tune LFM2-350M first.** It already follows the call format, is the smallest download
   (294 MB q4 / 255 MB q4f16), uses about 1 GB of GPU memory while running, and answers in about
   1.4 s on this GPU. Its main fault, inventing settings, is what supervised examples fix best.
   Check the LFM licence limit before choosing it for release.
4. **FunctionGemma is the second fine-tuning candidate**, for its licence, and because Google built
   it to be specialised this way. Expect more work: today a third of its replies don't even parse.
   It needs more memory than LFM2-350M despite fewer parameters (vocabulary).
5. **Measure Qwen3-0.6B and LFM2-1.2B-Tool** before deciding. Qwen3 has the clean licence, and
   LFM2-1.2B-Tool is trained for exactly this kind of call. Both downloads are 0.9–1.2 GB in q4.

## Fine-tuning: is it worth it, and how

Worth it, if the target is "settings for a known action, and two or three steps". Both models get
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

Open http://localhost:3199, select **MiniLM shortlists**, tick the models, choose the mode
(shortlist or all actions), optionally a request count (spread over the set), and select **Run**.
Running a model downloads it into the page's cache; nothing else asks first, so tick only models you mean to fetch. `pnpm bench:tests`
regenerates the test set and `pnpm check:model-bench` checks the parsers and scoring.
