# Redesign implementation plan

Build the approved design spec ("Tool workspaces design spec", artifact `TsS47bz7fJscLnCWGVxfGW`,
version `1797026296-423d`, copied to `design/spec/`) so the app looks the same as the spec at its
frame sizes (1440 × 900, 820 × 1060, 390 × 844), in
light and dark. Nothing here is built yet.

## 1. Decisions (settled)

| Topic                       | Decision                                                                                                                                                                                                                                                                                                 |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The spec                    | Approved, including its 12 "Decisions to confirm" with their proposed answers (Settings in 9 categories, new Home, one-press sharing, Needed and Optional fields, one Images editor, chat on the left at 360 px, workspace widths 600/1000, sidebar not auto-collapsed, API tab unchanged, build order). |
| JWT tokens                  | Kept in Save and Share. AGENTS.md §6 gets an exception: a decoded or signed JWT is the tool's subject, not a secret of the user's. Signing keys and secrets stay out.                                                                                                                                    |
| Main buttons                | 40 px is allowed for a page's one main call to action (hero, game start screen, pause menu). Everything else stays 32 px. AGENTS.md §2 is updated.                                                                                                                                                       |
| Game level, progress, pause | Removed. The spec is updated first (see Phase 0).                                                                                                                                                                                                                                                        |
| Play counts                 | New feature: sessions, time played and last played, kept on this device. Continue playing uses them.                                                                                                                                                                                                     |
| Model stats                 | Already on main (`features/settings/model-stats-page.tsx`, `features/ai/model-stats`). Restyle to the spec; no new data.                                                                                                                                                                                 |
| How it decided              | New feature, designed in §6 below.                                                                                                                                                                                                                                                                       |
| MCP                         | Build Test the connection and the tools.json download.                                                                                                                                                                                                                                                   |
| Settings marked New         | Build them.                                                                                                                                                                                                                                                                                              |
| Guides                      | Rewritten with each page, as AGENTS.md §7 already requires; AGENTS.md gets a line that layout changes count as label changes.                                                                                                                                                                            |
| Live content                | Checked against fixed sample data (§8).                                                                                                                                                                                                                                                                  |
| Antialiasing                | The recommended tolerance (§8).                                                                                                                                                                                                                                                                          |
| Shortcuts                   | Option A: single keys when not typing, each also a ⌘K command (§7).                                                                                                                                                                                                                                      |
| Delivery                    | **To confirm:** one branch and one pull request per phase, from `main` (§4).                                                                                                                                                                                                                             |

## 2. Packages

Keep everything; the redesign reuses what is installed:

- **UI**: `radix-ui` (dialog, dropdown, popover, tooltip, context menu, tabs, scroll area),
  `class-variance-authority` + `tailwind-merge` + `clsx` (component variants), `cmdk` (⌘K),
  `sonner` (toasts), `@hugeicons/react` + `core-free-icons` (the spec's icons), `tw-animate-css` (motion),
  `@tanstack/react-virtual` (long lists: 434 MCP tools, Library), `zustand` (settings, play counts,
  sidebar state), `zod` (settings and saved data).
- **Fonts**: Inter and JetBrains Mono, as the spec.

Add, dev only:

- `@playwright/test`: the side-by-side check against the spec (§8). The Chromium builds are already in
  the machine's Playwright cache.

Remove: none needed. `uuid` could go later (`crypto.randomUUID()`), but it isn't part of this work.

## 3. How the code is shaped

Every piece of UI is a component; every piece of logic is a function. Nothing is drawn twice.

**Tokens** (`src/styles/app.css`, `@theme`): the spec's colours, radii, shadows, spacing and sizes
become the app's tokens. Components use tokens, never raw values.

**Primitives** (`src/components/ui`, extend the existing files, one variant system via `cva`):

| Component                                      | From the spec     | Variants                                                           |
| ---------------------------------------------- | ----------------- | ------------------------------------------------------------------ |
| `Button` (exists)                              | `mb`              | primary, outline, ghost, glass · 24/32/40 · icon-only              |
| `Segmented` (exists)                           | `seg`             | 32 px, full width                                                  |
| `Toggle`                                       | `tog`             |                                                                    |
| `Field`                                        | `inp`, `fl`, `f2` | text, number, select, color, range · Needed/Optional · unit · help |
| `SecretField` (exists as SecretBox)            | `in sec`          |                                                                    |
| `Kbd`                                          | `kb`              |                                                                    |
| `Badge`, `Pill`                                | `badge`, `pill`   |                                                                    |
| `Skeleton`                                     | `sk`              |                                                                    |
| `EmptyState`, `NoMatches`, `ToolError` (exist) | `ph`              |                                                                    |
| `Panel` + `PanelHeader` (44 px)                | `ptop`            |                                                                    |
| `Bar` (exists)                                 | settings bars     |                                                                    |
| `Sheet`                                        | phone sheets      | bottom, side                                                       |
| `ContextMenu`                                  | `cmenu`           | with submenus and key hints                                        |
| `CodeBlock`                                    | `code`            | numbered lines, copy                                               |
| `StatTile`, `Sparkline`, `Donut`, `HeatMap`    | Model stats       |                                                                    |

**Layout** (`src/components/layout`):

- `AppShell`, `Sidebar` (option C, stepping into a group), `TaskBar` (Save · Share · Download · Guide · API),
  `MobileHeader`.
- `SavePanel`, `SharePanel`, `DownloadMenu`, `GuidePanel`, `TourCard`, `ApiView`: once each, used by every tool.

**Workspaces**: the spec's 29 modes are built from about 10 regions (`Canvas`, `Inspector`,
`Filmstrip`, `Timeline`, `EditorPane`, `ResultPane`, `TablePane`, `PreviewPane`, `FileList`, `Chat`).
Each mode is one small component that arranges regions. A tool page is a mode plus its data from the
registry. No tool gets its own layout code.

