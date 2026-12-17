export const SAMPLE_PAGES = [
    'Service agreement between Northwind Ltd and Acme Ltd. Contact: jane.doe@acme.com, +44 20 7946 0958.',
    '1. Parties. Northwind Ltd, 12 Harbour Road, London. Acme Ltd, 4 Mill Lane, Leeds. Signed by Jane Doe.',
    '2. Services. Northwind provides hosting and support. Account number GB29 NWBK 6016 1331 9268 19.',
    '3. Payment. Acme pays 1,200.00 GBP each month by bank transfer to account GB29 NWBK 6016 1331 9268 19.',
    '4. Term and notice. The agreement runs for 12 months. Either party may end it with 30 days notice.',
    '5. Confidentiality. Both parties keep the other party’s information confidential.',
    '6. Data protection. Personal data, such as jane.doe@acme.com, is handled under the data processing terms.',
    '7. Liability. Liability is limited to the fees paid in the previous 12 months.',
    '8. Support. Support requests go to support@northwind.example or +44 20 7946 0000.',
    '9. Changes. Changes need written agreement from Northwind Ltd and Acme Ltd.',
    '10. Law. This agreement follows the law of England and Wales.',
    'Signed: Jane Doe for Acme Ltd. Signed: Sam Lee for Northwind Ltd. Date: 14 December 2026.',
];

export function findInPages(query: string, pages = SAMPLE_PAGES) {
    const needle = query.trim().toLowerCase();
    if (!needle) return pages.map(() => 0);
    return pages.map((text) => text.toLowerCase().split(needle).length - 1);
}

console.assert(
    findInPages('jane')[0] === 1 && findInPages('Jane').reduce((a, b) => a + b) === 4,
    'find counts every page',
);
console.assert(
    findInPages('  ').every((count) => count === 0),
    'an empty search finds nothing',
);
