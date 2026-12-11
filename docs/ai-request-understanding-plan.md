# Understanding requests: the plan for the AI Workspace and search

Written 2026-12-11. Status: plan, nothing built yet.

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
