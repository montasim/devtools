# Understanding requests: the plan for the AI Workspace and search

Written 2026-12-11. Status: plan; stage 4 built (below).

## Goal

Any message a user types should get the right kind of answer. Most of the time that means the right tool. Sometimes it means a question back, or an honest "we don't do that". Everything keeps running on the device, offline, with models of 100 MB or less.

## Where we are today

Measured end to end (docs/ai-workspace-e2e.md):

- **How it works:** MiniLM (all-MiniLM-L6-v2, about 23 MB) compares the request with one description per task. Code splits the input from the instruction, reads the settings, and decides with a score cut-off whether to propose.
- **Routing alone:** the right task is first about 80% of the time, and among the three shown 93% (tool bench).
- **End to end, text:**
    - right task proposed and the right result: 55.1%;
    - right after picking it from the options: 13.9%;
    - wrong task proposed: 6.0%.
- **Requests we can't do:** still proposed 8–9% of the time.
- **Only two answers:** "here is the tool" or "here are the closest". There is no "we don't do that", no "did you mean", and no "open it on its page" as a planned answer.
- **Weak spots:**
    - near-twin tasks (add or remove a watermark, to or from CSV, encode or decode);
    - wordings unlike our descriptions;
    - requests no tool does.

## The five answers (shared by all stages)

| Answer                        | When                                                                                | What the user sees                                                                          |
| ----------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **Clear match**               | one task is clearly the best                                                        | the task with its settings, and Run                                                         |
| **Did you mean**              | two or three tasks are close                                                        | the choices, none preselected                                                               |
| **Missing something**         | the task is clear, but a required value, file or text is missing                    | a question for exactly that                                                                 |
| **Out of scope: on its page** | the task exists, but doesn't run in the chat (video trim, photo editor, PDF editor) | "This runs in its own tool", and a button that opens it with the file                       |
| **Out of scope: not offered** | nothing in DevTools does it (translate, write an email, book, chat)                 | "That's outside what DevTools does; we don't offer it yet", with a link to browse the tools |
| **Can't tell**                | nothing is close                                                                    | "I couldn't find a tool for that", with browse and search by name                           |

The answers are friendly and short. Nothing is "forbidden": out of scope just means we don't do it.

## Stage 1: the five answers, and examples instead of one description

No new model, no download.

**Build:**

- **Example phrasings:** 10–20 per task (about 540 tasks), the way people actually ask, including short, casual and misspelled requests. A task matches by its closest example, not by its description.
- **An "out of scope: not offered" set:** about 300 examples in groups:
    - translation, and writing or rewriting text;
    - general questions and chat;
    - booking, shopping and the weather;
    - acting on other services (email, cloud drives, social media);
    - media we don't support.

    It's ranked like a task: when it wins, the answer is "not offered".

- **Decision rule:** the best score, the gap to the second, and which side won (a task, a page-only task, or out of scope) pick one of the five answers. The thresholds are set on a tuning half and checked on the other half.
- **Chat cards** for each answer. Global search (⌘K) uses the same examples for "by meaning".

**Data, and keeping the score honest:**

- Two sets:
    - an **example set** the system matches against;
    - a **test set** it never sees.
