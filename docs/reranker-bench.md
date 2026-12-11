# Stage 2: does a reranker improve tool routing?

Measured 2026-12-11. This is stage 2 of [ai-request-understanding-plan.md](ai-request-understanding-plan.md): a small cross-encoder re-orders MiniLM's top 8 candidates. The question is whether it is worth wiring into the AI Workspace.

**Recommendation: drop it.** The reranker on its own is worse than MiniLM on every measure. Blended lightly into MiniLM's score, it adds 1–2 points to the first pick. That is far from the plan's targets, and it costs a 24 MB download and 150–330 ms a request. Near-twins and out-of-scope requests are the problems stage 2 was meant to solve, and it doesn't solve them. The reranker was trained on web search (MS MARCO), so it reads "turn this text into hex" and "hex to text" as the same search. Stage 3 (training on our own requests, with near-twins as hard negatives) is where that gap has to close.

## Setup

|                 |                                                                                                                                                                                                                                                                                                                                                                               |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reranker        | `Xenova/ms-marco-MiniLM-L-6-v2`, q8 (`model_quantized.onnx`, 23.1 MB, plus a 0.7 MB tokenizer). Loaded with Transformers.js in a worker, the way the app loads MiniLM (`setupRuntime`, WASM). `src/dev/reranker-bench/rerank.worker.ts`.                                                                                                                                      |
| Text candidates | `planToolRequest`'s ranking: the pool narrowed by the pasted input (`toolPool`), MiniLM on each task's description, the 0.06 kind bonus, top 8. The reranker reads the request with the same description. 1,236 requests from `src/dev/tool-bench/tests.json`, and 36 out of scope from `none.json`.                                                                          |
| Image and PDF   | `planRequest`'s ranking for one step: the actions that take the answer's file type, MiniLM on `shortlistText`, top 8. 418 single requests and 55 out of scope (`kind: "none"`, ranked for a PNG) from `src/dev/model-bench/tests.json`. The 30 chains are left out: they are split into steps first.                                                                          |
| First pick      | As it would be wired: the variant's score goes through the chat's settings re-rank (`rerank()`, +0.06 per setting read, at most 2). "Reranker, no settings re-rank" sorts by the raw logit alone.                                                                                                                                                                             |
| Blends          | **σ blend:** `w·MiniLM + (1−w)·sigmoid(logit)`. **Linear blend:** `MiniLM + b·logit`. The weight is chosen on the even-numbered requests and reported on the odd ones; the "all" rows include the tuning half.                                                                                                                                                                |
| Near-twins      | A test whose answer is in a hand-picked group of opposites or neighbours: encode/decode, escape/unescape, flatten/unflatten, hash/verify, to/from JSON, YAML, TOML, .env, CSV, TSV, Excel, Markdown, format/minify/validate per format, JPG/PNG/WebP both ways, stitch across/down, rotate/flip, the PDF page removers… (`TWINS` in `bench.ts`). 255 text and 94 image tests. |
| Hardware        | Windows 11, the Claude desktop app's built-in Chromium, WASM, the bench pane hidden (see Time).                                                                                                                                                                                                                                                                               |

## Results

The right task is among MiniLM's 8 candidates for 97.3% of text requests and 98.1% of image and PDF requests: that is the most any reranker of these 8 could reach.

### Text tools (1,236 requests)

| First pick from                       |     top 1 |     top 3 | top 1, odd half | top 3, odd half |
| ------------------------------------- | --------: | --------: | --------------: | --------------: |
| MiniLM (today)                        |     80.3% |     93.3% |           81.1% |           94.5% |
| Reranker                              |     75.4% |     90.9% |           76.9% |           91.6% |
| Reranker, no settings re-rank         |     77.3% |     91.7% |           78.8% |           93.0% |
| σ blend, w = 0.95                     |     81.7% |     93.7% |           82.2% |           94.7% |
| **Linear blend, MiniLM + 0.01·logit** | **82.2%** | **94.5%** |       **82.5%** |       **95.1%** |

