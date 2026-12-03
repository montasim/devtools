# Plan: 13 new tools

Written 2026-12-03. Each tool must pass the **Definition of done** in [AGENTS.md](../../AGENTS.md).
This plan only says what is specific to each tool. Everything below is checked against the code as
it is today (55 tools, registry in `src/features/json/tasks/registry.ts`).

## Status: built (2026-12-03)

All 13 shipped together on `feat/thirteen-tools`, in one PR rather than the nine below. Where the
build differs from the plan:

- **jq** was wanted, so it is its own tool (`jq`, `jq-run`): a WebAssembly build that runs in a
  worker in the browser and in a `vm` with a time limit on the server (an endless filter is stopped).
  JSONPath stays a task of the JSON tool (`json-query`).
- **Slugify** is the `url-slug` case of Text → Change case (not a task of its own). ⌘K finds it
  through the task's description ("slug", "slugify").
- **`.env`** values are masked by default in Save, Share and Email.
- **Link preview** has the tool id `og` (tasks `og-preview`, `og-api`).
- **robots.txt** has three endpoints: `check` (pure, runs on the text sent), `fetch` and `sitemap`.
- **Network endpoints** (SSL, WHOIS, link preview, robots fetch, sitemap, GraphQL request and
  introspect) are marked `live`: `check-api.mjs` checks their shape and their refusals of private
  addresses directly against `lookups.server.ts`, and they are tried by hand against public hosts.
- **GraphQL**: Introspect loads the schema; the query is then checked against it as you type and the
  types can be browsed with a filter. There is no autocomplete. Header values are kept for the visit
  only and never saved, shared or published. The REST API takes no headers for the same reason, and
  adds an `introspect` endpoint.
- **Image tools** have no REST API (decision 1 (b), written down in AGENTS.md) and `library: false`.
  The picture stays in memory while you switch between the four tasks.

## What every tool needs (the same 9 steps)

1. **Registry**: `TOOL_IDS` + `TOOLS`, `TASK_IDS` + `TASKS`, a `<tool>-api` task in a "Use from code" group.
2. **Catalogue card** in `src/features/catalog/tools.ts`, so Home, All tools and ⌘K find it.
3. **Page component**, lazy-loaded from the matching content switch:
    - security tools: `security-workspace.tsx`;
    - generators and lookups: `utility-content.tsx`;
    - data formats: the JSON `Workspace`.
4. **Skeleton** case in `PageSkeleton` (`skeletons.tsx`), measured against the page at 1440 and 375px.
5. **States**: empty ("will appear here"), error (`ToolError` / `FieldError`), no matches. No sample buttons.
6. **Save · Share · Library** through `operation.run` / `operation.publish`. Secrets never go into a save, share or email.
7. **Guide** entry in `src/features/guide/content/<area>.ts`, and `apiGuide` for the API tab. Pages with real setup also get a tour.
8. **REST API**: `src/features/api/<tool>-endpoints.ts`, added to `API_ENDPOINTS`. It runs the page's own engine.
9. **`scripts/check-api.mjs`**: every documented example gives its documented result, plus the error cases.

Input checks use `src/lib/validate.ts` (add new checks there), and errors show under the field.

## The 13 tools

### Group A: small, browser-only

#### 1. JWT decoder & signer (`jwt`, security workspace)

- **Tasks**:
    - `jwt-decode` (decode + verify);
    - `jwt-sign`;
    - `jwt-api`.
- **Layout**: input | result (`SPLIT`).
    - Token on the left. The right side shows the header, the payload, and the time claims (`exp`, `nbf`, `iat`) as dates with "expires in 3 h" or "expired 2 days ago".
    - It also shows the signature status.
- **Verify**:
    - HS256/384/512 with a secret, RS*/PS*/ES* with a PEM public key or a JWKS.
    - Uses Web Crypto, so **no new dependency**.
    - Secret and key fields are `SecretBox`.
