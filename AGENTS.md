# DevTools: rules for every change

This project rebuilds the DevTools interface from scratch. `pnpm check` must pass before anything is done.
Lint and `scripts/check-rules.mjs` enforce most rules below; the rest are checked in review.

## Source of truth

- The look is `reference/design-spec.html`. Clone its measurements, colours, type and spacing into the
  Tailwind theme in `src/styles/app.css`. Never guess a value the mockup shows.
- The tools are `reference/tool-ui-manifest.json`: 574 tasks in 13 groups, with their settings, inputs,
  outputs and buttons.
- Nothing comes from the old app. No copied code, no imports.
- The app and the spec are always in sync. A change to the app's design updates
  `reference/design-spec.html` in the same change, and a change to the spec updates the app in the same
  change. Neither is done until the other matches it.

## Code

- No comments of any kind, in TypeScript, JavaScript or CSS. Names and structure carry the meaning.
- No `eslint-disable` or other inline lint config.
- Tailwind, shadcn/ui, TypeScript and Hugeicons only. Icons come from `@hugeicons/core-free-icons`.
- After `shadcn add`, replace `from "cn"` with `from "@/lib/utils"` and run `pnpm remove cn`.
- New text sizes or radii in the theme are also added to `src/lib/utils.ts`, or `cn` drops colours.

## Components

- Everything visible is a component: headings, text, buttons, fields, panels and dialogs.
- Raw HTML tags appear only in `src/components/ui`. When shadcn has a component for a purpose, use it.
  If shadcn has none, build the primitive in `src/components/ui`.
- Outside `src/components/ui`, components take no `className` or `style`. A new look is a variant
  (`cva`) of the existing component.
- One component for one purpose. A new behaviour on an existing purpose is a variant or a component
  factory, never a second component. Two components with the same name fail the check.
- One component per file outside `src/components/ui`. Components live only in `src/components`;
  routes compose them.

## Shell

- Save, Share and the main action (Download, Export, Merge…) live in the task bar, as in the
  mockup. Copy stays in result headers.
- Task bar order: the tool name (with its task switcher), the Favourite star right beside it, then
  the file chip; on the right Undo, Redo, History, API, a divider, Save, Share and the main action.
  There is no Guide button on any page, menu, tour or error state: H and ⌘K open a tool's guide.
  On tablets only API drops its label; Save, Share and the main action keep theirs, above the panel.
- On tools that work on the user's files, Save and Share keep only the settings, never the file.
- No tool has a settings panel on the left. Fields, file lists and settings sit in the collapsible side
  panel on the right. A page that has that panel has no toolbar: `ToolWorkspace` starts the panel with
  what the toolbar held as soon as the page names a panel (`inspectorLabel`) or its settings don't fit in
  the toolbar. A page with only a toolbar keeps it. On tablets the panel is docked as on desktop (348px, 40px when
  hidden) and never covers the work; two panes side by side stack when the work area is under 600px. Phones, and any
  workspace under 740px, keep the settings sheet.
- **Changes are always red and green**: anything that shows a comparison (a tool, the AI workspace, a shared
  page, a Home card, a report) draws it with `DiffLines`: removed red, added green, and a changed value with the
  old one red and the new one green. A new compare tool goes in `DIFF_TOOLS` (`src/lib/diff-look.ts`).
- **A loading tool takes no clicks**: text typed before the page is ready would be lost.
- **On a phone** (under 640px, or a touch screen under 500px tall; the `phone:` variant and `usePhone`):
  controls are 36px, menu rows 40px, and field text is 16px so the browser doesn't zoom in on tap. No key
  hints, no hover labels, and no "Drop" or "Ctrl+V" wording: `touchText` turns it into "Choose" and "open".
  The status bar wraps, a long tool name takes two lines, and the sheet is called "Settings" or "Details" with
  no fade. Picking a reference entry opens the sheet (`opened`). Side-by-side layout switches go in `WideOnly`.
- The side panel is 348px wide on every tool, so its left edge continues the task bar's divider (the
  line left of Save). `BarActions` keeps Save, Share and the main action at the matching width: change
  both together. The task bar sits inside the scrolling page (sticky), so the page scrollbar narrows both alike; the
  panel's own scrollbar lies in its 20px right gutter. Both scrollbars stay visible, and the panel has no fade at the bottom. Tests must launch the
  browser with real scrollbars to see any of this.
- Every empty input shows a placeholder: a short real example (INV-001, 25.00) or what to type, never “Type here”, “…” or
  “0”. `ValidInput` finds it by format or label in `src/data/placeholders.json`; a tool whose label means something else
  sets `ph` on the field. Date pickers show the browser’s own format.