**Settings forms**: one `SettingsForm` renders any tool's fields by kind, from the field definitions
`tool-ui-manifest.json` was read from. Each field kind is drawn once.

**Functions** (`src/lib`, `src/features/*/…`): formatting, scoring, storage and shortcut handling
live in plain functions with no UI, so the REST API, MCP and pages share them (AGENTS.md §8 already
requires one engine).

## 4. Phases

Each phase ends with AGENTS.md's Definition of done and the spec check (§8) passing. One branch per
phase from `main`. The current branch (`codex/upscale-any-size`) has unrelated uncommitted work and
is left as it is.

**Phase 0: preparation (no app changes)**

1. Update the spec: remove game level, progress and pause; Continue playing shows sessions, time and
   last played. Apply the shortcut decision (§7).
2. Update AGENTS.md: 40 px main buttons, JWT exception, guides follow layout changes, the spec check
   in Definition of done.
3. Check the data issues the readiness report found. Done: the catalogue (105 tools) and the
   registry (746 tasks) have no tool under two names; the repeats are task tabs inside different
   tools ("Format" in JSON and in XML), which is intended. The unconfirmed labels and missing
   "when" conditions were gaps in how the spec's manifest was read, not in the app: each mode's
   phase reads its pages' own code for them.
4. Copy the spec into the repo (`design/spec/`), add `@playwright/test` and the spec check (§8).

**Phase 1: tokens and primitives.** Tokens, every primitive in §3, a hidden `/dev/components`
page that shows each one in every variant next to the spec's.

**Phase 2: shell.** AppShell, Sidebar (option C), TaskBar, phone header, ⌘K, shortcuts, toasts,
Save/Share/Download/Guide/Tour/API panels, right-click menus, Not found and crash pages, skeletons.