### Images and PDFs (418 single requests)

| First pick from                    |     top 1 |     top 3 | top 1, odd half | top 3, odd half |
| ---------------------------------- | --------: | --------: | --------------: | --------------: |
| MiniLM (today)                     |     87.6% |     96.4% |           86.6% |           95.7% |
| Reranker                           |     80.1% |     92.8% |           81.3% |           92.3% |
| Reranker, no settings re-rank      |     76.8% |     90.4% |           78.0% |           90.4% |
| **σ blend, w = 0.9**               | **89.0%** | **96.9%** |       **89.0%** |           96.2% |
| Linear blend, MiniLM + 0.002·logit |     88.0% |     96.4% |           87.1% |           95.7% |

The best weights differ between text and images (the linear blend's best weight is 0.01 for text and 0.002 for images), and both sit close to "MiniLM alone". On the even half, any weight that gives the reranker more say does worse.

### Near-twins

| First pick, near-twin tests | Text, all (255) | Text, odd (130) | Images, all (94) | Images, odd (46) |
| --------------------------- | --------------: | --------------: | ---------------: | ---------------: |
| MiniLM (today)              |           75.7% |           73.1% |            78.7% |            78.3% |
| Reranker                    |           69.8% |           69.2% |            72.3% |            78.3% |
| σ blend                     |           79.6% |           76.9% |            80.9% |            82.6% |
| Linear blend                |           79.6% |           76.9% |            80.9% |            80.4% |

The plan's target was 95%. The blends gain about 4 points; the reranker alone loses 4–6.

The reranker flips direction both ways. It fixes "text to hex pls" (hex decode → encode) and breaks "turn this text into hex bytes" and "whats the hexadecimal of this word" (encode → decode). Against today's first picks, the reranker alone fixes 83 text requests and breaks 143. For images it fixes 22 and breaks 53: it sends "crop it to 16:9" to batch crop, "rotate this image 90 degrees" to batch rotate, and "crop this image to a square" to circle. It does fix the background cut-out requests that MiniLM sends to "remove white". The σ blend fixes 24 text and 9 image requests and breaks 6 and 3.

### Out of scope

The best score a request gets, for real requests and for requests no tool does. The cut-off is chosen on the even-numbered requests (best "refused − turned away") and reported on the odd ones. Only 36 text and 55 image out-of-scope requests exist, so the odd half has 18 and 27: one request is 5.6 or 3.7 points.

| Text                 | Real p10 / p50 / p90 | Out of scope p50 / p90 | Cut-off | Odd: out of scope refused | Odd: real turned away |
| -------------------- | -------------------- | ---------------------- | ------: | ------------------------: | --------------------: |
| MiniLM, today's 0.45 | 0.40 / 0.60 / 0.77   | 0.34 / 0.45            |    0.45 |                     94.4% |                 16.3% |
| MiniLM, tuned        |                      |                        |   0.447 |                     94.4% |                 16.2% |
| Reranker logit       | −9.7 / 0.0 / 6.2     | −10.4 / −3.1           |   −4.31 |                     77.8% |                 28.5% |
| σ blend              | 0.38 / 0.59 / 0.78   | 0.32 / 0.43            |   0.425 |                     94.4% |                 15.4% |
| Linear blend         | 0.32 / 0.59 / 0.82   | 0.24 / 0.39            |   0.392 |                     94.4% |                 17.6% |

| Images and PDFs     | Real p10 / p50 / p90 | Out of scope p50 / p90 | Cut-off | Odd: out of scope refused | Odd: real turned away |
| ------------------- | -------------------- | ---------------------- | ------: | ------------------------: | --------------------: |
| MiniLM, today's 0.5 | 0.45 / 0.65 / 0.87   | 0.37 / 0.50            |     0.5 |                     88.9% |                 18.2% |
| MiniLM, tuned       |                      |                        |   0.505 |                     88.9% |                 20.1% |
| Reranker logit      | −8.3 / −0.6 / 6.4    | −8.4 / −3.8            |   −6.45 |                     63.0% |                 19.1% |
| σ blend             | 0.41 / 0.62 / 0.88   | 0.34 / 0.45            |   0.455 |                     88.9% |                 19.6% |
| Linear blend        | 0.44 / 0.64 / 0.88   | 0.36 / 0.49            |   0.491 |                     88.9% |                 19.1% |

The reranker separates them worse, not better. Its logits for real requests are spread wide: a quarter of the real text requests score below −5.4, where most out-of-scope requests sit. The ms-marco model judges whether a passage answers a search query, and a short tool description rarely "answers" a casual request. The blends separate about as well as MiniLM alone. Today's 0.45 and 0.5 are still the right cut-offs.

### Time

| Mean / p90 per request           | Text             | Images and PDFs  |
| -------------------------------- | ---------------- | ---------------- |
| MiniLM ranking (`rankByMeaning`) | 28 / 17 ms       | 13 / 13 ms       |
| Reranker, 8 pairs in one batch   | **330 / 531 ms** | **145 / 202 ms** |

Text costs more because the tool descriptions are longer (tool, name and description) than the image actions' text. The MiniLM text mean includes embedding every task description once, on the first requests. The pane was hidden while the bench ran; the worker's own clock was used, but a background page may get less CPU. Even if these timings are halved, the reranker is over the plan's 100 ms limit for text. Shorter candidate texts would cut that, at some cost in accuracy.

## Against the plan's targets

| Target (plan, stage 2)                  | Result                                                              |
| --------------------------------------- | ------------------------------------------------------------------- |
| Right first 88–90% (text routing alone) | 82.2% at best (linear blend); 75.4% with the reranker's score alone |
| Near-twins right ≥ 95%                  | 79.6% at best (77% on the odd half)                                 |
| Cleaner thresholds for the answers      | No: the reranker's scores separate out-of-scope requests worse      |
| Under 100 ms                            | 145 ms (images) to 330 ms (text), mean                              |

## Recommendation

**Drop it.** Don't wire the general reranker into the chat.

- **As a replacement for MiniLM's score**, which is what the plan proposed, it is worse everywhere: −5 points first pick for text, −7.5 for images, near-twins worse, out of scope worse.
- **As a blend**, it buys 1–2 points first pick (82.5% vs 81.1% text, 89.0% vs 86.6% images, odd halves) and about 4 on near-twins. That is not worth a second 24 MB download, a second model to load, and requests about 10 times slower. The two blend weights also disagree between text and images, so the gain is fragile.
- **What helps instead**:
    - Stage 1 (example phrasings per task) attacks the same wording gaps without a download.
    - For near-twins, the direction is in the words. "To hex" and "hex to", or "from JSON" and "to JSON", are cheap to read with code when the top two are a known pair. The plan already asks for that ("ask which way when the top two are a known pair").
    - If those leave a gap, stage 3 should fine-tune MiniLM itself, with near-twins as hard negatives, rather than a second model. Fine-tuning this reranker on our pairs is the other option: it already reads both texts at once. But it would still add the download and the time measured here.

## Reproducing

In the tool bench (`pnpm bench:tools`, port 3199, where MiniLM is already on the origin), or in the app, in the console:

```js
(await import('/@fs/<repo>/src/dev/reranker-bench/bench.ts')).runRerankerBench();
```

In the app the path is `/src/dev/reranker-bench/bench.ts`. The first run downloads the reranker (24 MB) into the browser's model cache. The run takes about 9 minutes and leaves the report in `window.rerankerBench`. The candidates' scores are kept in localStorage, so `rerankerReport()` from the same module re-scores them in seconds after a change to the scoring.