- Every settings panel says what it needs: `SettingFields` (`src/components/ui/tool-settings.tsx`) draws
  "Needed · N of M done" with progress, then "Optional". Mark a field the tool can't work without with
  `req` in `src/data/tool-settings.json` (`1`, or a condition such as `"Security is not None"`). A
  hand-made panel uses the same `FormHeading` pair.
- Every input is validated with zod. Name the kind of value with `fmt` in `tool-settings.json`; the rules
  live once in `src/lib/field-rules.ts`. Use `ValidInput` for fields and `formatProblem` in dialogs and
  account pages; never write another email, address or date check in a component. An empty field is
  "needed", not an error.
- A tool page may have a section below the tool (how to, questions, related and popular tools), only
  when `src/data/tool-about.json` has an entry for it. The tool keeps the full screen height above it;
  every answer there is checked against the tool's code, like the guide. Build it from the
  existing parts (`src/components/ui/about-section.tsx`, `ToolAbout`), not a new layout:
    - section titles are `HomeSectionTitle size="large"` (22px);
    - steps and questions are illustrated cards (`AboutCards` / `AboutCard`), each with its own
      tool-art scene: everything readable at once, nothing hidden behind tabs, accordions or a
      click (the user rejected both);
    - motion never needs hover: step cards play one after another while on screen
      (`useInView`, 4 s each, a progress line), and reduced Motion shows them still;
    - grids have no holes: a wide first card and a last card that fills the row when needed;
    - every step and question names its scene in `tool-about.json` (step scenes in
      `art-post-steps.tsx`, question scenes in `art-faq.tsx` / `art-faq-more.tsx`); a tool never shows
      the same scene twice, so add a scene rather than repeat one. The size scene draws the tool's
      own pixel size;
    - reference detail comes from data, not long sentences in uneven columns: "Every setting" is
      read from `tool-settings.json`, grouped, with choices as chips, the starting one highlighted;
    - art scenes get a fixed height (`h-[144px] w-auto max-w-full`) and a viewBox with a margin,
      so labels at the edge never clip; look at every scene at 375, 1200 and 1440px.
- **Only Home has a footer** (`home-footer-section.tsx`). Every other page is a workspace and ends with its
  content; do not add a footer there.

## Skeletons

A tool's skeleton is its own page drawn as shapes, so all tools have a different one. Never draw a
generic one, and never show the readable page as the skeleton: it looks like a disabled page.

- The server sends the real page. Until the app starts, `[data-restoring]` in `app.css` draws
  every word as a bar of its own width, every icon and picture as a block, and keeps the outlines of
  buttons, fields and cards. Nothing is redrawn by hand, and nothing moves when the page is ready.
- What a page renders before `useHydrated()` must be what it renders right after, minus values nobody
  can know yet (random values, facts about the browser). Put a
  `TextSkeleton` on the line that value takes, inside the real card (`SecretSkeleton`,
  `SecToolSkeleton`, `FormResult`). A long value takes a `ValueSkeleton` of the same length and hyphens,
  so it wraps like the real one on a phone. Never print a random value on the server.
- A list that loads late shows its own first entries, from `src/data/first-refs.json`.
- With saved work (`data-saved`, set before the first paint) values, results and the first status note
  turn into bars, so the page never looks empty first.
- The server draws the layout for the screen: `firstSizes` reads the size this browser last had (the
  `devtools-size` cookie), then the device. `LAYOUT_SCRIPT`
  measures a first visit before anything is painted and asks again once if the server guessed wrong.
- Dates and clocks before hydration use `firstNow()` and `firstZone()`, never `new Date()`.
- Running work is named by `WorkNote`, beside the left status note, so notes on the right stay put.
- Check with scripts blocked: compare the labels and positions with the finished page.

## Same thing, same look

Found by auditing all 611 tools on a large screen. Each of these had drifted between pages:

- **Panel titles.** The side panel and its phone sheet are called "Settings" when they hold settings and
  "Details" when they only show values. No page invents its own ("Address and options", "Files and settings").
- **Copy in the panel** is a small button on the heading row of the part it copies (`InspectorSection action`),
  never a row of its own under the text.
- **Nothing found** is always `NoMatch` with the words searched for and what to try. `ResultEmpty` and
  `Placeholder` are for "nothing yet".
- **Counts** read "Files · 3": a middle dot, no brackets.
- **Spelling is American** in everything a person reads (color, favorites, licenses, organize). Search words keep
  both. Renaming a saved setting needs its old name in `RENAMED` (`src/stores/settings.ts`).
- **Browse pages are one page.** Every group, Social and On-device AI use `browse-page.tsx`; what differs is data in
  `src/data/browse.json`. Sections with the same name are joined in `browseSections`.
- **Made-up activity is never shown as the user's.** Links, plays and counts start at none.

