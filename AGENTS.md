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

- Save, Share, Guide and the main action (Download, Export, Merge…) live in the task bar, as in the
  mockup. Copy stays in result headers.
- On tools that work on the user's files, Save and Share keep only the settings, never the file.

## Testing a tool group

A group is not done because its pages load and give an output. Every group is tested this way, and the
report says what was not tested.

1. Every option combination is checked against answers worked out independently: Unicode tables,
   `git apply`, openssl, CommonMark, hand-worked results. Never against the tool's own output, and
   never with examples copied from the code.
2. Odd input on every tool: empty, whitespace only, CRLF, a closing line break, emoji, accents, other
   scripts, and very long text. Each gives a correct result or a clear error, never a crash, a hang
   or a blank result.
3. Real tasks in the browser at 1440, 1200 and 375px, with a screenshot of each state, compared with
   the neighbouring tools for alignment, icons and spacing.
4. The whole workflow: cold load, reload, Save, My library and reopen, Share, history.
5. A reviewer not anchored on the first results, plus a report that lists what wasn't tested.
