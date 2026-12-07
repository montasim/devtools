# JellyKit Data coverage

DevTools covers all 38 catalogue entries. Twenty now have dedicated tasks added in this change, including conversions and key sorting that were already available through settings. The remaining 18 use existing workspaces, several with expanded controls.

| JellyKit entry                | DevTools route                 | Coverage                                                          |
| ----------------------------- | ------------------------------ | ----------------------------------------------------------------- |
| CSV Studio                    | `/tools/csv/studio`            | Added                                                             |
| JSON Studio                   | `/tools/json/format`           | Existing JSON workspace                                           |
| CSV Analyzer                  | `/tools/csv/analyze`           | Added                                                             |
| CSV Cleaner                   | `/tools/csv/clean`             | Added                                                             |
| CSV Charts                    | `/tools/csv/charts`            | Added                                                             |
| Duplicate Row Finder          | `/tools/csv/duplicates`        | Added                                                             |
| Missing Value Analyzer        | `/tools/csv/missing-values`    | Added                                                             |
| CSV Column Splitter           | `/tools/csv/split-column`      | Added                                                             |
| CSV Column Merger             | `/tools/csv/merge-columns`     | Added                                                             |
| Sort & Filter Data            | `/tools/csv/sort-filter`       | Added                                                             |
| CSV to JSON                   | `/tools/csv/to-json`           | Existing                                                          |
| JSON to CSV                   | `/tools/json/csv`              | Existing                                                          |
| JSON Formatter                | `/tools/json/format`           | Existing                                                          |
| JSON Validator                | `/tools/json/validate`         | Existing                                                          |
| JSON Viewer                   | `/tools/json/tree`             | Existing                                                          |
| JSON Schema Generator         | `/tools/json/schema`           | Existing                                                          |
| JSON Diff                     | `/tools/json/compare`          | Existing                                                          |
| TSV to CSV                    | `/tools/csv/from-tsv`          | Added dedicated task                                              |
| CSV to TSV                    | `/tools/csv/to-tsv`            | Added dedicated task                                              |
| CSV Delimiter Converter       | `/tools/csv/format`            | Existing                                                          |
| CSV Validator                 | `/tools/csv/validate`          | Expanded duplicate-header and quoting checks                      |
| CSV Formatter                 | `/tools/csv/format`            | Expanded trim and line-ending options                             |
| Statistics Calculator         | `/tools/statistics/summary`    | Added                                                             |
| Standard Deviation Calculator | `/tools/statistics/deviation`  | Added                                                             |
| Percentile Calculator         | `/tools/statistics/percentile` | Added                                                             |
| YAML ⇄ JSON                   | `/tools/yaml/to-json`          | Existing in both directions; From JSON at `/tools/yaml/from-json` |
| JSON Minifier                 | `/tools/json/minify`           | Existing                                                          |
| JSON Sort Keys                | `/tools/json/sort-keys`        | Added dedicated task for the existing Format option               |
| JSON Flatten                  | `/tools/json/flatten`          | Added                                                             |
| JSON Unflatten                | `/tools/json/unflatten`        | Added                                                             |
| JSON Escape                   | `/tools/json/escape`           | Existing                                                          |
| JSON Unescape                 | `/tools/json/unescape`         | Existing                                                          |
| JSONPath Tester               | `/tools/json/query`            | Existing                                                          |
| JSON to TypeScript            | `/tools/json/typescript`       | Existing, now linked in the JSON task menu                        |
| CSV to SQL INSERT             | `/tools/csv/to-sql`            | Added                                                             |
| JSON to SQL INSERT            | `/tools/json/to-sql`           | Added                                                             |
| Mock Data Generator           | `/tools/sample/generate`       | Expanded with orders, products, companies and TypeScript          |
| Mock CSV Generator            | `/tools/sample/mock-csv`       | Added                                                             |

CSV Studio runs the same data engine in a browser worker and on the REST API. Percentiles interpolate between sorted values. Chart previews and exports use the same chart data throughout.

[JellyKit Data catalogue](https://jellykit.site/data/)
