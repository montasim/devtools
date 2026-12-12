# Spec recheck: every workspace section against the app

A full pass on 2026-12-12 over the spec's 29 workspace sections (`design/spec/index.html`, `M[...]`),
each compared with a representative page in the running app at 1440 px. "Matches" means the spec's
regions are there: options strip, work area, inspector and status bar, with the spec's states.
The first pass found 19 sections different and 4 partly; they were rebuilt one at a time on
`claude/redesign-recheck`, and this table is the second pass.

| Section        | Page checked                      | Result  | Notes                                                                                                        |
| -------------- | --------------------------------- | ------- | ------------------------------------------------------------------------------------------------------------ |
| img-edit       | /tools/image/photo-editor         | Matches | Rail, strip, Details and History, Exact size crop.                                                           |
| img-batch      | /tools/image/batch-resize         | Matches | Grid, inspector with Resize and Export.                                                                      |
| pdf-read       | /tools/pdf/redact                 | Partly  | Reader mode: Find all, page arrows, Redact and Document inspector, status. No page-thumbnail rail.           |
| pdf-org        | /tools/pdf/merge                  | Matches | Page grid, selection actions, Files list.                                                                    |
| media-video    | /tools/media/video-trim           | Partly  | Timeline with Start and End handles, Source and Trim inspector, status. No export size estimate or fps line. |
| media-audio    | /tools/media/audio-trim           | Partly  | Same timeline and inspector. The selection is not drawn over a waveform; no Waveform · Spectrogram switch.   |
| media-rec      | /tools/media/screen-recorder      | Matches | Settings in the strip, Takes inspector with Save, "Nothing is uploaded; takes live in this tab".             |
| dev-xform      | /tools/jwt/decode                 | Matches | Decode · Encode · Verify strip, panes, status bar.                                                           |
| dev-play       | /tools/regex/test                 | Matches | Pattern strip, Matches and Explanation, status.                                                              |
| dev-ref        | /tools/http-status/reference      | Matches | Search strip with class filter, details inspector, status.                                                   |
| dev-net        | /tools/api-builder/request        | Partly  | Request bar strip, Request · Response, History inspector, status. No Variables section.                      |
| dev-build      | /tools/cron/build                 | Matches | Presets strip, form and result split, status.                                                                |
| dev-code       | /tools/web-playground/playground  | Partly  | Run, Run as I type and file tabs in the strip, console, problems in the status. No explorer or minimap.      |
| data-table     | /tools/csv/studio                 | Matches | Table, column inspector, undoable steps.                                                                     |
| data-json      | /tools/json/tree                  | Matches | Find, Tree · Raw · Table, selected path; Selected and Query inspector on wide screens.                       |
| text-xform     | /tools/text/clean                 | Matches | Settings strip, counts status bar.                                                                           |
| text-doc       | /tools/markdown/to-html           | Matches | Formatting strip, Preview · HTML, Outline inspector, headings in the status. Export is the result Download.  |
| text-diff      | /tools/text/diff                  | Partly  | Options strip and added, removed and change counts. No next and previous change buttons in the strip.        |
| design-gen     | /tools/design/shadow              | Partly  | Tools strip, canvas with code, Settings inspector, status. The inspector lists settings, not layers.         |
| design-check   | /tools/design/contrast            | Matches | Strip, report on the canvas, Settings inspector, status.                                                     |
| design-diagram | /tools/mermaid/render             | Matches | Preview · Draw, theme and zoom strip, Selected inspector, status.                                            |
| social-design  | /tools/social/image-maker         | Matches | Preset and safe areas strip, Size, Text and Background inspector, status.                                    |
| social-post    | /tools/social/thread              | Matches | Platform and numbering strip, posts with counts, status.                                                     |
| util-calc      | /tools/money-tools/loan           | Matches | Inputs and a large result, status with history count.                                                        |
| util-timer     | /tools/stopwatch/pomodoro         | Matches | Focus · Short · Long strip, timer, Today and Lengths inspector, status.                                      |
| files-browse   | /tools/zip/extract                | Matches | Filter and Extract selected strip, folders, entry details and Archive summary, status.                       |
| files-hex      | /tools/file-inspector/hex         | Matches | Find and Go to strip, offset and File inspector, status.                                                     |
| sec-gen        | /tools/password/generate          | Matches | Value, meter, Options, This session; random values and key pairs too.                                        |
| biz-doc        | /tools/business-documents/invoice | Matches | Template · Currency · Paper strip, needed counter, status line.                                              |

Summary: 22 match, 7 partly, 0 different. What is left in the partly rows is named in their notes:
mostly finer parts of the spec's pictures (thumbnails, a waveform under the selection, an explorer,
layers) rather than missing regions.
