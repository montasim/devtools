# Spec recheck: every workspace section against the app

A full pass on 2026-12-12 over the spec's 29 workspace sections (`design/spec/index.html`, `M[...]`),
each compared with a representative page in the running app at 1440 px. "Matches" means the spec's
regions are there: options strip, work area, inspector and status bar, with the spec's states.
The first pass found 19 sections different and 4 partly; they were rebuilt one at a time on
`claude/redesign-recheck`. The second pass left 7 partly (finer parts of the spec's pictures); those
were built next, and this table is the third pass.

| Section        | Page checked                      | Result  | Notes                                                                                                                            |
| -------------- | --------------------------------- | ------- | -------------------------------------------------------------------------------------------------------------------------------- |
| img-edit       | /tools/image/photo-editor         | Matches | Rail, strip, Details and History, Exact size crop.                                                                               |
| img-batch      | /tools/image/batch-resize         | Matches | Grid, inspector with Resize and Export.                                                                                          |
| pdf-read       | /tools/pdf/redact                 | Matches | Reader mode: page-thumbnail column with mark counts, Find all, page arrows, Redact and Document inspector, status.               |
| pdf-org        | /tools/pdf/merge                  | Matches | Page grid, selection actions, Files list.                                                                                        |
| media-video    | /tools/media/video-trim           | Matches | Timeline with Start and End handles, Source, Export (format, size, 30 fps, file estimate) and Trim inspector, fps in the status. |
| media-audio    | /tools/media/audio-trim           | Matches | Waveform or spectrogram under the selection (outside dimmed), Waveform · Spectrogram in the strip, Source and Trim inspector.    |
| media-rec      | /tools/media/screen-recorder      | Matches | Settings in the strip, Takes inspector with Save, "Nothing is uploaded; takes live in this tab".                                 |
| dev-xform      | /tools/jwt/decode                 | Matches | Decode · Encode · Verify strip, panes, status bar.                                                                               |
| dev-play       | /tools/regex/test                 | Matches | Pattern strip, Matches and Explanation, status.                                                                                  |
| dev-ref        | /tools/http-status/reference      | Matches | Search strip with class filter, details inspector, status.                                                                       |
| dev-net        | /tools/api-builder/request        | Matches | Request bar strip, Request · Response, History and Variables inspector ({{name}}, secrets kept in the tab), status.              |
| dev-build      | /tools/cron/build                 | Matches | Presets strip, form and result split, status.                                                                                    |
| dev-code       | /tools/web-playground/playground  | Matches | Run, Run as I type and file tabs in the strip, Explorer, minimap, console, problems in the status.                               |
| data-table     | /tools/csv/studio                 | Matches | Table, column inspector, undoable steps.                                                                                         |
| data-json      | /tools/json/tree                  | Matches | Find, Tree · Raw · Table, selected path; Selected and Query inspector on wide screens.                                           |
| text-xform     | /tools/text/clean                 | Matches | Settings strip, counts status bar.                                                                                               |
| text-doc       | /tools/markdown/to-html           | Matches | Formatting strip, Preview · HTML, Outline inspector, headings in the status. Export is the result Download.                      |
| text-diff      | /tools/text/diff                  | Matches | Options strip with ↑ ↓ change navigation and "Change i of N", added, removed and change counts.                                  |
| design-gen     | /tools/design/shadow              | Matches | Tools strip, canvas with code, Settings and Layers inspector (each layer, Add layer), status.                                    |
| design-check   | /tools/design/contrast            | Matches | Strip, report on the canvas, Settings inspector, status.                                                                         |
| design-diagram | /tools/mermaid/render             | Matches | Preview · Draw, theme and zoom strip, Selected inspector, status.                                                                |
| social-design  | /tools/social/image-maker         | Matches | Preset and safe areas strip, Size, Text and Background inspector, status.                                                        |
| social-post    | /tools/social/thread              | Matches | Platform and numbering strip, posts with counts, status.                                                                         |
| util-calc      | /tools/money-tools/loan           | Matches | Inputs and a large result, status with history count.                                                                            |
| util-timer     | /tools/stopwatch/pomodoro         | Matches | Focus · Short · Long strip, timer, Today and Lengths inspector, status.                                                          |
| files-browse   | /tools/zip/extract                | Matches | Filter and Extract selected strip, folders, entry details and Archive summary, status.                                           |
| files-hex      | /tools/file-inspector/hex         | Matches | Find and Go to strip, offset and File inspector, status.                                                                         |
| sec-gen        | /tools/password/generate          | Matches | Value, meter, Options, This session; random values and key pairs too.                                                            |
| biz-doc        | /tools/business-documents/invoice | Matches | Template · Currency · Paper strip, needed counter, status line.                                                                  |

Summary: 29 match, 0 partly, 0 different.

Notes on how the last seven were met:

- Shadow layers come from one set of settings, each a step deeper, so the Layers list shows each
  layer's CSS and adds or removes the last one; per-layer settings would change the engine and API.
- The video frame rate is measured from a moment of muted playback and left out when the browser
  can't tell; the Export estimate uses the recorder's bitrate.
- Explorer (from 1024 px), minimap and page thumbnails (from 768 px) are hidden on phones, where the
  spec's phone layout has no room for them.
