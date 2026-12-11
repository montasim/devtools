# AI Workspace: end-to-end test of every tool

Measured 2026-12-11 in the running app (port 3100). The harness is `src/dev/tool-bench/e2e.ts`.

It sends every request through the chat's own code. `routeMessage` (`src/features/ai/workspace/route.ts`) is the function the page calls: split, narrowing, MiniLM, the kind bonus, the settings re-rank and the fits cut-off. Then `runToolAction` or `runAction` runs with the settings read. The result is compared with the same task run on the test's expected input and settings.

To run it, open the app, then in the console: `(await import('/src/dev/tool-bench/e2e.ts')).runE2E()`. It takes about 3 minutes. The bench page has a button for it too, but PDF page rendering doesn't work in the bench's build.

## Every tool once, through the chat runner

|                                                                                       | Run | Correct                 |
| ------------------------------------------------------------------------------------- | --- | ----------------------- |
| Text tools, on the documented example                                                 | 395 | **395**                 |
| Text tools that open their page instead                                               | 17  | n/a                     |
| Image and PDF actions, on generated sample files                                      | 96  | **96**                  |
| Image and PDF actions that open their page                                            | 23  | n/a                     |
| PDF actions that render pages: to JPG/PNG/WebP, rasterize, grayscale, crop to content | 6   | not run here (below)    |
| AVIF to JPG/PNG                                                                       | 2   | not run: no AVIF sample |

- "Correct" for text tools means the chat's text equals the API's result for the same example.
- For images and PDFs, "correct" means every file opens (images decode, PDFs load) or the text is there.
- The 6 page-rendering actions stall in a hidden tab: Chrome slows its timers to about once a minute. The test window wasn't on screen. PDF → PNG was run by hand in the chat and worked.

## Every request, from every angle

The tables in this section were measured with the first cut-off (MiniLM ≥ 0.35). The next section shows what changed when it was raised.

There are 1,236 text requests: 412 tasks × plain, casual, and with settings. Each request with an input was tried 7 ways: pasted as a chip, as a follow-up on an earlier result, and typed below, above, after a colon, in quotes, and appended. Compare tasks got two files. That makes 5,025 cases. The image/PDF set is 448 requests (418 single, 30 chains) on generated files.

Outcomes:

- **Right, as proposed:** the card proposes the right task first, and Run gives the expected result.
- **Right, after picking:** the right task is among the three shown (or under the cut-off), and gives the expected result when picked.
- **Asks for a value:** a required setting the request didn't give (JWT key, UTM source); the card asks before Run.
- **Ran, settings unchecked:** the right task ran with values read from a plain or casual request, whose test lists no settings to compare.
- **Wrong result:** the right task, but the settings were misread or the input was split wrong, so the result differs.
- **Wrong task proposed:** another task first and proposed, and the right one not among the three.
- **Not found:** the right task not among the three, and nothing proposed.

| Text, by angle | n     | Right, as proposed | Right, after picking | Asks for a value | Ran, settings unchecked | Wrong result | Wrong task | Not found | Test problem |
| -------------- | ----- | ------------------ | -------------------- | ---------------- | ----------------------- | ------------ | ---------- | --------- | ------------ |
| Pasted (chip)  | 744   | 64.9%              | 12.4%                | 1.9%             | 5.2%                    | 4.9%         | 7.7%       | 1.1%      | 1.9%         |
| Follow-up      | 744   | 63.6%              | 12.4%                | 1.9%             | 5.2%                    | 4.9%         | 9.0%       | 1.2%      | 1.7%         |
| Typed below    | 744   | 64.2%              | 12.1%                | 1.9%             | 5.2%                    | 5.3%         | 7.7%       | 1.6%      | 1.9%         |
| Typed colon    | 519   | 64.0%              | 11.4%                | 2.7%             | 4.8%                    | 7.0%         | 8.9%       | 0.2%      | 1.2%         |
| Typed quoted   | 519   | 65.1%              | 11.8%                | 2.7%             | 4.8%                    | 5.8%         | 8.1%       | 0.6%      | 1.2%         |
| Typed above    | 744   | 59.4%              | 10.8%                | 1.9%             | 5.1%                    | 6.1%         | 8.9%       | 6.2%      | 1.6%         |
| Typed appended | 519   | 29.9%              | 5.2%                 | 1.9%             | 4.0%                    | 14.4%        | 23.3%      | 20.4%     | 0.8%         |
| No input       | 456   | 44.5%              | 9.2%                 | 2.4%             | 25.2%                   | 13.6%        | 2.6%       | 2.2%      | 0.2%         |
| Two files      | 36    | 83.3%              | 5.6%                 | –                | 5.6%                    | 2.8%         | 2.8%       | –         | –            |
| **All text**   | 5,025 | **58.4%**          | 10.8%                | 2.1%             | 6.8%                    | **7.2%**     | **9.3%**   | **3.9%**  | 1.4%         |

| Images and PDFs    | n   | Right, as proposed | Right, after picking | Wrong result | Wrong task | Not found | No sample file | Test problem |
| ------------------ | --- | ------------------ | -------------------- | ------------ | ---------- | --------- | -------------- | ------------ |
| Single action      | 418 | **75.8%**          | 11.0%                | 3.8%         | 4.8%       | 0.7%      | 3.3%           | 0.5%         |
| Chains (2–3 steps) | 30  | **70.0%**          | 6.7%                 | –            | 10.0%      | 3.3%      | 6.7%           | 3.3%         |