- If the same writer produced both, the test would flatter us. So the test set is:
    - today's tests;
    - new requests written by a separate process, in other styles (typos, other languages' English, very short);
    - about 100 requests you or other people write by hand. These are the most valuable.

**Measured, one number per answer:**

- clear match: right task;
- did you mean: right task among the choices;
- missing something: asks for the right thing;
- out of scope: correctly declined, and the right kind of decline;
- harm: real requests wrongly declined. This one must stay low, because a wrong "we don't do that" loses the user.

**Done when:** every number above is reported before and after, on the test set. The wrong-decline rate is at most 2%, and out-of-scope requests are proposed a task at most 5% of the time.

### Stage 1 results (built)

**What was built:**

- `src/features/ai/request-examples.json`: 8,231 example requests over 661 targets (text tools, image and PDF actions, page-only tasks, and 10 groups of "not offered"). The live network tools (WHOIS, DNS, SSL, short links…) count as page-only, and page tasks that a chat action already does (image resize, convert, edit…) are left out.
- The search model embeds them once (about 100 s here) and caches the vectors on the device (Cache Storage). The AI Workspace starts this when the model is ready; until then it ranks by the descriptions with the old cut-offs.
- `src/features/ai/answers.ts` decides the answer from the evidence; the cut-offs are `TOOL_CUTOFFS` and `FILE_CUTOFFS`.
- Chat: "not offered" and "can't tell" say so and offer Browse the tools; "works in its own tool" offers to open the two best pages; "did you mean" uses the plan card. "Missing something" is the required-settings prompt, as before.
- ⌘K "By meaning" also scores tasks by their examples.
- Bench: `src/dev/tool-bench/answers.ts` (`collectAnswers`). `answer-tests.json` is a held-out set written apart from the examples: 150 page-only, 150 not-offered and 30 vague requests.

**Measured** (all 2,105 bench requests; cut-offs chosen on the even half, the odd half alone gives figures within about 2 points):

| Text requests                       | Before | Stage 1 |
| ----------------------------------- | ------ | ------- |
| Right task proposed                 | 55.1%  | 81.4%   |
| Did you mean (the right one listed) | –      | 5.9%    |
| Wrong task proposed                 | 6.0%   | 7.7%    |
| Real request wrongly declined       | –      | 1.3%    |
| Out of scope correctly declined     | –      | 81.9%   |
| Out of scope proposed a task        | 8.3%   | 2.7%    |
| Page-only request sent to its page  | –      | 89.6%   |
| Vague request: "can't tell"         | –      | 90%     |

| Image and PDF requests              | Before | Stage 1        |
| ----------------------------------- | ------ | -------------- |
| Right action proposed               | 69.1%  | 76.6%          |
| Did you mean (the right one listed) | –      | 6.3%           |
| Wrong action proposed               | 3.6%   | 14.0%          |
| Real request wrongly declined       | –      | 2.2%           |
| Out of scope correctly declined     | –      | 73.1%          |
| Out of scope proposed an action     | 9.1%   | 9.0%           |
| Page-only request sent to its page  | –      | 92% (23 of 25) |

Chains: all 34 proposed (70% before).

**Against "done when":** text meets both limits (1.3% wrong declines, 2.7% out of scope proposed). Images and PDFs miss both: 2.2% wrong declines and 9.0% out of scope proposed. Their wrong proposals rose because more requests are now proposed instead of asked. These near-twin actions are what stage 2's reranker is for.

## Stage 2: a reranker for near-twins

**Download:** about 23 MB, and asked first, like MiniLM.

**Build:**

- A small cross-encoder (a MiniLM-size reranker such as `ms-marco-MiniLM-L-6-v2`, quantized) reads the request together with each of the top 8 candidates. MiniLM looks at each sentence on its own; the reranker reads both at once, so it notices "remove" versus "add" and "to" versus "from".
- Its score replaces MiniLM's for the decision rule in stage 1. It's better calibrated, so the five answers get cleaner thresholds.
- It runs only on the top 8, so it adds tens of milliseconds, not hundreds.
- Global search uses it for "by meaning" too.

**Measured:** the same numbers as stage 1, plus near-twin pairs on their own (a set of add/remove, to/from, encode/decode requests) and time per request on a slow laptop.

**Done when:** right-first rises clearly (target 88–90% for routing alone), near-twin pairs are right at least 95% of the time, and the time stays under 100 ms.

**Risk:** a general reranker is trained on web search, not tool requests, and may help less than hoped. Stage 2 then shows where training (stage 3) is needed.

## Stage 3: train on our own tools (only if stages 1–2 leave a gap)

No extra download for users: the trained model replaces one they already have.

**Build:**

- Fine-tune MiniLM (or the reranker) on the stage-1 example set:
    - pairs of request and right task;
    - hard negatives from near-twins;
    - the out-of-scope set as its own class.
- Training runs on a developer machine (Python, sentence-transformers). The result is exported to ONNX and quantized to the same size.
- **Hosting:** today the models load from huggingface.co. A trained model needs a home: our own Hugging Face repository, or the app's own static files. This is a decision for you.
- A script keeps the training repeatable when tools are added.

**Measured:** the same test set, which is never used in training, and the hand-written requests in particular.

**Done when:** it beats stage 2 on the hand-written requests. Beating it only on generated ones would mean it learnt our own writing style.

**Risk:** it must be retrained when tools change. A new tool without examples is found only by its description until the next training.

## Stage 4: learn from each user's choices, on their device (optional)

No download, and nothing leaves the device.

**Build:**

- When a user picks a task from "Did you mean" or the options, the device remembers their wording with that task.
- Next time, a similar wording ranks that task higher, for that user only.
- Settings get "Clear what the AI Workspace learnt" and an off switch.
- Only the request words are stored, never the input or results. Secrets are never stored.

**Measured:** replay tests, where a user corrects the chat once and a similar request comes next. Also how much it stores, and that nothing ends up in Save, Share or the network.

**Done when:** a corrected wording is right the next time, at least 90% of the time, and Clear really clears.

**Risk:** a wrong pick teaches the wrong thing. A learnt choice needs two picks before it outranks the model, and the user can always see the other options.

### Built (2026-12-11)

- **Remembering:** `src/features/ai/learnt-picks.ts`. When a plan card runs or opens an option that wasn't the proposed first one (or any option when nothing was proposed), each step's request words (`ToolRoute.text` or the step text) are stored with the action name. That covers text tool tasks and image/PDF actions.
    - It never stores the input, files or results.
    - It stores nothing for actions with `secretKeys` or a secret input, or when the words contain an input or a secret value.
    - The picks live in localStorage (`devtools-ai-learnt-picks`), up to 300, oldest dropped first. Save, Share, Library, email and the network never see them.
- **Using them:** `withLearnt(text, hits)` runs once per ranking, before the cut-off: one line in `planToolRequest` and one in `planRequest`. A stored wording with MiniLM similarity of at least 0.8 counts as one pick of its action.
    - From 2 picks, the action outranks the model: 0.2 above the best other candidate and at least 0.75, so it clears both cut-offs and the settings re-rank.
    - With 1 pick, it moves to just under the first, so it is shown but not proposed.
    - When nothing learnt applies, there is no extra model call and the scores are untouched.
- **Settings:** an "AI Workspace" section with the switch "Learn from my choices in the AI Workspace" (on by default) and "Clear what the AI Workspace learnt (n)". Clear removes the storage key.

**Measured** with the replay `src/dev/tool-bench/learnt-replay.ts` (in the app console: `(await import('/src/dev/tool-bench/learnt-replay.ts')).runLearntReplay()`, about 1 minute). Each case starts from an empty store, and the store already in the browser is put back afterwards.

- **Requests:** 1,641 (1,236 text, 405 single image/PDF).
    - 367 have the right task shown but not proposed: these are the ones a user can correct.
    - 133 never have the right task among the options, so the card can't teach them.
- **Near wording:** "please …" and "can you …" versions of the request.

| After the user picks the right task | Text: proposed | Text: shown | Files: proposed | Files: shown |
| ----------------------------------- | -------------- | ----------- | --------------- | ------------ |
| Same wording, 1 pick                | 3.5%           | 96.5%       | 2.4%            | 97.6%        |
| Near wording, 1 pick                | 8.3%           | 91.2%       | 7.2%            | 90.4%        |
| **Same wording, 2 picks**           | **97.5%**      | 2.5%        | **97.6%**       | 2.4%         |
| **Near wording, 2 picks**           | **97.2%**      | 2.5%        | **95.8%**       | 1.8%         |
| Another test wording, 2 picks       | 1.8%           | 83.2%       | 20.5%           | 72.0%        |

- **Two picks:** a corrected wording is proposed right 97–98% of the time, which meets the target of 90%.
    - The 2.5% of text cases that stay "shown" are password, JWT and encryption tasks. They are never learnt, by design.
    - A clearly different wording of the same task is mostly not reached at a similarity of 0.8, which is intended.
- **Everything learnt at once:** each correction picked twice, capped at the newest 300 picks. Then 149 more requests are proposed right and 7 that were right are lost (of 1,141).
- **Self-checks:** they all pass:
    - nothing is stored for a secret task, for words that contain the input, or while the switch is off;
    - Clear empties the store.
- **Existing checks:** `check-tool-mixed`, `check-tool-narrowing`, `check-tool-settings` and `check-model-bench` don't load the changed files, and their numbers are unchanged (the image/PDF guard is still 94.0%). The routing numbers are unchanged too: with nothing learnt, the planners skip the extra step.
- **End-to-end bench, before and after** (`runE2E`, 5,564 cases, each run from a fresh page, since the order of earlier queries can flip near-ties):

    | Proposed right                 | Before (bbe5680) | Branch, nothing learnt | Branch, 300 picks learnt |
    | ------------------------------ | ---------------- | ---------------------- | ------------------------ |
    | Text (5,025)                   | 2,788 (55.5%)    | 2,788 (55.5%)          | 2,871 (57.1%)            |
    | Image/PDF single (418)         | 285 (68.2%)      | 289 (69.1%)            | 357 (85.4%)              |
    | Image/PDF chain (30)           | 21               | 21                     | 22                       |
    | Out of scope, nothing proposed | 33 + 50          | 33 + 50                | 33 + 50                  |
    - **Nothing learnt:** the proposed task is the same for all 5,564 cases. The 5 outcomes that differ are image/PDF runs whose result differed (the chosen task was the same).
    - **300 picks learnt:** 324 corrected requests were each picked twice, and the cap kept the newest 150 (all 80 image ones, about 70 text ones). That fixed 73 of 73 image cases and 94 text cases. 18 cases that were proposed right are now shown under "Or:" instead: 13 text, 5 image. Wrong tasks proposed: 295 text and 15 image, the same as before.
    - **Speed:** routing a request it hasn't seen takes 10.2 ms median (p90 12.4) with nothing learnt and 11.6 ms (p90 14.9) with 300 picks. The whole bench took 695 s and 985 s in a hidden tab, where the timers are throttled.

- **In the browser:**
    - the pick was still stored after a reload;
    - one pick put the task under "Or:", and a second pick made a third, reworded request propose it;
    - the switch and Clear work, at 32px with no overflow at 375 and 1440px;
    - the network log showed no request carrying the picks.

## All stages merged (2026-12-11)

Stages 1 and 4 are merged; stage 2 is kept as a bench only (`src/dev/reranker-bench`, see [reranker-bench.md](reranker-bench.md)). Learnt picks are added after the example scores and before the answer is decided, so a pick made twice is proposed directly.

**With nothing learnt** (a new user), the merged code gives the same answer as stage 1 for all 2,105 bench requests:

|                                                  | Before (description only) | Merged          |
| ------------------------------------------------ | ------------------------- | --------------- |
| Text: right task proposed                        | 55.1%                     | 81.4%           |
| Text: wrong task proposed                        | 6.0%                      | 7.7%            |
| Text: out of scope proposed a task               | 8.3%                      | 2.7%            |
| Text: real request wrongly declined              | –                         | 1.3%            |
| Images and PDFs: right action proposed           | 69.1%                     | 76.6%           |
| Images and PDFs: wrong action proposed           | 3.6%                      | 14.0%           |
| Images and PDFs: out of scope proposed an action | 9.1%                      | 9.0%            |
| Chains proposed                                  | 70%                       | 100% (34 of 34) |

**With learnt picks** (`runLearntReplay` on the merged code):

- After two picks, the same or a near wording is proposed first 96% of the time (text) and 97% (images and PDFs). After one pick it moves into the options.
- With 300 picks stored, 148 more of 1,641 requests get the right task proposed and 3 lose it.
- Nothing is stored for secret tasks, for words holding the input, or with learning off; Clear empties the store.

## Web lookups and the URL shortener in the chat (2026-12-11)

The chat now runs ten live tasks itself instead of only opening their pages: link preview, DNS, WHOIS, SSL/TLS, HTTP security headers, CORS, robots.txt, sitemap, RSS from a URL, and the URL shortener (`LIVE_IN_CHAT` in `tool-actions.ts`). The card says before Run that the address goes to the DevTools server. A request that names no address ("when does my ssl cert expire") gets the task and an address field, and Run waits for it. The short link's owner token is shown once with it and never saved. Requests the user writes (API builder, cURL, GraphQL), the webhook inbox, Share, the load test and link stats or revoke stay on their pages.

The examples for these ten tasks now point at the chat actions, and the held-out tests expect a match. Of the 47 bench requests for them, 43 get the right task, against 26 before the address fix. The rest of the bench is unchanged.

## Text by meaning and Browser Info in the chat (2026-12-11)

Group lines by meaning, Find similar lines, Key phrases and Browser Info now run in the chat. They have no REST endpoint, so they are chat-only actions (`tool-commands/chat-actions.ts`) that run the pages' own code: `ai/meaning-run.ts` (shared with the meaning page) and `developer/device-info.ts` (shared with Browser Info). A meaning request without its text ("group these customer comments") is proposed, and the card asks for the text before Run.

The examples for these four tasks now point at the chat actions, and the 5 held-out tests for them expect a match: all 5 get it, against 0 before. Against the base commit in the same browser: text right task 81.4% → 81.6%, images and PDFs 77.0% → 77.7%, out of scope proposed 4.2% → 3.9%. Two requests that were not answered right before now get the wrong task proposed ("show the differences between two texts" → Find similar lines, "a 3840 by 2160 screen with a 32 inch diagonal" → Browser Info).

## Order and decisions

1. **Stage 1 first.** It gives the five answers, which every later stage builds on, and it needs no decisions from you.
2. **Stage 2** after stage 1's numbers, with your OK for the 23 MB download.
3. **Stage 3** only if stage 2 leaves a real gap. Needs your decision on where to host the trained model.
4. **Stage 4** whenever you like, after stage 1. It doesn't depend on stages 2 or 3.

Each stage ends with a measured before-and-after report in this folder, and nothing moves on without it.

**Open decisions for you:**

- About 100 hand-written test requests from you or others. The plan works without them, but the score is less trustworthy.
- Stage 2: the reranker download (about 23 MB).
- Stage 3: where to host a trained model.
- Stage 4: whether to offer it at all, and whether it's on by default.

## Social image sizes in the chat (2026-12-11)

With an image attached, the chat now runs the social image resizer and the nine platform sizes itself: Instagram post and story, X post and header, LinkedIn post and banner, YouTube thumbnail and banner, and Open Graph. These are the `image_social_*` actions in `file-commands/actions.ts`. They draw with the page's own canvas code, `exportSocialImage`, at the page's default size and Cover fit. The output is a PNG with the photo on the page's default background, without a headline, guides or darkening overlay. On the card, Change settings sets the Fit (Cover, Contain or Stretch) and, for the resizer, the Size preset. The request can also name them: "without cropping" or "padding" gives Contain, and "stretch" gives Stretch.

The examples:

- Each size now has photo-worded examples (`image_social_*`). Its `page:social-*` examples are unchanged, so a request without a photo still opens the page.
- With a file attached, the page examples of a task the file's own action does don't count (`planRequest`). Only these nine tasks have both kinds of entry.

Bench, measured on the same metric in the same browser session:

|                                        | Before | After |
| -------------------------------------- | ------ | ----- |
| Text: right task proposed              | 81.4%  | 81.6% |
| Images and PDFs: right action proposed | 75.9%  | 76.3% |

Most of the text difference is run-to-run noise: unrelated tasks change between identical runs. The image and PDF requests whose answer changed are out-of-scope ones. Each was still declined correctly, with a social size as the closest action.

The held-out tests have 11 new cases. "resize this to 1080x1080" and "make it 1280 by 720 pixels" still go to resize, and "crop this to a square" still goes to crop. Five misses are known:

- Three ask for text or guides with a photo attached and now get the size: "make a youtube thumbnail with big text", "instagram story image with safe zones", and "design a social media post with my photo and a headline".
- "make an instagram post" without a photo is declined as not offered. This was already the case before the change.
- "make a meme with this pic" is declined as not offered. This was already the case before the change.
