# What the owner decided

One line per decision. Read it before every change (AGENTS.md, "Before and after every change").
The last column is the test that fails when the decision is broken; "none" means check it by hand.

## Opening and moving

| Decision                                                                                                         | Guarded by          |
| ---------------------------------------------------------------------------------------------------------------- | ------------------- |
| Every page load opens with the logo, its tagline, facts and a tip                                                | `motion`            |
| Changing tools shows the new tool's own skeleton, never the logo                                                 | `motion`            |
| The skeleton is each tool's own page as gray shapes, not general bars and not a readable page                    | `loading-skeletons` |
| Pages, sections, dialogs, menus, buttons and anything that expands move, short and calm; Reduced motion stops it | `motion`            |

## Tool pages

| Decision                                                                        | Guarded by                                |
| ------------------------------------------------------------------------------- | ----------------------------------------- |
| Toolbar content sits in the right panel, lined up with the divider left of Save | `side-panel`                              |
| The panel says what is needed, what is optional and how much is left            | `field-rules`                             |
| Every input is validated and explains a wrong value                             | `field-rules`                             |
| Every input has a fitting placeholder                                           | `field-rules` (settings and invoice only) |
| A date setting can be typed or picked from a calendar                           | `date-pick`                               |
| The panel and the page show their scrollbars; no fade at the panel's end        | `side-panel` (scrollbars only)            |
| Tools start empty; only the person's own last input comes back                  | none                                      |
| History is a button in the task bar, not a panel section                        | none                                      |
| Added and removed lines keep their colors in every comparison                   | `diff-colors`                             |

## Secrets

| Decision                                                                                                                  | Guarded by      |
| ------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Sharing has an Include secrets switch, off every time. Off: people see dots and the right result. On: they see the secret | `share-secrets` |
| This holds for every tool with a secret, for links, email and Share text; AI assistants never get secrets                 | `share-secrets` |

## Whole app

| Decision                                                                                                                                                                                                                                                                                                                                             | Guarded by                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Every setting has its effect in the whole app, the font included                                                                                                                                                                                                                                                                                     | `settings-general-appearance`, `settings-editors`, `settings-ai-data`, `settings-sections` |
| Settings have Restore default and a dated history                                                                                                                                                                                                                                                                                                    | `settings-sections`                                                                        |
| The whole app reads in English, Bangla, Spanish, Hindi, Arabic (right to left) or French, chosen from the language button in the sidebar footer; a language is listed only when every line of it is translated; users' own text, code and files are never translated; results, reports and dates follow the language; only Bangla changes the digits | `language`                                                                                 |
| No "New" badges on settings                                                                                                                                                                                                                                                                                                                          | none                                                                                       |
| Accent and Background color both take any color; the circles keep the strong colors, not pale ones                                                                                                                                                                                                                                                   | `settings-general-appearance`                                                              |
| Every search box has a microphone, takes typing in place and shows results there                                                                                                                                                                                                                                                                     | `search-boxes`                                                                             |
| 404, crash and 500 pages are designed pages with a way forward                                                                                                                                                                                                                                                                                       | `error-pages` (not a server-level 500)                                                     |
| No redirects for old addresses                                                                                                                                                                                                                                                                                                                       | none                                                                                       |
| Pushing, merging, deploying and changing the live database wait for the owner's yes                                                                                                                                                                                                                                                                  | none                                                                                       |
| What’s new is a pill in Home’s top badge spot, for people who have used a tool; it opens a list whose rows open the feature; closing it brings back the free tools badge                                                                                                                                                                             | `settings-general-appearance`                                                              |
