# Spec recheck: every workspace section against the app

A full pass on 2026-12-12 over the spec's 29 workspace sections (`design/spec/index.html`, `M[...]`),
each compared with a representative page in the running app at 1440 px. "Matches" means the spec's
regions are there: options strip, work area, inspector and status bar, with the spec's states.

| Section        | Page checked                      | Result    | What is different                                                                                              |
| -------------- | --------------------------------- | --------- | -------------------------------------------------------------------------------------------------------------- |
| img-edit       | /tools/image/photo-editor         | Matches   | Rail, strip, Details and History, Exact size crop.                                                             |
| img-batch      | /tools/image/batch-resize         | Matches   | Grid, inspector with Resize and Export.                                                                        |
| pdf-read       | /tools/pdf/redact                 | Different | Old Preview panel ("Drop a PDF here or browse, Up to 50 MB"); no thumbnails, rail, Redact inspector or status. |
| pdf-org        | /tools/pdf/merge                  | Matches   | Page grid, selection actions, Files list.                                                                      |
| media-video    | /tools/media/video-trim           | Partly    | Mode frame, but "Choose a file and select Process"; check monitor, timeline and handles.                       |
| media-audio    | /tools/media/audio-trim           | Partly    | As video: check waveform selection, Waveform · Spectrogram.                                                    |
| media-rec      | /tools/media/screen-recorder      | Partly    | Strip has settings; no Takes inspector; status "Preparing recording".                                          |
| dev-xform      | /tools/jwt/decode                 | Different | Two panes; no Decode · Encode · Verify strip, view switch or status bar.                                       |
| dev-play       | /tools/regex/test                 | Different | No pattern strip, Matches and Explanation inspector, or status.                                                |
| dev-ref        | /tools/http-status/reference      | Different | One long list; no search strip with class filter, details inspector, or status.                                |
| dev-net        | /tools/api-builder/request        | Different | Request card; no request bar strip, History and Variables inspector, or status.                                |
| dev-build      | /tools/cron/build                 | Different | Preset list card; no presets strip, form and result split, or status.                                          |
| dev-code       | /tools/web-playground/playground  | Different | Editor and preview; no explorer, tabs, console panel or status.                                                |
| data-table     | /tools/csv/studio                 | Matches   | Table, column inspector, undoable steps.                                                                       |
| data-json      | /tools/json/tree                  | Different | JSON workspace panes; no find strip with Tree · Raw · Table, Selected and Query inspector.                     |
| text-xform     | /tools/text/clean                 | Different | No transform chips strip or counts status bar.                                                                 |
| text-doc       | /tools/markdown/to-html           | Different | No formatting strip, Outline inspector or status.                                                              |
| text-diff      | /tools/text/diff                  | Different | No Side by side · Unified strip with change navigation or status.                                              |
| design-gen     | /tools/design/shadow              | Different | Settings card and CSS; no presets strip, layer inspector, docked code or status.                               |
| design-check   | /tools/design/contrast            | Different | Report card; no colours strip, large badges, Suggestions inspector or status.                                  |
| design-diagram | /tools/mermaid/render             | Different | Panes; no diagram-type strip with zoom, Selected inspector or status.                                          |
| social-design  | /tools/social/instagram-post      | Different | Preview with settings; no text strip, Size and Layers inspector or status.                                     |
| social-post    | /tools/social/thread              | Different | Panes; no platform strip or counts status with Copy all.                                                       |
| util-calc      | /tools/money-tools/loan           | Different | Form card; no status line with Copy result.                                                                    |
| util-timer     | /tools/stopwatch/pomodoro         | Different | Settings card; no presets strip, Today inspector or status.                                                    |
| files-browse   | /tools/zip/extract                | Different | Source and result panes; no filter strip, tree, file inspector or status.                                      |
| files-hex      | /tools/file-inspector/hex         | Different | Source and result panes; no find and go-to strip, Selection inspector or status.                               |
| sec-gen        | /tools/password/generate          | Matches   | Value, meter, Options, This session; random values and key pairs too.                                          |
| biz-doc        | /tools/business-documents/invoice | Partly    | Needed counter is there; no Template · Currency · Paper strip or status line.                                  |

Summary: 6 match, 4 partly, 19 different. The different ones were built in phases 3 to 5 as flush
panes and cards, not as the spec's modes. Each needs its mode built from the shared regions
(`ModeLayout`, `OptionsStrip`, `InspectorSection`, `StatusBar`) and applied to every tool it covers.