**Phase 3: Images, PDF and Media** (spec's build order: most complaints). Modes img-edit,
img-batch, pdf-read, pdf-org, media-video, media-audio, media-rec. Single-image tasks merge into the
Images editor, their addresses kept.

**Phase 4: Developer, Data and Text.** dev-xform, dev-play, dev-ref, dev-net, dev-build, dev-code,
data-table, data-json, text-xform, text-doc, text-diff.

**Phase 5: the rest of the tools.** design-gen, design-check, design-diagram, social-design,
social-post, util-calc, util-timer, files-browse, files-hex, sec-gen, biz-doc (with Needed and
Optional, starting with the 31 business tools).

**Phase 6: pages.** Home, group pages, Library, Share text, URL shortener, opened share link,
Settings (9 categories + New settings), AI models, Model stats (restyle), API keys, MCP (tool list,
Test the connection, tools.json), Games and Playing a game (+ play counts), Privacy and terms.

**Phase 7: AI workspace.** Chat on the left, then How it decided (§6).

## 5. New features

- **Play counts**: `useGameStats` (zustand, persisted): per game, sessions, total time, last played.
  A session starts when the frame loads and ends on leaving or after 5 minutes hidden. Shown on the
  cards, Continue playing and the side panel. Never sent anywhere.
- **MCP Test the connection**: calls the MCP endpoint's `tools/list` with the typed key and reports
  success, a wrong key, or no connection. The key is not saved. **tools.json**: the same list the page
  shows, from `API_ENDPOINTS`, downloaded as a file.
- **Settings marked New**: each is one entry in a settings schema (zod) with its default; the store
  reads them, `SettingsForm` draws them.

## 6. How it decided (to design in Phase 7)

1. `plan.ts` already computes every number the panel shows. Add a `trace` to its result: an array of
   stages (`read`, `filter`, `rank`, `learnt`, `decide`, `settings`), each with its numbers. One
   function per stage builds its record; no change to how the answer is chosen.
2. Passwords are never in the trace; it says "removed 1 password", not the value.
3. One `DecisionTrace` component draws any trace: folded line, opened steps, the live state while
   it runs (stages arrive as they finish).
4. Setting "Show how it decided": Folded (default), Opened, Hidden.
5. Thumbs down, or picking another tool, feeds the learnt picks that exist today.
6. Check: for the bench requests (`check:actions`), the trace's decision equals the answer.

## 7. Shortcuts (decided: option A)

Today's 6 stay as they are: ⌘K, ⌘⇧C, ⌘S, ⌘O, Alt ↓/↑, ?. The spec's ⌘D, F1, ⌘B and ⌘⇧S are
replaced, because each clashes with a browser (⌘D bookmarks, F1 browser help, ⌘B Firefox bookmarks,
⌘⇧S Firefox screenshot). ⌘⇧L (switch theme) stays.

| Action                   | Key |
| ------------------------ | --- |
| Download                 | `D` |
| Copy a share link        | `L` |
| Open the guide           | `H` |
| Show or hide the sidebar | `[` |

- Single keys only work when focus isn't in an input, textarea, contenteditable or code editor.
- Settings → Keyboard shortcuts has a switch "Single-key shortcuts" (on by default) and lets each key
  be changed; this is what WCAG 2.1.4 requires for single-key shortcuts.
- Every action is also a ⌘K command showing its key.
- One function, `useShortcut(binding, action)`, handles every shortcut. The shortcuts dialog,
  Settings and ⌘K all read the one `SHORTCUTS` list (`src/components/layout/shortcuts.ts`).
- Phase 0 updates the spec's Settings and shortcuts dialog to these keys.

## 8. Proving it looks the same

`pnpm check:spec` (Playwright, `design/spec/`):

1. `design/spec/index.html?shot=<page>,<d|t|p>,<state>,<light|dark>` draws one spec frame alone at
   its real size. `pnpm check:spec --project self` opens every frame (all pages, states, sizes and
   themes) and fails on any error or a frame of the wrong size.
2. For each page in `design/spec/routes.json` (added as its phase rebuilds it), each state, size and
   theme: screenshot the spec frame, then the app page at the same viewport and theme, and compare
   with Playwright's comparator: antialiasing ignored, 0.1 colour threshold, at most 0.5% of pixels
   different, animations and the caret off, fonts loaded first.
3. Live content (results, charts, game frames) uses the spec's own examples (orders.json,
   INV-0042 · Acme Ltd, IMG_0160.png, the 4 games…), loaded by a `?sample=` query that only exists in
   development. Each state's query is in `routes.json`.
4. Failures are in the HTML report (`test-results/spec-report`) with the spec frame, the app page
   and the difference.

## 9. Risks

- Size: 574 tools and 23 pages. The phases keep each change reviewable; the merged Images editor is
  the largest piece.
- The spec draws one representative tool per mode; tools with odd settings are found by the data
  fixes in Phase 0 and the settings forms, not by eye.
- Firefox and Safari: the spec check runs in Chromium; a short pass in the other two ends each phase
  (Safari's `canvas.filter` is already known not to work).