| Out of scope (requests the app can't do) | n   | Correctly not proposed | **Proposed anyway** |
| ---------------------------------------- | --- | ---------------------- | ------------------- |
| Text                                     | 36  | 52.8%                  | **47.2%**           |
| Images and PDFs                          | 55  | 45.5%                  | **54.5%**           |

**How often the chat misses the tool call** is "wrong task" plus "not found":

- text overall: 13.2%;
- text with the input pasted or typed on its own line: about 9%;
- typed appended with nothing marking the input: 44%;
- images and PDFs: 5.5% (13.3% for chains).

Another 7.2% of text requests (3.8% for images and PDFs) reach the right tool and give a wrong result.

**Per tool**, on the pasted, no-input and two-file angles:

- **403 of 412** text tools give the expected result from at least one of their three requests.
- 174 do from all three.
- The 9 that never do:
    - lists in the request aren't read: `timezones/clock`, `math-tools/average`, `math-tools/weighted-average`;
    - routing: `daily-tools/random-picker` ("pick a winner"), `encrypt/encrypt` → decrypt;
    - test data the engine rejects: `cert-decoder/decode`, `cert-decoder/inspect`, `db-diagram/convert`, `encrypt/decrypt`.

**The page matches the harness.** 36 cases across the angles were driven through the real chat UI (typing, attaching, reading the card, clicking Run). All 36 proposed the same task, or nothing, as the harness recorded, and ran the same way.

## Raising the cut-off (second run, same day)

Below the cut-off the chat proposes nothing. It still lists the three closest tasks to pick from, so a right task under the cut-off costs one click; it isn't lost.

The scores show a clear separation:

| Group                                        | Median best score |
| -------------------------------------------- | ----------------- |
| Out-of-scope text requests                   | 0.34              |
| Text requests whose top task is right        | 0.62              |
| Out-of-scope image/PDF requests              | 0.37              |
| Image/PDF requests whose top action is right | 0.65              |

How the cut-off was picked:

- Each value was scored as: right proposals − wrong proposals − out-of-scope proposals.
- It was picked on the even- and odd-numbered halves separately. Both halves agree on about 0.45 for text and 0.5–0.55 for images and PDFs. The lower end was taken.
- A second rule on the margin over the next task was tried. It saved fewer wrong proposals than the right ones it cost, and its best value flipped between the halves, so it was dropped.

The new values are `FITS = 0.45` in `tool-commands/plan.ts` and `FITS = 0.5` in `file-commands/plan.ts`. Measured again with the same end-to-end test:

|                                                                    | Before (0.35) | After                                          |
| ------------------------------------------------------------------ | ------------- | ---------------------------------------------- |
| Text: out-of-scope requests proposed                               | 47.2%         | **8.3%** (3 of 36)                             |
| Images and PDFs: out-of-scope requests proposed                    | 54.5%         | **9.1%** (5 of 55)                             |
| Text: wrong task proposed                                          | 9.3%          | **6.0%**                                       |
| Text: right, as proposed                                           | 58.4%         | 55.1%                                          |
| Text: right, after picking                                         | 10.8%         | 13.9%                                          |
| Text: not found (nothing proposed, right task not among the three) | 3.9%          | 7.1%                                           |
| Images and PDFs, single: right, as proposed                        | 75.8%         | 69.1%                                          |
| Images and PDFs, single: right, after picking                      | 11.0%         | 17.7%                                          |
| Images and PDFs, single: wrong task proposed                       | 4.8%          | **3.6%**                                       |
| Images and PDFs, chains: right, as proposed                        | 70.0%         | 70.0% (50.0% while every step had to clear it) |
| Images and PDFs, chains: right, after picking                      | 6.7%          | 6.7%                                           |

A chain is proposed when its steps clear the cut-off on average and none scores below 0.35, the old cut-off. At first every step had to clear 0.5, which dropped chains to 50% with no gain on out-of-scope requests.

A miss is a wrong task proposed or the right one not found. The miss rate stays about the same (text 13.2% → 13.1%). What changed is the kind of miss: more often the chat proposes nothing, and less often it confidently proposes the wrong thing.

Still proposed out of scope:

- "make this csv into a pie chart image and email it to my boss" → CSV charts. This is half doable.
- "what security headers does this website send" → header parser.
- "send a GET request to this API" → the cURL fetch tool.
- "remove the watermark from this PDF" → add a watermark.
- PDF to Excel or Word → images to PDF.

## Fixed in the chat because of this test

- List and object settings (jq flags, CSV merge columns, cron fields, text-clean steps) were sent as text. 20 tools failed outright. `toOptions` now reads JSON, or `a, b, c` for a list.
- True/false settings given as booleans were read as Off.
- Required settings without a default (JWT key, UTM source, JSON query path, HMAC key, semver version…) ran into a raw validation error. The card now opens its settings, says "Fill in … to run it", and holds Run.
- Tasks whose required setting is a whole structured object (business documents, the CSP builder), and Excel import (a binary file), now open their page instead of failing in the chat.

## What the misses are

- **Proposing out-of-scope requests** was the largest problem: at the 0.35 cut-off, about half of them got a confident proposal. Fixed by the higher cut-offs above (now 8–9%).
- **Appended input** ("encode hello world"): the guessed split routes the whole message, which halves accuracy. The plan card shows the guessed input to correct, but the task is often wrong already.
- **Settings stated but not read** (189 of the wrong results):
    - lists ("3, 7, 10 and 20", "london and tokyo");
    - several numbers of the same kind put in the wrong setting (clamp 14→28 between 400 and 1200);
    - colours by name.
- **Settings nobody asked for** (`sample: "be"`, a table name swallowing the rest of the sentence).
- **Typed above / appended splits** that take the wrong part as input.

## Not covered here

- The 6 page-rendering PDF actions (see above), and AVIF, DOCX, PPTX, XLSX and HTML requests: no sample files.
- Follow-ups were tested in the harness, not by clicking through the UI.
- Secrets (hidden after reload) were checked by hand earlier, not in this harness.
