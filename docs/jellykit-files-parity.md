# JellyKit Files coverage

DevTools maps all 17 Files entries to working routes. Five reuse existing tools and twelve have new tasks.

| JellyKit entry        | DevTools route                     | Coverage                                                              |
| --------------------- | ---------------------------------- | --------------------------------------------------------------------- |
| Batch Image Processor | `/tools/image/batch`               | Added image resizing, conversion, quality controls and ZIP export     |
| File Inspector        | `/tools/file-inspector/inspect`    | Existing signature, MIME, size, date and hex preview                  |
| ZIP Extractor         | `/tools/zip/extract`               | Added individual and selected entry extraction                        |
| ZIP Creator           | `/tools/zip/create`                | Added ZIP export from files and folders                               |
| File Type Detector    | `/tools/file-inspector/type`       | Added a signature-based detector using the inspector engine           |
| File Size Analyzer    | `/tools/file-organizer/sizes`      | Added ranked folder totals and file sizes                             |
| Batch Rename          | `/tools/file-organizer/rename`     | Added a pattern preview and ZIP export                                |
| Duplicate File Finder | `/tools/file-organizer/duplicates` | Added duplicate groups and extra-copy sizes                           |
| File Compare          | `/tools/file-inspector/compare`    | Added exact comparison with the first differing byte offset           |
| Folder Overview       | `/tools/file-organizer/folder`     | Added counts and byte totals by file extension                        |
| Archive Browser       | `/tools/zip/browse`                | Added directory listing, filtering and TSV export                     |
| Hex Viewer            | `/tools/file-inspector/hex`        | Added paging, byte search, numeric inspection and page export         |
| Image Contact Sheet   | `/tools/image/contact-sheet`       | Added captioned grids with PNG and JPEG export                        |
| MIME Type Lookup      | `/tools/mime-types/reference`      | Existing extension and type search                                    |
| File Hash / Checksum  | `/tools/hash/file`                 | Existing SHA-256, SHA-384, SHA-512 and SHA-1 with digest verification |
| Encrypt File          | `/tools/encrypt/encrypt-file`      | Existing AES-256-GCM password encryption                              |
| Decrypt File          | `/tools/encrypt/decrypt-file`      | Existing decryption of DevTools .enc files                            |

ZIP browsing and extraction support standard, single-volume ZIP archives. Extraction supports stored and Deflate entries and checks uncompressed size and CRC. Batch jobs have browser memory limits shown by the workspace. DevTools uses its existing authenticated .enc format.

[JellyKit Files catalogue](https://jellykit.site/files/)
