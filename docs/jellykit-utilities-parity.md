# JellyKit Utilities coverage

DevTools covers the 91 entries listed in [JellyKit’s Utilities catalog](https://jellykit.site/utilities/). Of the 25 entries with an existing DevTools workflow, 23 are reused as-is and two gained camera scanning or a timer alarm. The remaining 66 entries map to 65 new tasks. Both scientific calculator entries use the same workspace.

Wi-Fi and vCard are modes within QR Code Create. Countdown Timer is a mode within Stopwatch. ISO 8601 and Unix timestamp formats are results within Timestamp Convert. Browser tools calculate locally. REST exposes the matching calculation and barcode engine, including SVG. Camera scanning, live timers, and barcode PNG export run locally.

| JellyKit tool                   | DevTools route                       | Coverage |
| ------------------------------- | ------------------------------------ | -------- |
| Unix Timestamp                  | `/tools/timestamp/convert`           | Existing |
| Aspect Ratio Calculator         | `/tools/design/aspect-ratio`         | Existing |
| Scientific Calculator Pro       | `/tools/math-tools/scientific`       | Added    |
| Unit Converter                  | `/tools/units/measure`               | Added    |
| Length Converter                | `/tools/units/length`                | Added    |
| Weight Converter                | `/tools/units/weight`                | Added    |
| Temperature Converter           | `/tools/units/temperature`           | Added    |
| Speed Converter                 | `/tools/units/speed`                 | Added    |
| Area Converter                  | `/tools/units/area`                  | Added    |
| Volume Converter                | `/tools/units/volume`                | Added    |
| Bytes Converter                 | `/tools/units/data-size`             | Existing |
| Percentage Calculator           | `/tools/math-tools/percentage`       | Added    |
| Percentage Change               | `/tools/math-tools/percent-change`   | Added    |
| Ratio Calculator                | `/tools/math-tools/ratio`            | Added    |
| Compound Interest               | `/tools/money-tools/compound`        | Added    |
| CAGR Calculator                 | `/tools/money-tools/cagr`            | Added    |
| Loan Calculator                 | `/tools/money-tools/loan`            | Added    |
| EMI Calculator                  | `/tools/money-tools/emi`             | Added    |
| Discount Calculator             | `/tools/money-tools/discount`        | Added    |
| Tip Calculator                  | `/tools/money-tools/tip`             | Added    |
| Time Calculator                 | `/tools/daily-tools/time-calculator` | Added    |
| Date Difference                 | `/tools/timestamp/diff`              | Existing |
| Time Zone Converter             | `/tools/units/timezone`              | Existing |
| DPI & Print Size                | `/tools/design/dpi`                  | Existing |
| Resolution Calculator           | `/tools/daily-tools/resolution`      | Added    |
| Scientific Calculator           | `/tools/math-tools/scientific`       | Added    |
| Simple Interest                 | `/tools/money-tools/simple-interest` | Added    |
| SIP Calculator                  | `/tools/money-tools/sip`             | Added    |
| Inflation Calculator            | `/tools/money-tools/inflation`       | Added    |
| Savings Goal Calculator         | `/tools/money-tools/savings-goal`    | Added    |
| Rule of 72                      | `/tools/money-tools/rule-of-72`      | Added    |
| Unit Price Comparison           | `/tools/money-tools/unit-price`      | Added    |
| VAT / GST / Sales Tax           | `/tools/money-tools/sales-tax`       | Added    |
| Average Calculator              | `/tools/math-tools/average`          | Added    |
| Weighted Average                | `/tools/math-tools/weighted-average` | Added    |
| Prime Number Checker            | `/tools/math-tools/prime`            | Added    |
| GCD & LCM Calculator            | `/tools/math-tools/gcd-lcm`          | Added    |
| Factorial Calculator            | `/tools/math-tools/factorial`        | Added    |
| Exponent & Root Calculator      | `/tools/math-tools/power-root`       | Added    |
| Logarithm Calculator            | `/tools/math-tools/logarithm`        | Added    |
| Modulo Calculator               | `/tools/math-tools/modulo`           | Added    |
| Quadratic Equation Solver       | `/tools/math-tools/quadratic`        | Added    |
| Fraction Calculator             | `/tools/math-tools/fraction`         | Added    |
| Split Bill Calculator           | `/tools/money-tools/split-bill`      | Added    |
| Proportion Calculator           | `/tools/math-tools/proportion`       | Added    |
| Mortgage Calculator             | `/tools/money-tools/mortgage`        | Added    |
| World Clock                     | `/tools/timezones/world-clock`       | Existing |
| QR Code Generator               | `/tools/qr-code/create`              | Existing |
| Wi-Fi QR Code                   | `/tools/qr-code/create`              | Existing |
| Contact QR Code (vCard)         | `/tools/qr-code/create`              | Existing |
| Image QR Code Scanner           | `/tools/qr-code/read`                | Extended |
| Barcode Generator               | `/tools/barcode/barcode`             | Added    |
| EAN-13 Barcode                  | `/tools/barcode/ean-13`              | Added    |
| UPC-A Barcode                   | `/tools/barcode/upc-a`               | Added    |
| Week Number                     | `/tools/daily-tools/week-number`     | Added    |
| ISO 8601 Formatter              | `/tools/timestamp/convert`           | Existing |
| Relative Time                   | `/tools/daily-tools/relative-time`   | Added    |
| Countdown                       | `/tools/daily-tools/countdown`       | Added    |
| Duration Calculator             | `/tools/daily-tools/duration`        | Added    |
| Working Days Calculator         | `/tools/daily-tools/working-days`    | Added    |
| Add / Subtract Days             | `/tools/timestamp/add`               | Existing |
| Random Number Generator         | `/tools/daily-tools/random-number`   | Added    |
| Random Color Generator          | `/tools/daily-tools/random-color`    | Added    |
| Random Name Generator           | `/tools/daily-tools/random-name`     | Added    |
| Random Picker                   | `/tools/daily-tools/random-picker`   | Added    |
| Dice Roller & Coin Flip         | `/tools/daily-tools/dice`            | Added    |
| Number Base Converter           | `/tools/number-base/convert`         | Existing |
| Roman Numeral Converter         | `/tools/daily-tools/roman`           | Added    |
| Number to Words                 | `/tools/daily-tools/number-words`    | Added    |
| Amount in Words (Cheque Writer) | `/tools/daily-tools/amount-words`    | Added    |
| Stopwatch                       | `/tools/stopwatch/stopwatch`         | Existing |
| Countdown Timer                 | `/tools/stopwatch/stopwatch`         | Extended |
| Pomodoro Timer                  | `/tools/stopwatch/pomodoro`          | Added    |
| BMI Calculator                  | `/tools/daily-tools/bmi`             | Added    |
| Calorie Calculator (TDEE)       | `/tools/daily-tools/tdee`            | Added    |
| Age Calculator                  | `/tools/daily-tools/age`             | Added    |
| Fuel Cost Calculator            | `/tools/daily-tools/fuel`            | Added    |
| Electricity Cost Calculator     | `/tools/daily-tools/electricity`     | Added    |
| Running Pace Calculator         | `/tools/daily-tools/running-pace`    | Added    |
| Text Statistics Calculator      | `/tools/statistics/summary`          | Existing |
| Timestamp Converter             | `/tools/timestamp/convert`           | Existing |
| px ⇄ rem / em Converter         | `/tools/css-units/convert`           | Existing |
| Viewport Unit Calculator        | `/tools/css-units/convert`           | Existing |
| 8px Grid Calculator             | `/tools/design/grid`                 | Existing |
| Golden Ratio Calculator         | `/tools/design/golden-ratio`         | Existing |
| Tone Generator                  | `/tools/media/tone`                  | Existing |
| White / Pink / Brown Noise      | `/tools/media/noise`                 | Existing |
| Metronome                       | `/tools/media/metronome`             | Existing |
| Hourly ↔ Annual Salary          | `/tools/money-tools/salary`          | Added    |
| ROI Calculator                  | `/tools/money-tools/roi`             | Added    |
| Freelance Rate Calculator       | `/tools/money-tools/freelance`       | Added    |

Adult BMI categories follow the [CDC adult calculator](https://www.cdc.gov/bmi/adult-calculator/index.html). TDEE starts from the [Mifflin–St Jeor resting energy equation](https://pubmed.ncbi.nlm.nih.gov/2305711/) and applies the selected activity factor and calorie adjustment. The mortgage estimate separates principal and interest from taxes and insurance. [CFPB payment breakdown](https://www.consumerfinance.gov/ask-cfpb/how-do-mortgage-lenders-calculate-monthly-payments-en-1965/)