- **Sign**:
    - Enter a header and payload as JSON (with the JSON editor's validation), pick the algorithm, and give a secret or PEM private key.
    - A button adds `iat`/`exp` (+1 h, +1 day).
- **Never saved or shared**: the secret or key. The token itself can be shared, with a warning that anyone can read a JWT's payload.
- **Validation**:
    - three base64url parts;
    - header and payload are JSON;
    - `alg: none` is flagged as unsafe.
- **API**: `decode`, `verify`, `sign`.
- **Size**: M.

#### 2. TOTP / 2FA codes (`totp`, utilities)

- **Tasks**:
    - `totp-code` (live code);
    - `totp-setup` (make a secret plus a QR code);
    - `totp-api`.
- **Layout**: one card with a settings bar.
    - The bar holds the secret (`SecretBox`, base32), digits (6/8), period (30/60 s) and the algorithm (SHA-1/256/512).
    - The card shows the big code, a countdown ring, and the previous and next codes.
- **Setup**: generate a random base32 secret and an `otpauth://` URI, and show the QR code with the existing `qrcode` package.
- **Engine**: RFC 6238 with Web Crypto HMAC. **No new dependency.**
- **Secrets**:
    - `library: false` for `totp-code`, because a saved TOTP secret is a live 2FA key.
    - Setup may save the issuer and label, never the secret.
- **API**: `code` (secret, time?, digits, period, algorithm) and `setup`.
- **Self-check**: the RFC 6238 test vectors go into `check-api.mjs`.
- **Size**: S–M.

#### 3. chmod calculator (`chmod`, utilities)

- **Tasks**: `chmod-calc`, `chmod-api`.
- **Layout**: one card.
    - The bar holds the octal input (`755`) and the symbolic input (`rwxr-xr-x`). They stay in sync both ways.
    - The card shows a 3×3 grid of checkboxes (owner/group/others × read/write/execute).
    - It also has the special bits (setuid, setgid, sticky → 4 digits) and the matching `chmod` command.
    - Common presets (644, 755, 600, 700, 777 with a warning) are chips, not sample buttons.
- **Validation**: octal must be 3–4 digits from 0–7; symbolic must be 9 or 10 characters of `rwx-sStT`.
- **API**: `convert` (from octal or symbolic → both plus an explanation).
- **Size**: S.

#### 4. Lorem ipsum & placeholder text (`lorem`, utilities)

- **Tasks**: `lorem-generate`, `lorem-api`.
- **Layout**: one card.
    - The bar holds the unit (paragraphs, sentences, words, list items), the count, "start with Lorem ipsum…", and the output format (plain, HTML `<p>`, Markdown).
    - The result has Copy and Download.
- **Engine**: a built-in word list with a seeded random generator. With a seed the output repeats exactly, which the API check needs. **No dependency.**
- `library: false`, like the other generators.
- **API**: `generate` (unit, count, format, seed?).
- **Size**: S.

#### 5. Slugify (task in the existing Text tool)

- `text-case` already has kebab case. Add a **`slug`** case to `TEXT_CASES` in `engine/text.ts`:
    - strip accents (`normalize('NFKD')`) and map ß→ss, æ→ae;
    - drop symbols and collapse dashes;
    - optional max length and separator (`-` or `_`).
- **Registry**: no new tool. The case list, the Text guide entry and `text-endpoints` get the new value.
- **Size**: S. Ships together with #3 and #4.

### Group B: data formats (JSON workspace)

#### 6. TOML and .env (`toml`, `env`, data-format tools)

- **Tasks**, the same set XML and YAML have:
    - format;
    - validate;
    - convert to JSON and from JSON;
    - compare;
    - API.
    - For `.env` also: "find duplicates and empty values".
- **Engine**: `engine/toml.ts` and `engine/env.ts`, plugged into `parse.ts`, `format.ts`, `convert.ts` and `highlight.ts`, plus new `InputKind`s `'toml'` and `'env'`.
- **Dependency**: **`smol-toml`**, which is small and follows the TOML 1.0 spec. Writing our own TOML parser isn't worth it. `.env` needs no dependency (quotes, `export `, `#` comments, multi-line values, `${VAR}` shown but not expanded).
- **Secrets**: `.env` files usually hold secrets.
    - Save, Share and Email show a confirm first ("this looks like it holds secrets").
    - Share masks the values: keep the keys, replace the values with `••••`, with a "share with values" option the user must tick.
- **API**: the same shape as `yaml-endpoints`.
- **Size**: L, the biggest of the format work.

#### 7. JSONPath query (task in the existing JSON tool)

- **Task**: `json-query`. Input JSON on the left, a query bar above the result, the matches on the right with their paths and a count. `NoMatches` when nothing matches.
- **Engine**: write our own **JSONPath subset**:
    - `$`, `.key`, `['key']`, `[n]`, `[*]`, `..`, `[start:end]`, `[?(@.k == v)]` with `== != < <= > >=`, `&&`, `||`.
    - No `eval`.
    - About 250 lines plus tests.
    - The known library (`jsonpath-plus`) had a remote-code-execution bug through filter `eval` (CVE-2024-21534), so we avoid it.
- **jq** is left out: a WebAssembly build adds about 1 MB. It could come later as its own tool.
- **API**: `query`.
- **Size**: M.

### Group C: network lookups (server side, like DNS and CORS)

All four use the existing guards:

- every request goes through `safe-fetch.server.ts` (`checkUrl`, `isBlockedAddress`), so nothing can reach private networks;
- a timeout and a response size cap;
- the existing rate limiter.

They are server functions in `network.functions.ts`, and the REST API calls the same functions.

#### 8. SSL/TLS checker (`ssl`)

- **Tasks**: `ssl-check`, `ssl-api`.
- **Input**: domain + port (default 443), checked with `hostError`.
- **Server**: Node `tls.connect` with `servername` (SNI). Resolve the host first and refuse blocked addresses before connecting.
- **Shows**:
    - the certificate chain (reusing the certificate decoder's views);
    - days to expiry (green / amber under 30 days / red when expired);
    - hostname match;
    - protocol and cipher.
    - Supported TLS versions come from trying 1.0–1.3 one by one, in parallel with a short timeout.
- **Size**: M.

#### 9. WHOIS / domain lookup (`whois`)

- **Tasks**: `whois-lookup`, `whois-api`.
- **Source**: **RDAP** over HTTPS:
    - find the right registry in the IANA bootstrap file (cached), then fetch the domain.
    - Old port-43 WHOIS is not used, because many hosts block raw TCP and the text format differs per registry.
- **Shows**:
    - registrar, created, updated and expiry dates ("expires in 140 days");
    - status codes explained in words;
    - name servers (linking to the DNS tool) and DNSSEC.
- Domains without RDAP (some country domains) show a clear "this registry has no RDAP" state.
- **Size**: M.

#### 10. Open Graph / link preview (`og-preview`)

- **Tasks**: `og-preview`, `og-api`.
- **Server**: fetch the page through `safe-fetch` (HTML only, first 512 KB) and read the `<meta>` tags: og:_, twitter:_, the title, the description, the canonical link and the icons.
- **Shows**:
    - mock cards for X, LinkedIn, Slack, Facebook and WhatsApp, using our own neutral styling, not copies of their designs;
    - the image size (checked with a request for the image itself);
    - a checklist of missing or too-long tags, and the raw tags table.
- **Size**: M.

#### 11. robots.txt & sitemap checker (`robots`)

- **Tasks**:
    - `robots-check` (fetch or paste robots.txt, test a URL against a user agent);
    - `sitemap-check`;
    - `robots-api`.
- **Robots engine**: follows Google's rules (RFC 9309):
    - groups by user agent;
    - `*` and `$` wildcards;
    - the longest match wins, and `Allow` wins ties.
    - Pure code, with tests.
- **Sitemap**:
    - fetch it, parse with the existing XML engine, follow sitemap indexes (with a depth and count cap);
    - list the URLs with `lastmod`;
    - flag duplicates, non-absolute URLs and anything over 50,000 URLs or 50 MB.
- **Size**: M.

### Group D: bigger developer tools

#### 12. GraphQL (`graphql`)

- **Tasks**:
    - `graphql-format`, `graphql-minify`, `graphql-validate` (against a schema when one is given);
    - `graphql-request`;
    - `graphql-api`.
- **Dependency**: the **`graphql`** package (parse/print/validate), lazy-loaded so it only downloads on this page.
- **Request**: reuses the API builder's server sending:
    - query + variables (JSON editor) + headers;
    - an "Introspect" button that loads the schema, so the field list can autocomplete.
    - Header values such as `Authorization` are secrets: never saved or shared.
- **Size**: L.

#### 13. Image tools (`image`)

- Base64 for images already exists, so this tool covers what's missing:
    - `image-resize` (width/height, keep ratio);
    - `image-compress` (JPEG/WebP/PNG, quality slider, before/after size);
    - `image-convert`;
    - `favicon` (one image → 16/32/48/180/192/512 PNGs, a multi-size `.ico` and the HTML + `manifest.json` snippet, as a ZIP);
    - `image-api`.
- **Engine**: browser canvas (`createImageBitmap` + `OffscreenCanvas.convertToBlob`), so images never leave the browser.
    - The `.ico` file is written by hand (it's a simple container).
    - The ZIP is made with the compression built into browsers (`CompressionStream`) plus a small hand-written ZIP writer, so **no dependency**.
- **Library**: `library: false` for the image tasks. Images are too big to store, the same as big files today.
- **REST API**: canvas doesn't exist on the server, so this is a decision (see below).
- **Size**: L.

## Order (one PR each)

| PR  | Contents                             | Size | New dependency                |
| --- | ------------------------------------ | ---- | ----------------------------- |
| 1   | chmod, Lorem ipsum, Slugify          | S    | none                          |
| 2   | JWT                                  | M    | none                          |
| 3   | TOTP                                 | S–M  | none                          |
| 4   | JSONPath query                       | M    | none                          |
| 5   | TOML and .env                        | L    | `smol-toml`                   |
| 6   | SSL/TLS checker, WHOIS (RDAP)        | M    | none                          |
| 7   | Open Graph preview, robots & sitemap | M    | none                          |
| 8   | GraphQL                              | L    | `graphql` (lazy)              |
| 9   | Image tools                          | L    | none (or `sharp` for the API) |

Quick wins come first. PRs 1–4 need no server work and no new packages. The server lookups come in
pairs because they share their guards. The two large ones come last.

## Decisions (made 2026-12-03)

Answers: (1) (b), no API for image tools; (2) yes to both; (3) yes, jq as a WebAssembly build;
(4) yes, masked by default.

1. **Image tools REST API.** AGENTS.md says every tool gets an API that does everything the page does. The options:
    - (a) add `sharp` on the server: it works on Vercel, adds about 30 MB to the function, and makes the server process images;
    - (b) leave image tools without an API and write down why in AGENTS.md.
    - Recommendation: (b), since "your images never leave your browser" is part of the point.
2. **New dependencies.** Is `smol-toml` and `graphql` (lazy) OK? Everything else is written in-house.
3. **jq.** Should JSONPath be enough, or is jq (a WebAssembly build of about 1 MB) wanted later?
4. **`.env` sharing.** Should values be masked by default when sharing, as proposed above?

## Risks

- **Server lookups (8–11) fetch addresses that users type.** The SSRF guard, timeouts, size caps and rate limits are required, not optional. Each PR's `check-api.mjs` cases must include a private-address refusal (`127.0.0.1`, `169.254.169.254`, `10.x`).
- **TLS version probing** opens up to 4 connections per check. It runs under the rate limit and stops on the first failure.
- **Secrets**: JWT keys, TOTP secrets, `.env` values and GraphQL auth headers. Each PR states what is kept out of save, share, email and the API tab's saved call.
