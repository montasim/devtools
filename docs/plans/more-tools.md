# Plan: 15 more tools

Written 2026-12-04. Each tool must pass the **Definition of done** in [AGENTS.md](../../AGENTS.md),
through the same 9 steps as [new-tools.md](new-tools.md#what-every-tool-needs-the-same-9-steps)
(registry, catalogue card, page, skeleton, states, Save/Share/Library, guide, REST API,
`check-api.mjs`). This plan only says what is specific to each one. It is checked against the code as
it is today: 69 tools, registry in `src/features/json/tasks/registry.ts`.

Already installed and reused below: `js-beautify` (CSS/HTML formatting today), `yaml`, `qrcode`,
`hash-wasm` (password hashing), `xlsx` (JSON's Download → Excel, loaded on demand; see decision 5).

Several items become **tasks of an existing tool** rather than new tools, so the catalogue doesn't
fill up with one-task tools. That gives **7 new tools and 8 new tasks**.

| #   | What                             | Where                         | New dependency           | Size |
| --- | -------------------------------- | ----------------------------- | ------------------------ | ---- |
| 1   | JavaScript format/minify         | new tool `javascript`         | `terser` (lazy)          | M    |
| 2   | JSON → code types                | task in `json`                | none                     | M    |
| 3   | QR code reader                   | task in `qr-code`             | `jsqr` (lazy)            | S–M  |
| 4   | AES encrypt / decrypt            | new tool `encrypt`            | none                     | M    |
| 5   | Date calculator                  | tasks in `timestamp`          | none                     | S–M  |
| 6   | EXIF viewer and stripper         | task in `image`               | `exifr` (lazy)           | M    |
| 7   | Image palette, data URI snippets | task in `image`, Base64 tweak | none                     | S    |
| 8   | SSH keys (Ed25519)               | task in `rsa-key`             | none                     | M    |
| 9   | CSP builder, security headers    | tasks in `http-headers`       | none                     | M–L  |
| 10  | Hash cost tester                 | task in `password`            | none                     | S    |
| 11  | .gitignore and license           | new tool `project-files`      | none                     | M    |
| 12  | Docker run ↔ Compose             | new tool `docker`             | none                     | M    |
| 13  | Semver checker                   | new tool `semver`             | `semver`                 | S–M  |
| 14  | Excel → CSV / JSON               | tasks in `csv`                | SheetJS (see decision 5) | M    |
| 15  | MessagePack / CBOR / Protobuf    | new tool `binary`             | none                     | M–L  |

## Group A: code and data formats (JSON workspace)

### 1. JavaScript formatter and minifier (`javascript`)

- **Tasks**: `js-format`, `js-minify`, `js-validate`, `js-compare`, `js-api`. The same set CSS and
  HTML have.
- **Layout**: the JSON `Workspace` (input | result), like CSS. Indent setting from the shared bar.
- **Engine**:
    - Format: `js-beautify` (already used for CSS and HTML), so formatting matches those tools.
    - Minify and validate: **`terser`**, lazy-loaded on this page only. Its parser gives the line and
      column of a syntax error, so Validate points at the problem like the JSON validator does.
    - Compare: the existing diff engine on the formatted text.
- **TypeScript**: see decision 1. `js-beautify` tolerates most type annotations, but `terser` can't
  parse TypeScript, so minify and validate would be JavaScript only.
- **Highlight**: add `'javascript'` to `highlight.ts` (keywords, strings, comments, numbers).
- **API**: `format`, `minify`, `validate`.
- **Size**: M.

### 2. JSON → code types (task `json-code` in `json`)

- One task with a **language** setting rather than five tasks, since JSON already has 16:
  Go structs (with `json:"…"` tags), Python dataclasses, Zod schema, Rust structs (serde), C#
  records. TypeScript stays its own task so existing links keep working.
- **Engine**: split `toTypeScript` in `engine/convert.ts` into a shared shape pass (merging object
  shapes across array items, optional fields, `null`, mixed types) and one small printer per
  language. Names go through each language's rules (Go exports, Python `snake_case`, Rust keywords
  `r#type`).
- **Odd inputs**: top-level array, empty object, mixed-type arrays (→ `any` / `interface{}` /
  `Any` / `serde_json::Value` / `object`), keys that aren't valid identifiers (tags or renames).
- **API**: `code` with `language`. Check: one fixture per language with its exact output.
- **Size**: M.

### 14. Excel → CSV / JSON (tasks in `csv`)

- **Tasks**: `csv-from-excel` (drop an `.xlsx`, `.xls` or `.ods`, pick the sheet, get CSV or JSON)
  and `csv-to-excel` (CSV → `.xlsx` download).
- **Layout**: the CSV workspace; the input pane takes the file, a sheet picker sits in the result
  header. The table view shows the sheet as it will be converted.
- **Odd inputs**: empty sheets, merged cells (value in the first cell), dates (ISO 8601 out),
  formulas (their last calculated value), very wide sheets.
- **Library**: `library: false` for `csv-from-excel` (it's a file, like the image tools). The
  converted CSV can be saved as usual.
- **API**: `from-excel` takes the file as base64 (under 3 MB, the function body limit is 4.5 MB) and
  returns CSV or JSON per sheet.
- **Dependency**: decision 5.
- **Size**: M.

### 15. MessagePack, CBOR and Protobuf (`binary`)

- **Tasks**: `msgpack-decode`, `msgpack-encode`, `cbor-decode`, `cbor-encode`, `protobuf-decode`,
  `binary-api`.
- **Input**: hex, base64 or a dropped file (auto-detected, with a switch to force one).
- **Engine**: hand-written, no dependency. MessagePack and CBOR are short specs (about 200 lines each,
  with the official test vectors in `check-api.mjs`).
    - Binary values show as hex; CBOR tags and MessagePack extensions are labelled.
    - Integers beyond 2^53 come out as strings, with a note, so nothing is silently rounded.
- **Protobuf without a schema**: decodes the wire format into field numbers and wire types, and
  guesses nested messages and strings (shown as guesses). A `.proto` schema is decision 6.
- **Result**: the JSON view (tree and text) plus a byte map that highlights which bytes made which
  value.
- **API**: `decode` and `encode` per format.
- **Size**: M–L.

## Group B: security

### 4. AES encrypt / decrypt (`encrypt`, security workspace)

- **Tasks**: `aes-encrypt`, `aes-decrypt`, `encrypt-api`.
- **Layout**: input | result (`SPLIT`). The password or key is a `SecretBox` in the input header,
  like JWT's key.
- **Engine**: Web Crypto, **no dependency**.
    - Default: AES-256-GCM with the key from the password through PBKDF2-SHA256 at 600,000
      iterations, a random 16-byte salt and 12-byte IV. Output is one base64 string with a version
      byte, so the format can change later without breaking old text.
    - Advanced: a raw key (hex or base64) instead of a password; AES-CBC and AES-CTR.
    - "OpenSSL compatible": reads and writes `openssl enc -aes-256-cbc -pbkdf2` output, so the
      result can be decrypted on the command line (the guide shows the command).
- **Errors**: a wrong password gives "Wrong password or damaged text" (GCM can't tell which), never
  garbage.
- **Secrets**: the password and key are never saved, shared or emailed. Encrypt results (ciphertext)
  can be saved. `aes-decrypt` is `library: false`: saving the plaintext would undo the point.
- **API**: `encrypt`, `decrypt`. The guide says the password goes to the server when you use the
  API, and is not stored or logged.
- **Size**: M.

### 8. SSH keys (task `ssh-generate` in `rsa-key`)

- The tool is renamed in the catalogue to **"SSH & RSA keys"** (the id and addresses stay).
- **Task**: Ed25519 (default) or RSA 3072/4096, with a comment (`you@laptop`).
- **Engine**: Web Crypto Ed25519 (in current Chrome, Firefox and Safari; an older browser gets a
  clear "not supported here" state), Node's `crypto` for the API.
    - Writes the OpenSSH public key (`ssh-ed25519 AAAA… comment`) and the OpenSSH private key
      (`-----BEGIN OPENSSH PRIVATE KEY-----`) by hand (the format is short), plus PKCS#8 PEM.
    - Shows the `SHA256:` fingerprint, as `ssh-keygen -l` would.
    - Passphrase-protected private keys need `bcrypt_pbkdf`: see decision 3.
- **Secrets**: the private key is never saved or shared, as in the RSA task today.
- **API**: `ssh`.
- **Size**: M.

### 9. CSP builder and security headers (tasks in `http-headers`)

- **Tasks**:
    - `headers-security`: enter a URL; the server fetches its headers through `safe-fetch` and grades
      HSTS, CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`,
      COOP/COEP/CORP and framing, each with what it does and the line to add.
    - `csp-build`: build a Content-Security-Policy directive by directive (sources as chips), or paste
      one to check it. Flags `unsafe-inline`, `unsafe-eval`, `*`, `data:` in `script-src`, a
      missing `object-src` or `base-uri`.
- **Server**: the existing guards (`checkUrl`, blocked addresses, timeout, size cap, rate limit). Only
  headers are read.
- **API**: `security` (live, like SSL and WHOIS), `csp-check`, `csp-build`.
- **Size**: M–L.

### 10. Hash cost tester (task `password-cost` in `password`)

- **Task**: times bcrypt at cost 8–14, or Argon2id at a grid of memory and iterations, in a worker
  with the hashing code the Hash task already uses. Recommends the setting that takes 250 ms–1 s on
  this device, with a note that the server's speed is what counts.
- **Layout**: one card; a table of settings and times fills in row by row (`WorkSkeleton` while
  running), with a stop button.
- **API**: none for this task (timing the shared server says nothing about the user's server, and
  would be an easy way to load it). Written down in AGENTS.md next to the image exception.
- **Size**: S.

## Group C: images and QR (browser only, no upload)

### 3. QR code reader (task `qr-read` in `qr-code`)

- **Input**: drop, paste (a screenshot) or pick an image; optionally the camera (asks for permission
  only when the button is pressed).
- **Engine**: **`jsqr`**, lazy-loaded. The browser's `BarcodeDetector` is used first where it exists
  (Chrome), since it's faster.
- **Result**: the text, plus what it is: a link (shown, not opened), Wi-Fi (network, security; the
  password hidden behind the eye), contact card, `otpauth://` (opens in the TOTP tool, the secret
  hidden).
- **Secrets**: Wi-Fi passwords and `otpauth` secrets are never saved or shared.
- **API**: none: it reads local images (the image exception in AGENTS.md).
- **Size**: S–M.

### 6. EXIF viewer and stripper (task `image-exif` in `image`)

- **View**: camera, lens, date, exposure, GPS (coordinates, with an "Open in OpenStreetMap" link the
  user clicks; no map is loaded by the page), software, and every other tag in a table.
- **Strip**: removes metadata **without re-encoding** (no quality loss): drops the JPEG APP1/APP13
  segments, the PNG `eXIf`/`tEXt`/`iTXt` chunks and the WebP `EXIF`/`XMP` chunks, keeping the
  colour profile. Download the clean file, and show what was removed.
- **Engine**: reading uses **`exifr`** (lazy, the "lite" build). Writing the stripped file is our own
  byte-level code.
- **API** and **Library**: none, like the other image tasks.
- **Size**: M.

### 7. Image palette and data-URI snippets

- **`image-palette`** (task in `image`): the 5–10 main colours of a picture (median cut on a scaled
  down copy), as swatches with HEX/RGB/HSL. Copy as CSS variables, a Tailwind `colors` block or JSON;
  each swatch opens in the Color tool.
- **Data URI**: Base64 → From file already makes a data URI. Add ready-to-paste snippets there: CSS
  `background-image: url(…)`, `<img src>`, and a size warning above 10 KB.
- **API**: none for the palette (local images); the Base64 API is unchanged.
- **Size**: S.

## Group D: generators and dev utilities (utilities)

### 5. Date calculator (tasks in `timestamp`)

- **Tasks**:
    - `timestamp-diff`: between two dates: years, months, days, then totals (days, hours, weekdays).
    - `timestamp-add`: add or subtract a duration, with "skip weekends".
- **Business days**: weekends are skipped; holidays can be pasted as a list of dates (no built-in
  holiday calendars, they differ by country and change every year).
- **Engine**: plain `Date` arithmetic on calendar days in the chosen time zone (the zone list the
  Timestamp tool already has), so daylight-saving changes don't shift results by an hour.
- **API**: `diff`, `add`.
- **Size**: S–M.

### 11. .gitignore and license (`project-files`)

- **Tasks**: `gitignore-generate`, `license-generate`, `project-files-api`.
- **.gitignore**: pick stacks (Node, Python, Go, Rust, Java, …), operating systems and editors from a
  searchable list; the templates are merged with headings and duplicates removed. Templates are a
  curated copy of `github/gitignore` (CC0), about 40, bundled as JSON and lazy-loaded.
- **License**: MIT, Apache-2.0, GPL-3.0, AGPL-3.0, LGPL-3.0, MPL-2.0, BSD-2/3, ISC, Unlicense,
  with year and name filled in. A short "which one?" helper (permissive or copyleft, patents,
  network use) points at one. Texts come from SPDX.
- **API**: `gitignore` (list of templates), `license` (id, year, name).
- **Size**: M.

### 12. Docker run ↔ Compose (`docker`)

- **Tasks**: `docker-to-compose`, `compose-to-docker`, `docker-api`.
- **Engine**: a shell-words parser (quotes, `\` line breaks) for `docker run` with its common flags
  (`-p`, `-v`, `-e`, `--env-file`, `--name`, `--restart`, `--network`, `-w`, `-u`, `--entrypoint`,
  labels, healthcheck, caps, resource limits). Output YAML with the installed `yaml` package.
    - A flag it doesn't know is listed as a warning, never dropped silently.
    - Reverse: one `docker run` per service; Compose-only features (`depends_on`, `build`) are
      listed as not carried over.
- **API**: `to-compose`, `to-run`.
- **Size**: M.

### 13. Semver (`semver`)

- **Tasks**: `semver-check` (does a version satisfy a range, and the range written out as
  `>=1.3.0 <2.0.0`), `semver-sort` (sort a list, the highest that satisfies a range, bump
  major/minor/patch/prerelease), `semver-api`.
- **Engine**: the **`semver`** package (npm's own, no dependencies), so results match npm exactly.
- **API**: `check`, `sort`, `bump`.
- **Size**: S–M.

## Order (one PR each)

| PR  | Contents                                    | Size | New dependency  |
| --- | ------------------------------------------- | ---- | --------------- |
| 1   | Date calculator, Semver, hash cost tester   | S    | `semver`        |
| 2   | JSON → code types                           | M    | none            |
| 3   | JavaScript tool                             | M    | `terser` (lazy) |
| 4   | QR reader, image palette, data-URI snippets | S–M  | `jsqr` (lazy)   |
| 5   | EXIF viewer and stripper                    | M    | `exifr` (lazy)  |
| 6   | AES encrypt / decrypt                       | M    | none            |
| 7   | SSH keys                                    | M    | none            |
| 8   | CSP builder, security headers               | M–L  | none            |
| 9   | .gitignore and license, Docker ↔ Compose    | M    | none            |
| 10  | Excel → CSV / JSON                          | M    | decision 5      |
| 11  | MessagePack / CBOR / Protobuf               | M–L  | none            |

Quick, self-contained wins first. The security group follows because it needs the most care
(secrets, the server fetch). The two largest data tools come last.

## Decisions (made 2026-12-04)

All six recommendations accepted: (1) (b), TypeScript formatted with `js-beautify`, minify and
validate JavaScript only; (2) yes to `terser`, `jsqr`, `exifr`, `semver`; (3) (a), no passphrase
at first; (4) yes, no REST API for the QR reader, EXIF, palette and hash cost tester; (5) (a),
SheetJS 0.20.x from `cdn.sheetjs.com`; (6) schemaless Protobuf first.

1. **TypeScript in the JavaScript tool.** (a) JavaScript only; (b) also format TypeScript with
   `js-beautify` (minify and validate stay JavaScript only); (c) use Prettier in the browser for
   formatting both properly (lazy, about 1 MB). Recommendation: (b), and revisit if it misformats.
2. **New packages**: `terser`, `jsqr`, `exifr` (all lazy, only on their pages) and `semver`. Everything
   else is written in-house or already installed. OK?
3. **SSH private-key passphrase.** It needs `bcrypt_pbkdf`, which isn't in `hash-wasm`. (a) no
   passphrase in the first version (the guide shows `ssh-keygen -p -f key` to add one); (b) write
   `bcrypt_pbkdf` (Blowfish-based, about 250 lines plus test vectors). Recommendation: (a) first.
4. **API exceptions.** QR reader, EXIF, palette (local files) and the hash cost tester get no REST
   API, written down in AGENTS.md. OK?
5. **Excel library.** The installed `xlsx` 0.18.5 (used today by JSON's Download → Excel) is the last version on npm and has known security
   bugs (prototype pollution, CVE-2023-30533, and a ReDoS, CVE-2024-22363); SheetJS only publishes
   fixed versions on its own CDN. Options: (a) install SheetJS 0.20.x from `cdn.sheetjs.com`
   (reads `.xlsx`, `.xls`, `.ods`); (b) write an `.xlsx`-only reader with the browser's
   `DecompressionStream` and the existing XML parser (no dependency, no `.xls`); (c) `exceljs`
   (`.xlsx` only, heavier). Recommendation: (a), lazy-loaded. **Either way, replace 0.18.5 now**: the
   Excel download already uses it.
6. **Protobuf with a `.proto` schema.** Schemaless decoding needs nothing. Decoding with a schema
   needs `protobufjs` (lazy, about 200 KB). Recommendation: schemaless first, schema later if asked.

## Risks

- **Secrets**: AES passwords and keys, SSH private keys, Wi-Fi passwords and `otpauth` secrets from
  QR codes. Each PR states what is kept out of save, share, email and the API tab's saved call.
- **The security-headers fetch** reaches addresses users type: the same SSRF guard, timeouts and
  rate limit as SSL and WHOIS, and a private-address refusal case in `check-api.mjs`.
- **Ed25519 in Web Crypto** is recent; the page needs a clear state for browsers without it.
- **Bundle size**: `terser`, `jsqr`, `exifr` and SheetJS must stay lazy so other pages don't grow.
  Check the build output in each PR.
- **The hash cost tester** runs heavy hashing in the browser: in a worker, one setting at a time,
  stoppable, and capped (bcrypt cost ≤ 14, Argon2 memory ≤ 256 MB).
