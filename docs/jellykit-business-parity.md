# JellyKit Business coverage

DevTools covers all 32 entries in [JellyKit’s Business catalog](https://jellykit.site/business/). Twelve entries reuse tools already available in DevTools. The other twenty are ten calculators and ten document generators.

Contact QR codes use the Contact mode in QR Code Create. Business document totals use line-level rounding to each currency’s minor unit. Discounts reduce the taxable subtotal, and shipping is applied afterward. Export uses direct PDF where the embedded font covers the text, with browser printing or printable HTML for other scripts. Save and Share keep a read-only text snapshot.

| JellyKit tool                   | DevTools route                                | Coverage |
| ------------------------------- | --------------------------------------------- | -------- |
| Invoice Generator               | `/tools/business-documents/invoice`           | Added    |
| Receipt Generator               | `/tools/business-documents/receipt`           | Added    |
| Quote / Estimate Generator      | `/tools/business-documents/quote`             | Added    |
| Simple Bill Generator           | `/tools/business-documents/bill`              | Added    |
| Expense Report                  | `/tools/business-documents/expense`           | Added    |
| Packing Slip                    | `/tools/business-documents/packing`           | Added    |
| Profit Margin Calculator        | `/tools/business-calculators/margin`          | Added    |
| Markup Calculator               | `/tools/business-calculators/markup`          | Added    |
| Break-even Calculator           | `/tools/business-calculators/break-even`      | Added    |
| Revenue Calculator              | `/tools/business-calculators/revenue`         | Added    |
| Commission Calculator           | `/tools/business-calculators/commission`      | Added    |
| Hourly ↔ Annual Salary          | `/tools/money-tools/salary`                   | Existing |
| ROI Calculator                  | `/tools/money-tools/roi`                      | Existing |
| ROAS Calculator                 | `/tools/business-calculators/roas`            | Added    |
| Conversion Rate Calculator      | `/tools/business-calculators/conversion-rate` | Added    |
| CTR Calculator                  | `/tools/business-calculators/ctr`             | Added    |
| CPM Calculator                  | `/tools/business-calculators/cpm`             | Added    |
| CPC Calculator                  | `/tools/business-calculators/cpc`             | Added    |
| Timesheet to Invoice            | `/tools/business-documents/timesheet`         | Added    |
| Purchase Order Generator        | `/tools/business-documents/purchase`          | Added    |
| Proforma Invoice                | `/tools/business-documents/proforma`          | Added    |
| Credit Note                     | `/tools/business-documents/credit`            | Added    |
| Freelance Rate Calculator       | `/tools/money-tools/freelance`                | Existing |
| Image Signature Extractor       | `/tools/image/signature`                      | Existing |
| UTM Link Builder                | `/tools/social/utm`                           | Existing |
| Simple Interest                 | `/tools/money-tools/simple-interest`          | Existing |
| VAT / GST / Sales Tax           | `/tools/money-tools/sales-tax`                | Existing |
| Mortgage Calculator             | `/tools/money-tools/mortgage`                 | Existing |
| QR Code Generator               | `/tools/qr-code/create`                       | Existing |
| Contact QR Code (vCard)         | `/tools/qr-code/create`                       | Existing |
| Barcode Generator               | `/tools/barcode/barcode`                      | Existing |
| Amount in Words (Cheque Writer) | `/tools/daily-tools/amount-words`             | Existing |