## Settings

- A setting that only matters with another one shows only then (`"when": "Badge is set"`,
  `"Background = Mesh"`); it never takes space while hidden.
- A color a drawing uses is a setting when a user would want to change it (Badge color), starting
  at the old fixed value so existing work looks the same.
- Text drawn on a color the user picks gets its own color by contrast (`contrastRatio` in
  `src/lib/contrast.ts`, as `badgeInk` does), never a fixed white.
- A new setting goes everywhere at once: `tool-settings.json` (all tools that share it), the
  engine's defaults, the guide step, "Every setting" groups, the API if the tool has one, the spec.

## Spacing

Two gutters, used everywhere without exceptions. Measure them in the browser at 1440 and 375px.

- **Navigation panels** (the main sidebar, the Library and Settings menus, any list of places to
  go): an item's highlighted box sits 12px from both edges of the panel, and section labels start
  at the same 12px, so labels and boxes share one edge. Icons and text sit inside the box.
- **Content areas** (every page's title, search, filters, section labels, cards, list rows and
  bars): everything starts 20px from the panel's left edge and ends 20px from its right edge, with
  20px above the first line and below the last one. Phones use the same 20px.
- A hidden control never keeps space it doesn't show (a select box appears in place of the icon,
  not in a column of its own).
- A new page or panel picks one of the two and matches it exactly; nothing in between.
- Both sides match. A header or bar never uses a smaller padding on the right to make room for a
  button (the side panel header is 20px on both sides). A divider between buttons looks the same
  on both sides: `BarDivider` adds the inset a ghost button has to the side that isn't ghost.
- A bar at the top of a page (`PaneToolbar`) is 34px, the same as the side panel header beside it.

Inside a tool page every region lines up on the 20px gutter set by the settings bar. These were each
found by the user, one page at a time; check all of them on every page:

- **Lists beside the work are content, not navigation.** A folder tree or side list inside a tool
  starts its rows where the settings bar's first control starts (`FormPanel pad="tree"` is
  `px-5`), not at the 12px navigation gutter.
- **Tables start their first column on the gutter.** The first cell's text (or checkbox) sits 20px
  from the table's left edge, in line with the settings bar's first label. `DataTable` does this
  (`first:pl-5`); a hand-made table must do the same. A select column is only as wide as its
  checkbox, and the header checkbox lines up with the row checkboxes.
- **A borderless button that starts a bar** pulls left by its own padding so its icon sits on the
  gutter (the task bar does this for the close X and the Chat back button).
- **Neighbouring buttons are 8px apart**, plain buttons and menu buttons alike.
- **Where actions go.** Download (with every format) is the task bar's last button, right of Share,
  on every tool page. A page's own actions (Extract selected, Extract all…) sit together at the
  right of its settings bar, never in place of Download.
- **Side-panel values stay on one line.** Use `KeyValue` / `CopyValue`: a long value ends in
  "…", shows in full on hover and has a copy button; labels never wrap. Don't hand-roll rows that
  wrap (`overflow-wrap:anywhere`) or data that is already shortened ("9f2c…41ab").
- **How to check:** in the browser, read `getBoundingClientRect().left` of the first control in the
  settings bar, the first tree row, the first table cell's text, the status bar text and the task
  bar's first icon. They must match; neighbouring buttons must differ by exactly 8px.

## Testing a tool group

A group is done when a person can do real work with every tool, not when its pages load and give an
output. The text group took many rounds because each round tested less than this. Every group gets
all of it, and the report lists what was not tested.

### Why groups kept coming back

- **Testing that a tool runs, not that its answer is right.** An audit passed 68 of 70 text tools;
  checking every option combination against independent answers then found about 60 real bugs.
- **Expected answers taken from the code.** Examples written from the tool's own output confirm its
  bugs (Title case "expected" NASA → Nasa). Tests then pass for the wrong reason.
- **Engines tested apart from the page.** Correct engines still shipped a blank grid on cold load, an
  empty-looking page after reload, misaligned icons and tooltips that differ between tools.
- **A test runner kinder than the real loaders.** A scratch loader that accepted JSON imports
  without `with { type: 'json' }` passed code that Node and the Playwright runner refuse. Run
  engine checks with the same module rules as the tests, or run the tests too.
- **Testing warm.** Waiting for network idle on a compiled dev server with a fast CPU hides cold-load,
  slow-machine and timing bugs.
- **Fixing the one reported case.** The same mistake lived in several places (splitting text with
  `split('')` broke emoji in four tools; every line tool mishandled a closing line break). Fixing one
  left the rest for the user to find.
- **Shared parts owned by no group.** The sidebar, tooltips, skeletons, task bar and library belong to
  every group's review.
- **Calling it done because checks passed**, without looking at every state or saying what was
  untested.
- **Promises in descriptions never checked.** "A wrong password is an error, never garbage" was false
  for AES-CTR until it was tested 200 times.
- **Limits instead of scaling.** Slow work got a fixed length cap ("Too long to compare") instead of a
  better algorithm, a worker or deferral, and the notice then showed while the result was drawn.
- **Hand-typed standard data.** Unicode tables, glyph maps and code points typed by hand were wrong
  (unassigned code points, ℳ for K, Coptic capitals from a different table).
- **Copies that drift.** `src/data/api-docs.json`, `reference/design-spec.html` and guide text repeat
  what the code does; a change to one must change the others in the same commit.
- **Measuring once on an idle machine.** Speed must be measured under load too, and with a real paste:
  Playwright's `fill` of large text is itself slow and is not the app's speed.
- **Blaming load, or never blaming it.** A test that fails under four workers is re-run alone before it
  is called flaky or real; an intermittent warning that can't be reproduced gets a test that fails
  if it ever comes back.

### Browser tests share one machine

Several sessions work here at once, and each browser test opens the full app. Two runs together fill
the processor and make tests time out for no real reason.

- **One session runs browser tests at a time.** Before starting, look for a running
  `@playwright/test/cli.js test` process from any session, and wait for it to finish. Never stop a run
  you didn't start.
- **One test at a time, only for what changed**: `npx playwright test <changed specs> --workers=1`.
  Don't split a run into parallel commands. Run the whole suite only when the user asks for it.

### How every group is tested

1. **Every option combination against independent answers**: Unicode tables, `git apply`, openssl,
   CommonMark/GFM, standards, hand-worked results. Never the tool's own output.
2. **Odd input on every tool**: empty, whitespace only, `{}`, `[]`, CRLF, a closing line break, emoji
   with skin tones and ZWJ, accents and combining marks, other scripts and right-to-left text,
   invisible characters, one very long line and very many lines. Each gives a correct result or a
   clear error: never a crash, a hang, garbage or a blank result.
3. **Round trips and idempotence**: encode → decode, encrypt → decrypt, a patch → `git apply`,
   format twice gives the same text, export → open the file.
4. **Summaries agree with results**: counts, plurals ("1 item"), thousands separators, "nothing
   changed" only when nothing changed.
5. **Privacy**: redaction leaves nothing recognisable (whole names, every format of a value), and no
   secret reaches Save, Share, email, history or the URL.
6. **Real tasks in the browser** at 1440, 1200 and 375px, from a cold load with 4× CPU throttling,
   with a screenshot of each state (empty, typing, result, error, odd input, reload with saved input)
   looked at by eye and compared with neighbouring tools for alignment, icons, spacing and tooltips.
   Measure sideways overflow, control heights, 8px button gaps, icon-to-label centring, cut-off text
   and overlapping controls automatically as well.
7. **The whole workflow**: cold load, reload, Save, My library and reopen, Share link and email,
   history, send to another tool, the API with its documented examples.
8. **Speed with real-sized input**, typing and pasting, on an idle and a busy machine.
9. **Fix by class**: after each bug, search the whole app for the same pattern, fix every case, and
   add a self-check or test so it can't return.
10. **A reviewer not anchored on the first results**, given the code and the tools, not the
    conclusions, plus a report that lists what was tested, what was found and fixed, and what was not
    tested.

## Going live

- `pnpm dev`, `vite preview` and the browser tests use a throwaway database on this machine
  (`scripts/local-services.mjs`) and write email to `devtools-next-mail.json` in the temp folder. They
  never touch the database in `.env.local`.
- Database changes are new numbered files in `drizzle/`, written so running them twice is harmless.
  `pnpm db:migrate` applies them to `DATABASE_URL`. Run it on the live database only when the user says so,
  before the deploy that needs it.
- The server needs `DATABASE_URL`, `BASE_URL` (the public address, used in key emails), `RESEND_API_KEY` and
  `FROM_EMAIL`. Without the last two, API keys can't be requested.
- A page type is loaded on its own (`src/components/page-types/registry.tsx`). Don't import one directly
  from shared code: every tool would download it.
- A page's title, description and search visibility come from `pageHead`. An unknown address throws
  `notFound()`, so it answers 404.
- Errors thrown by server functions reach the visitor. Write them for the visitor; database errors are
  replaced in `src/start.ts`.
- `pnpm check:api` fails when the MCP page and the MCP server list different tools; run
  `node scripts/make-mcp-tools.mjs` after adding an endpoint.
- `/design` pages exist only in development. `tests/going-live.spec.ts` covers keys, MCP, short links,
  webhooks, 404s, headers and the crash page.
